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
    return next;
}

export function getImageMeta(data) {
    if (data?.imageMeta) return data.imageMeta;
    if (!data?.image) return null;
    const isGif = typeof data.image === 'string' && data.image.startsWith('data:image/gif');
    return { fileName: '', fileType: isGif ? 'image/gif' : 'image/png', width: 0, height: 0, isGif, size: 0 };
}
