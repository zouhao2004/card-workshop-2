// 收藏数据契约（阶段 3 ADR-001）
// - 工程 CardProject：schemaVersion=2，含稳定 cardId、framing 与 imageMeta；编辑界面中 image 为原始素材 data URL。
// - 素材 Asset：从工程 image 提取的原始文件，按内容 SHA-256 生成 assetId，只读保存。
// - 收藏项 CollectionItem：保存工程快照（不重复内嵌原图）、封面与缩略图、素材引用与时间戳。
// 阶段 4 的 IndexedDB 存储层与单文件备份包直接使用这里的结构。

import { CARD_SCHEMA_VERSION, GIF_EXPORT_CONFIG } from '../config/template';

export const COLLECTION_SCHEMA_VERSION = 1;

export const COVER_SPEC = {
    width: GIF_EXPORT_CONFIG.coverWidth,
    height: GIF_EXPORT_CONFIG.coverHeight,
    thumbnailWidth: GIF_EXPORT_CONFIG.thumbnailWidth,
    thumbnailHeight: GIF_EXPORT_CONFIG.thumbnailHeight,
    mimeType: 'image/png',
};

const cloneJson = (value) => {
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
};

export async function sha256Hex(buffer) {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
        const digest = await crypto.subtle.digest('SHA-256', buffer);
        return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // 非安全上下文回退：FNV-1a（仅保证本地可用，不作为安全校验）
    const bytes = new Uint8Array(buffer);
    let hash = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i += 1) {
        hash ^= bytes[i];
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return `fnv1a-${hash.toString(16).padStart(8, '0')}`;
}

// 从工程立绘 data URL 提取只读素材记录（Blob + 内容哈希 + 元信息）
export async function createAssetRecordFromProject(project, now = new Date()) {
    if (!project || !project.image) return null;
    const response = await fetch(project.image);
    const blob = await response.blob();
    const buffer = await blob.arrayBuffer();
    const hash = await sha256Hex(buffer);
    const meta = project.imageMeta || {};
    const mimeType = meta.fileType || blob.type || 'image/png';
    return {
        assetId: `sha256:${hash}`,
        fileName: meta.fileName || 'artwork',
        mimeType,
        width: meta.width || 0,
        height: meta.height || 0,
        isGif: Boolean(meta.isGif || mimeType === 'image/gif'),
        size: blob.size || buffer.byteLength,
        blob,
        createdAt: new Date(now).toISOString(),
    };
}

// 生成存入收藏库的工程快照：原图由 Asset 单独保存，快照中不重复内嵌 data URL
export function createStoredProjectSnapshot(project, assetId = null) {
    const snapshot = cloneJson(project);
    snapshot.image = null;
    snapshot.assetId = assetId || null;
    snapshot.schemaVersion = CARD_SCHEMA_VERSION;
    return snapshot;
}

// 从收藏快照 + 原图 data URL 还原可编辑工程（阶段 4 回编时使用）
export function hydrateProjectFromSnapshot(snapshot, imageDataUrl) {
    const project = cloneJson(snapshot);
    delete project.assetId;
    project.image = imageDataUrl ?? null;
    project.schemaVersion = CARD_SCHEMA_VERSION;
    return project;
}

// 生成收藏项（加入收藏接口；存储层在阶段 4 接入）
export function buildCollectionItem({ project, cover, thumbnail, asset = null, now = new Date() }) {
    if (!project || typeof project !== 'object') {
        throw new Error('缺少卡牌工程数据，无法生成收藏记录。');
    }
    if (!project.cardId) {
        throw new Error('缺少 cardId，无法生成收藏记录。');
    }
    if (!cover || !cover.blob) {
        throw new Error('缺少封面图片，无法生成收藏记录。');
    }
    const timestamp = new Date(now).toISOString();
    return {
        id: project.cardId,
        cardId: project.cardId,
        schemaVersion: COLLECTION_SCHEMA_VERSION,
        title: (project.name || '').trim() || '未命名卡牌',
        projectSnapshot: createStoredProjectSnapshot(project, asset ? asset.assetId : null),
        assetId: asset ? asset.assetId : null,
        cover: {
            blob: cover.blob,
            mimeType: cover.mimeType || COVER_SPEC.mimeType,
            width: cover.width || COVER_SPEC.width,
            height: cover.height || COVER_SPEC.height,
        },
        thumbnail: thumbnail ? {
            blob: thumbnail.blob,
            mimeType: thumbnail.mimeType || COVER_SPEC.mimeType,
            width: thumbnail.width || COVER_SPEC.thumbnailWidth,
            height: thumbnail.height || COVER_SPEC.thumbnailHeight,
        } : null,
        createdAt: timestamp,
        updatedAt: timestamp,
    };
}

// 更新原卡时原地更新收藏项内容并刷新 updatedAt，保持 id / createdAt
export function updateCollectionItem(existingItem, { project, cover, thumbnail, asset = null, now = new Date() }) {
    if (!existingItem || !existingItem.id) {
        throw new Error('缺少待更新的收藏记录。');
    }
    const updated = buildCollectionItem({ project, cover, thumbnail, asset, now });
    return {
        ...existingItem,
        ...updated,
        id: existingItem.id,
        cardId: existingItem.cardId || updated.cardId,
        createdAt: existingItem.createdAt,
    };
}
