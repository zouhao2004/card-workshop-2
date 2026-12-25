// 卡牌导出服务（阶段 3）
// - 静态 PNG：沿用 html-to-image，缓存字体嵌入 CSS 以减少重复解析
// - 动态 GIF：html-to-image 生成一次 SVG 模板，逐帧替换立绘 data URL 后栅格化，再交由 gif.js 编码
// - 封面 / 缩略图：首帧静态渲染，供收藏库使用（阶段 4 接入存储）

import { getFontEmbedCSS, toPng, toSvg } from 'html-to-image';
import {
    CARD_TEMPLATE,
    GIF_EXPORT_CONFIG,
    getImageMeta,
    sanitizeFileName,
} from '../config/template';
import { buildCollectionItem, createAssetRecordFromProject, updateCollectionItem } from './collectionContract';

const SVG_PREFIX = 'data:image/svg+xml;charset=utf-8,';
const FONT_CSS_CACHE = new WeakMap();

export async function getCachedFontEmbedCSS(node) {
    if (!node) return '';
    if (!FONT_CSS_CACHE.has(node)) {
        const promise = getFontEmbedCSS(node).catch((err) => {
            console.warn('读取字体嵌入 CSS 失败，回退到默认导出字体：', err);
            return '';
        });
        FONT_CSS_CACHE.set(node, promise);
    }
    return FONT_CSS_CACHE.get(node);
}

function downloadDataUrl(dataUrl, fileName) {
    const link = document.createElement('a');
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    try {
        downloadDataUrl(url, fileName);
    } finally {
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
}

function canvasToBlob(canvas, type = 'image/png', quality) {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('画布导出失败。'));
        }, type, quality);
    });
}

// ---------- 静态 PNG ----------

export async function exportCardPng(node, project) {
    if (!node) throw new Error('导出容器不可用，请刷新页面后重试。');
    const fontEmbedCSS = await getCachedFontEmbedCSS(node);
    const dataUrl = await toPng(node, {
        cacheBust: false,
        pixelRatio: CARD_TEMPLATE.exportPixelRatio,
        backgroundColor: 'transparent',
        skipAutoScale: true,
        fontEmbedCSS,
    });
    const fileName = `${sanitizeFileName(project?.name, '卡牌')}.png`;
    downloadDataUrl(dataUrl, fileName);
    return {
        fileName,
        width: CARD_TEMPLATE.exportWidth,
        height: CARD_TEMPLATE.exportHeight,
    };
}

// ---------- SVG 模板与栅格化 ----------

async function buildBaseSvgXml(node, width, height) {
    const fontEmbedCSS = await getCachedFontEmbedCSS(node);
    const dataUrl = await toSvg(node, {
        width,
        height,
        cacheBust: false,
        skipAutoScale: true,
        backgroundColor: 'transparent',
        fontEmbedCSS,
    });
    return decodeURIComponent(dataUrl.slice(SVG_PREFIX.length));
}

function replaceOnce(haystack, target, replacement) {
    if (!target || target === replacement) return haystack;
    const index = haystack.indexOf(target);
    if (index === -1) return haystack;
    return haystack.slice(0, index) + replacement + haystack.slice(index + target.length);
}

function loadImageElement(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('卡面渲染失败，请重试。'));
        img.src = src;
    });
}

