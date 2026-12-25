// 2:3 卡牌模板与立绘构图数据约定（阶段 2）
// 决策：逻辑尺寸 600×900，默认 2 倍导出 1200×1800（DEC-013）。

export const CARD_TEMPLATE = {
    width: 600,
    height: 900,
    aspectRatio: 2 / 3,
    exportPixelRatio: 2,
    exportWidth: 1200,
    exportHeight: 1800,
};

// 工程数据版本：阶段 2 引入 framing，阶段 3 在工程中固化 cardId 与 schemaVersion
export const CARD_SCHEMA_VERSION = 2;

// GIF 导出参数（阶段 3 暂定，最终上限待 Q-02 确认）
export const GIF_EXPORT_CONFIG = {
    width: 600,
    height: 900,
    maxFrames: 36,          // 超出时对源 GIF 完整循环均匀采样，保留总循环时长
    maxSourceFrames: 600,   // 超过后拒绝导出，避免解析占用过多内存
    quality: 10,            // gif.js 像素采样间隔，数值越小画质越好、越慢
    workers: 2,
    background: '#111111',  // GIF 不支持半透明，透明区域以深色背景填充
    minDelayMs: 20,
    coverWidth: 600,
    coverHeight: 900,
    thumbnailWidth: 240,
    thumbnailHeight: 360,
};

export function createCardId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeFileName(name, fallback = '卡牌') {
    const cleaned = String(name || '')
        .replace(/[\\/:*?"<>|]/g, '_')
        .split('')
        .filter(ch => ch.charCodeAt(0) >= 32)
        .join('')
        .replace(/^\.+/, '')
        .trim()
        .slice(0, 80);
    return cleaned || fallback;
}

// 立绘上传限制（首版暂定 25 MB，GIF 帧数 / 分辨率上限在阶段 2–3 实测后补充，见 Q-02）
export const ART_ACCEPT = 'image/png,image/gif';
export const MAX_ART_FILE_MB = 25;
export const MAX_ART_FILE_BYTES = MAX_ART_FILE_MB * 1024 * 1024;

// 立绘构图参数（与分辨率无关：offset 为视口宽高的归一化比例，zoom 为相对视口的倍数）
export const DEFAULT_FRAMING = {
    fit: 'cover', // cover：填充画框并裁剪（默认）；contain：完整显示
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    opacity: 1,
    blur: 0,
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const toNumber = (value, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

export function normalizeFraming(input, legacyImagePos) {
    const source = input && typeof input === 'object' ? { ...input } : null;
    if (!source && legacyImagePos) {
        // 兼容阶段 1 及上游工程 JSON 的 imagePos（像素坐标按 400×640 模板估算归一化）
        return {
            ...DEFAULT_FRAMING,
            fit: 'cover',
            zoom: clamp(toNumber(legacyImagePos.scale, 1), 0.25, 5),
            offsetX: clamp(toNumber(legacyImagePos.x, 0) / 400, -1.5, 1.5),
            offsetY: clamp(toNumber(legacyImagePos.y, 0) / 640, -1.5, 1.5),
            rotation: clamp(toNumber(legacyImagePos.rotate, 0), -180, 180),
            opacity: clamp(toNumber(legacyImagePos.opacity, 1), 0, 1),
            blur: clamp(toNumber(legacyImagePos.blur, 0), 0, 10),
        };
    }
    const f = { ...DEFAULT_FRAMING, ...(source || {}) };
    return {
        fit: f.fit === 'contain' ? 'contain' : 'cover',
        zoom: clamp(toNumber(f.zoom, 1), 0.25, 5),
        offsetX: clamp(toNumber(f.offsetX, 0), -1.5, 1.5),
        offsetY: clamp(toNumber(f.offsetY, 0), -1.5, 1.5),
        rotation: clamp(toNumber(f.rotation, 0), -180, 180),
        opacity: clamp(toNumber(f.opacity, 1), 0, 1),
        blur: clamp(toNumber(f.blur, 0), 0, 10),
    };
}

// 导入工程 JSON 时统一补齐默认值与旧字段迁移
export function migrateCardData(input, prev = {}) {
    const next = {
        ...prev,
        ...input,
        stickers: Array.isArray(input.stickers) ? input.stickers : (prev.stickers || []),
        role: input.role || prev.role || 'Attack',
    };
    if (input.framing) {
        next.framing = normalizeFraming(input.framing);
    } else if (input.imagePos) {
        next.framing = normalizeFraming(null, input.imagePos);
    } else {
        next.framing = normalizeFraming(prev.framing, prev.imagePos);
    }
    next.imageMeta = input.imageMeta || prev.imageMeta || null;
    // 工程标识与版本：已有 cardId 保留（用于收藏回编），无 cardId 的旧工程分配新标识
    next.cardId = typeof input.cardId === 'string' && input.cardId.trim()
        ? input.cardId.trim()
        : createCardId();
    next.schemaVersion = CARD_SCHEMA_VERSION;
    return next;
}

export function getImageMeta(data) {
    if (data?.imageMeta) return data.imageMeta;
    if (!data?.image) return null;
    const isGif = typeof data.image === 'string' && data.image.startsWith('data:image/gif');
    return { fileName: '', fileType: isGif ? 'image/gif' : 'image/png', width: 0, height: 0, isGif, size: 0 };
}