async function rasterizeSvgXml(xml, width, height, background = null) {
    const img = await loadImageElement(SVG_PREFIX + encodeURIComponent(xml));
    if (img.decode) {
        try { await img.decode(); } catch { /* 某些浏览器对 SVG data URL decode 会拒绝，忽略即可 */ }
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前浏览器不支持 Canvas，无法导出。');
    if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas;
}

function canvasToPngDataUrl(canvas) {
    return canvas.toDataURL('image/png');
}

// ---------- 大 GIF 帧解析 ----------

function requireImageDecoder() {
    if (typeof ImageDecoder === 'undefined') {
        throw new Error('当前浏览器不支持 GIF 逐帧解析，请使用新版 Chrome 或 Edge 浏览器导出 GIF。');
    }
    return ImageDecoder;
}

async function openGifDecoder(dataUrl) {
    const Decoder = requireImageDecoder();
    const buffer = await (await fetch(dataUrl)).arrayBuffer();
    const decoder = new Decoder({ data: buffer, type: 'image/gif' });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    return { decoder, frameCount: Math.max(1, track?.frameCount || 1) };
}

async function videoFrameToPngDataUrl(frame) {
    const width = frame.displayWidth || frame.codedWidth;
    const height = frame.displayHeight || frame.codedHeight;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(frame, 0, 0, width, height);
    return canvasToPngDataUrl(canvas);
}

// 计算采样帧索引与每帧延时（保持源 GIF 完整循环时长）
function buildSamplePlan(durations, maxFrames) {
    const frameCount = durations.length;
    if (frameCount <= maxFrames) {
        return { indices: durations.map((_, i) => i), delays: [...durations], sampled: false };
    }
    const indices = [];
    const delays = [];
    const step = frameCount / maxFrames;
    for (let k = 0; k < maxFrames; k += 1) {
        const start = Math.floor(k * step);
        const end = Math.min(frameCount, Math.max(start + 1, Math.floor((k + 1) * step)));
        indices.push(start);
        let delay = 0;
        for (let i = start; i < end; i += 1) delay += durations[i];
        delays.push(Math.max(GIF_EXPORT_CONFIG.minDelayMs, Math.round(delay)));
    }
    return { indices, delays, sampled: true };
}

// ---------- GIF 编码 ----------

async function loadGifCtor() {
    const mod = await import('gif.js');
    const Ctor = mod.default || (typeof window !== 'undefined' ? window.GIF : null);
    if (typeof Ctor !== 'function') {
        throw new Error('GIF 编码器加载失败，请刷新页面后重试。');
    }
    return Ctor;
}

function encodeGifFrames(frames, onEncodeProgress) {
    return loadGifCtor().then((GIF) => new Promise((resolve, reject) => {
        const workerScript = `${import.meta.env.BASE_URL || '/'}gif.worker.js`;
        let settled = false;
        let timer = null;
        const finish = (fn, value) => {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            fn(value);
        };
        let gif;
        try {
            gif = new GIF({
                workers: GIF_EXPORT_CONFIG.workers,
                quality: GIF_EXPORT_CONFIG.quality,
                width: GIF_EXPORT_CONFIG.width,
                height: GIF_EXPORT_CONFIG.height,
                workerScript,
                background: GIF_EXPORT_CONFIG.background,
                repeat: 0,
            });
        } catch (err) {
            reject(err);
            return;
        }
        timer = setTimeout(() => finish(reject, new Error('GIF 编码超时，请减少 GIF 时长或帧数后重试。')), 120000);
        gif.on('progress', (progress) => onEncodeProgress?.(Math.min(1, Math.max(0, progress))));
        gif.on('finished', (blob) => finish(resolve, blob));
        gif.on('abort', () => finish(reject, new Error('GIF 编码被中止。')));
        for (const frame of frames) {
            gif.addFrame(frame.canvas, { delay: frame.delay, copy: true });
        }
        try {
            gif.render();
        } catch (err) {
            finish(reject, err);
        }
    }));
}

// ---------- 导出 GIF ----------

export async function exportCardGif({ node, project, onProgress }) {
    if (!node) throw new Error('导出容器不可用，请刷新页面后重试。');
    const cfg = GIF_EXPORT_CONFIG;
    const width = cfg.width;
    const height = cfg.height;
    const meta = getImageMeta(project);
    const isAnimatedGif = Boolean(project?.image) && Boolean(meta?.isGif);
    const report = (payload) => {
        if (onProgress) onProgress(payload);
    };

    report({ stage: 'prepare', percent: 4, message: '正在准备卡面模板…' });
    const baseXml = await buildBaseSvgXml(node, width, height);
    const artImg = node.querySelector('[data-art-viewport] img');
    const artSrc = artImg ? artImg.getAttribute('src') : null;

    const frames = [];
    let sourceInfo = {
        isAnimatedGif,
        sourceFrames: 1,
        exportedFrames: 1,
        sampled: false,
        totalDurationMs: 100,
    };

    if (isAnimatedGif) {
        const { decoder, frameCount } = await openGifDecoder(project.image);
        try {
            if (frameCount > cfg.maxSourceFrames) {
                throw new Error(`源 GIF 共 ${frameCount} 帧，超过上限 ${cfg.maxSourceFrames} 帧，请先在外部工具裁剪或降低帧数后再导出。`);
            }
            report({ stage: 'decode', percent: 8, message: `正在读取 GIF 帧信息（共 ${frameCount} 帧）…` });
            const durations = [];
            let lastDuration = 100;
            for (let i = 0; i < frameCount; i += 1) {
                const { image } = await decoder.decode({ frameIndex: i });
                const durationMs = image.duration && image.duration > 0 ? Math.round(image.duration / 1000) : lastDuration;
                const safeDuration = Math.max(10, durationMs);
                durations.push(safeDuration);
                lastDuration = safeDuration;
                image.close();
                if (i % 10 === 0) {
                    report({ stage: 'decode', percent: 8 + Math.round(((i + 1) / frameCount) * 12), message: `正在读取 GIF 帧信息（${i + 1}/${frameCount}）…` });
                }
            }
            const totalDurationMs = durations.reduce((sum, d) => sum + d, 0);
            const plan = buildSamplePlan(durations, cfg.maxFrames);
            let currentXml = baseXml;
            let currentArtUrl = artSrc;

            for (let k = 0; k < plan.indices.length; k += 1) {
                const { image } = await decoder.decode({ frameIndex: plan.indices[k] });
                const frameDataUrl = await videoFrameToPngDataUrl(image);
                image.close();
                if (currentArtUrl) {
                    currentXml = replaceOnce(currentXml, currentArtUrl, frameDataUrl);
                    currentArtUrl = frameDataUrl;
                }
                const canvas = await rasterizeSvgXml(currentXml, width, height, cfg.background);
                frames.push({ canvas, delay: Math.max(cfg.minDelayMs, plan.delays[k]) });
                report({
                    stage: 'render',
                    percent: 20 + Math.round(((k + 1) / plan.indices.length) * 58),
                    message: `正在渲染卡面帧 ${k + 1}/${plan.indices.length}…`,
                });
            }
            sourceInfo = {
                isAnimatedGif: true,
                sourceFrames: frameCount,
                exportedFrames: plan.indices.length,
                sampled: plan.sampled,
                totalDurationMs,
            };
        } finally {
            try { decoder.close(); } catch { /* 忽略关闭异常 */ }
        }
    } else {
        report({ stage: 'render', percent: 30, message: '正在渲染静态卡面…' });
        const canvas = await rasterizeSvgXml(baseXml, width, height, cfg.background);
        frames.push({ canvas, delay: 100 });
    }

    report({ stage: 'encode', percent: 80, message: '正在编码 GIF…' });
    const blob = await encodeGifFrames(frames, (p) => {
        report({ stage: 'encode', percent: 80 + Math.round(p * 18), message: `正在编码 GIF… ${Math.round(p * 100)}%` });
    });

    const fileName = `${sanitizeFileName(project?.name, '卡牌')}.gif`;
    downloadBlob(blob, fileName);
    report({ stage: 'done', percent: 100, message: 'GIF 导出完成' });
    return {
        fileName,
        blob,
        width,
        height,
        bytes: blob.size,
        ...sourceInfo,
    };
}

// ---------- 封面与缩略图（静态首帧） ----------

async function renderPosterCanvas(node, project, width, height) {
    const cfg = GIF_EXPORT_CONFIG;
    const fontEmbedCSS = await getCachedFontEmbedCSS(node);
    // 模板按目标尺寸生成（SVG 内为固定 600×900 布局，缩略图由封面画布缩放）
    const dataUrl = await toSvg(node, {
        width: cfg.coverWidth,
        height: cfg.coverHeight,
        cacheBust: false,
        skipAutoScale: true,
        backgroundColor: 'transparent',
        fontEmbedCSS,
    });
    let xml = decodeURIComponent(dataUrl.slice(SVG_PREFIX.length));
    const meta = getImageMeta(project);
    const artImg = node.querySelector('[data-art-viewport] img');
    const artSrc = artImg ? artImg.getAttribute('src') : null;
    if (meta?.isGif && artSrc) {
        const { decoder } = await openGifDecoder(project.image);
        try {
            const { image } = await decoder.decode({ frameIndex: 0 });
            const frameUrl = await videoFrameToPngDataUrl(image);
            image.close();
            xml = replaceOnce(xml, artSrc, frameUrl);
        } finally {
            try { decoder.close(); } catch { /* 忽略 */ }
        }
    }
    const canvas = await rasterizeSvgXml(xml, width, height, null);
    return canvas;
}

export async function generateCoverAssets(node, project) {
    if (!node) throw new Error('导出容器不可用，请刷新页面后重试。');
    const cfg = GIF_EXPORT_CONFIG;
    const coverCanvas = await renderPosterCanvas(node, project, cfg.coverWidth, cfg.coverHeight);
    const coverBlob = await canvasToBlob(coverCanvas, 'image/png');

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = cfg.thumbnailWidth;
    thumbCanvas.height = cfg.thumbnailHeight;
    const thumbCtx = thumbCanvas.getContext('2d');
    thumbCtx.clearRect(0, 0, cfg.thumbnailWidth, cfg.thumbnailHeight);
    thumbCtx.drawImage(coverCanvas, 0, 0, cfg.thumbnailWidth, cfg.thumbnailHeight);
    const thumbnailBlob = await canvasToBlob(thumbCanvas, 'image/png');

    return {
        cover: {
            blob: coverBlob,
            mimeType: 'image/png',
            width: cfg.coverWidth,
            height: cfg.coverHeight,
        },
        thumbnail: {
            blob: thumbnailBlob,
            mimeType: 'image/png',
            width: cfg.thumbnailWidth,
            height: cfg.thumbnailHeight,
        },
    };
}

export function exportProjectJsonText(project) {
    return JSON.stringify(project, null, 2);
}

export function buildProjectFileName(project) {
    return `${sanitizeFileName(project?.name, '卡牌工程')}.json`;
}

// 「加入收藏」动作接口（阶段 3 交付；阶段 4 接入 IndexedDB 存储与界面按钮）
export async function createCollectionItemFromProject(node, project) {
    const { item } = await createCollectionPayloadFromProject(node, project);
    return item;
}

// 生成收藏项与素材记录（阶段 4 写入 IndexedDB 使用）；传入 existingItem 时按「更新原卡」处理
export async function createCollectionPayloadFromProject(node, project, existingItem = null) {
    if (!node) throw new Error('导出容器不可用，请刷新页面后重试。');
    if (!project?.cardId) throw new Error('缺少 cardId，请保存工程后再加入收藏。');
    const { cover, thumbnail } = await generateCoverAssets(node, project);
    const asset = await createAssetRecordFromProject(project);
    const item = existingItem
        ? updateCollectionItem(existingItem, { project, cover, thumbnail, asset })
        : buildCollectionItem({ project, cover, thumbnail, asset });
    return { item, asset };
}
