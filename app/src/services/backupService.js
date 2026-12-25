// 收藏库整库备份与恢复（阶段 4）
// 备份包结构见 ADR-001 3.4：单个 ZIP，包含 manifest.json、assets/、items/、covers/、thumbnails/。
// 恢复流程先完成版本、清单与逐文件 SHA-256 校验，确认无误后才写入数据库。

import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { CARD_SCHEMA_VERSION } from '../config/template';
import { COLLECTION_SCHEMA_VERSION, sha256Hex } from './collectionContract';

export const BACKUP_FORMAT = 'card-workshop-backup';
export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_ACCEPT = '.zip,.cworkshop';
const MAX_ARCHIVE_ENTRIES = 5000;

function safeId(id) {
    return String(id || '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'item';
}

function assetFilePath(assetId) {
    return `assets/${safeId(String(assetId).replace(/^sha256:/, ''))}`;
}

async function blobToBytes(blob, label) {
    if (!(blob instanceof Blob)) {
        throw new Error(`收藏数据缺少${label}，无法生成备份。`);
    }
    return new Uint8Array(await blob.arrayBuffer());
}

function appendManifestFile(filesMap, manifestFiles, path, bytes) {
    filesMap[path] = bytes;
    manifestFiles.push({ path, bytes: bytes.byteLength });
    return bytes;
}

export function buildBackupFileName(now = new Date()) {
    const d = now instanceof Date ? now : new Date(now);
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    return `卡牌工坊收藏库备份-${stamp}.zip`;
}

export async function buildBackupBlob({ items = [], assets = [] }, now = new Date()) {
    if (!items.length) {
        throw new Error('收藏库为空，没有可备份的卡牌。');
    }
    const filesMap = {};
    const manifestFiles = [];

    // 1) 素材文件
    const manifestAssets = [];
    for (const asset of assets) {
        if (!asset || !asset.assetId || !(asset.blob instanceof Blob)) {
            throw new Error('收藏库中的素材记录不完整，无法生成备份。');
        }
        const path = assetFilePath(asset.assetId);
        const bytes = await blobToBytes(asset.blob, '原始素材');
        appendManifestFile(filesMap, manifestFiles, path, bytes);
        manifestAssets.push({
            assetId: asset.assetId,
            fileName: asset.fileName || 'artwork',
            mimeType: asset.mimeType || asset.blob.type || 'application/octet-stream',
            width: asset.width || 0,
            height: asset.height || 0,
            isGif: Boolean(asset.isGif),
            size: asset.size || bytes.byteLength,
            createdAt: asset.createdAt || new Date(now).toISOString(),
            path,
        });
    }

    // 2) 收藏记录（不含 Blob 字段，Blob 单独写入 covers / thumbnails）
    for (const item of items) {
        if (!item || !item.id || !item.projectSnapshot) {
            throw new Error('收藏记录不完整，无法生成备份。');
        }
        const idPart = safeId(item.id);
        const coverBytes = await blobToBytes(item.cover?.blob, '收藏封面');
        const coverPath = `covers/${idPart}.png`;
        appendManifestFile(filesMap, manifestFiles, coverPath, coverBytes);

        let thumbnailMeta = null;
        if (item.thumbnail && item.thumbnail.blob instanceof Blob) {
            const thumbBytes = await blobToBytes(item.thumbnail.blob, '收藏缩略图');
            const thumbPath = `thumbnails/${idPart}.png`;
            appendManifestFile(filesMap, manifestFiles, thumbPath, thumbBytes);
            thumbnailMeta = {
                mimeType: item.thumbnail.mimeType || 'image/png',
                width: item.thumbnail.width || 240,
                height: item.thumbnail.height || 360,
                path: thumbPath,
            };
        }

        const record = {
            id: item.id,
            cardId: item.cardId || item.id,
            schemaVersion: item.schemaVersion || COLLECTION_SCHEMA_VERSION,
            title: item.title || '',
            projectSnapshot: item.projectSnapshot,
            assetId: item.assetId || null,
            cover: {
                mimeType: item.cover?.mimeType || 'image/png',
                width: item.cover?.width || 600,
                height: item.cover?.height || 900,
                path: coverPath,
            },
            thumbnail: thumbnailMeta,
            createdAt: item.createdAt || new Date(now).toISOString(),
            updatedAt: item.updatedAt || item.createdAt || new Date(now).toISOString(),
        };
        const itemPath = `items/${idPart}.json`;
        const itemBytes = strToU8(JSON.stringify(record, null, 2));
        appendManifestFile(filesMap, manifestFiles, itemPath, itemBytes);
    }

    // 3) 逐文件 SHA-256 与清单
    for (const entry of manifestFiles) {
        entry.sha256 = await sha256Hex(filesMap[entry.path]);
    }
    const manifest = {
        format: BACKUP_FORMAT,
        formatVersion: BACKUP_FORMAT_VERSION,
        collectionSchemaVersion: COLLECTION_SCHEMA_VERSION,
        projectSchemaVersion: CARD_SCHEMA_VERSION,
        exportedAt: new Date(now).toISOString(),
        appVersion: '2.0.0',
        itemCount: items.length,
        assetCount: assets.length,
        assets: manifestAssets,
        files: manifestFiles,
    };
    filesMap['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
    const zipped = zipSync(filesMap, { level: 0 });
    return new Blob([zipped], { type: 'application/zip' });
}

function parseManifestJson(bytes) {
    try {
        return JSON.parse(strFromU8(bytes));
    } catch {
        throw new Error('备份包清单（manifest.json）损坏，无法读取。');
    }
}

function bytesToBlob(bytes, mimeType) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return new Blob([copy], { type: mimeType || 'application/octet-stream' });
}

// 校验备份包并还原为可在 IndexedDB 中写入的数据；校验失败不产生任何写入
export async function parseBackupFile(arrayBuffer) {
    let zip;
    try {
        zip = unzipSync(new Uint8Array(arrayBuffer));
    } catch {
        throw new Error('备份文件无法解压，可能不是有效的卡牌工坊备份包（.zip）。');
    }
    const entryNames = Object.keys(zip);
    if (entryNames.length > MAX_ARCHIVE_ENTRIES) {
        throw new Error('备份包内文件数量异常，已拒绝恢复。');
    }
    if (!zip['manifest.json']) {
        throw new Error('备份包缺少 manifest.json，无法识别为卡牌工坊备份。');
    }
    const manifest = parseManifestJson(zip['manifest.json']);
    if (!manifest || manifest.format !== BACKUP_FORMAT) {
        throw new Error('不是卡牌工坊收藏库备份包。');
    }
    if (manifest.formatVersion !== BACKUP_FORMAT_VERSION) {
        throw new Error(`备份包版本不受支持（formatVersion = ${manifest.formatVersion}）。`);
    }
    if (manifest.collectionSchemaVersion !== COLLECTION_SCHEMA_VERSION) {
        throw new Error(`备份包收藏数据版本不受支持（collectionSchemaVersion = ${manifest.collectionSchemaVersion}）。`);
    }
    if (!(Number(manifest.projectSchemaVersion) <= CARD_SCHEMA_VERSION)) {
        throw new Error(`备份包工程数据版本高于当前应用（projectSchemaVersion = ${manifest.projectSchemaVersion}），无法恢复。`);
    }
    if (!Array.isArray(manifest.files) || !Array.isArray(manifest.assets)) {
        throw new Error('备份包清单结构无效，无法恢复。');
    }
    const itemCount = Number(manifest.itemCount);
    const assetCount = Number(manifest.assetCount);
    if (!Number.isInteger(itemCount) || itemCount <= 0) {
        throw new Error('备份包中没有收藏记录，无法恢复。');
    }
    if (!Number.isInteger(assetCount) || assetCount < 0) {
        throw new Error('备份包清单结构无效，无法恢复。');
    }

    // 1) 逐文件校验存在性、大小与 SHA-256
    const validatedPaths = new Set();
    for (const entry of manifest.files) {
        if (!entry || typeof entry.path !== 'string' || !entry.path || entry.path === 'manifest.json') {
            throw new Error('备份包清单中存在无效文件条目。');
        }
        if (validatedPaths.has(entry.path)) {
            throw new Error(`备份包清单中存在重复文件条目：${entry.path}`);
        }
        const bytes = zip[entry.path];
        if (!bytes) {
            throw new Error(`备份包缺少文件：${entry.path}`);
        }
        if (Number(entry.bytes) !== bytes.byteLength) {
            throw new Error(`备份文件大小校验失败：${entry.path}`);
        }
        const actualHash = await sha256Hex(bytes);
        if (!entry.sha256 || String(entry.sha256).toLowerCase() !== actualHash.toLowerCase()) {
            throw new Error(`备份文件校验失败：${entry.path}，备份包可能已损坏或被修改。`);
        }
        validatedPaths.add(entry.path);
    }

    // 2) 还原素材
    const assets = [];
    const assetMap = new Map();
    for (const entry of manifest.assets) {
        if (!entry || typeof entry.assetId !== 'string' || !entry.assetId || typeof entry.path !== 'string') {
            throw new Error('备份包素材清单无效。');
        }
        if (!validatedPaths.has(entry.path)) {
            throw new Error(`备份包素材文件未经校验：${entry.path}`);
        }
        const blob = bytesToBlob(zip[entry.path], entry.mimeType);
        const asset = {
            assetId: entry.assetId,
            fileName: entry.fileName || 'artwork',
            mimeType: entry.mimeType || blob.type || 'application/octet-stream',
            width: Number(entry.width) || 0,
            height: Number(entry.height) || 0,
            isGif: Boolean(entry.isGif),
            size: Number(entry.size) || blob.size,
            createdAt: entry.createdAt || new Date().toISOString(),
            blob,
        };
        if (assetMap.has(asset.assetId)) {
            throw new Error(`备份包中存在重复素材：${asset.assetId}`);
        }
        assetMap.set(asset.assetId, asset);
        assets.push(asset);
    }
    if (assets.length !== assetCount) {
        throw new Error('备份包素材数量与清单不一致，无法恢复。');
    }

    // 3) 还原收藏记录
    const itemPaths = Object.keys(zip)
        .filter(path => path.startsWith('items/') && path.endsWith('.json'))
        .sort();
    if (itemPaths.length !== itemCount) {
        throw new Error('备份包收藏记录数量与清单不一致，无法恢复。');
    }
    const items = [];
    const seenIds = new Set();
    for (const itemPath of itemPaths) {
        if (!validatedPaths.has(itemPath)) {
            throw new Error(`备份包收藏记录未经校验：${itemPath}`);
        }
        let record;
        try {
            record = JSON.parse(strFromU8(zip[itemPath]));
        } catch {
            throw new Error(`备份包收藏记录损坏：${itemPath}`);
        }
        if (!record || typeof record.id !== 'string' || !record.id || !record.projectSnapshot || typeof record.projectSnapshot !== 'object') {
            throw new Error(`备份包收藏记录结构无效：${itemPath}`);
        }
        if (seenIds.has(record.id)) {
            throw new Error(`备份包中存在重复收藏记录：${record.id}`);
        }
        seenIds.add(record.id);
        if (record.assetId && !assetMap.has(record.assetId)) {
            throw new Error(`收藏记录「${record.title || record.id}」引用的素材缺失：${record.assetId}`);
        }
        if (!record.cover || typeof record.cover.path !== 'string' || !validatedPaths.has(record.cover.path)) {
            throw new Error(`收藏记录「${record.title || record.id}」缺少有效的封面文件。`);
        }
        const coverBlob = bytesToBlob(zip[record.cover.path], record.cover.mimeType || 'image/png');
        let thumbnail = null;
        if (record.thumbnail) {
            if (typeof record.thumbnail.path !== 'string' || !validatedPaths.has(record.thumbnail.path)) {
                throw new Error(`收藏记录「${record.title || record.id}」缺少有效的缩略图文件。`);
            }
            thumbnail = {
                blob: bytesToBlob(zip[record.thumbnail.path], record.thumbnail.mimeType || 'image/png'),
                mimeType: record.thumbnail.mimeType || 'image/png',
                width: Number(record.thumbnail.width) || 240,
                height: Number(record.thumbnail.height) || 360,
            };
        }
        items.push({
            id: record.id,
            cardId: record.cardId || record.id,
            schemaVersion: Number(record.schemaVersion) || COLLECTION_SCHEMA_VERSION,
            title: record.title || '未命名卡牌',
            projectSnapshot: record.projectSnapshot,
            assetId: record.assetId || null,
            cover: {
                blob: coverBlob,
                mimeType: record.cover.mimeType || 'image/png',
                width: Number(record.cover.width) || 600,
                height: Number(record.cover.height) || 900,
            },
            thumbnail,
            createdAt: record.createdAt || new Date().toISOString(),
            updatedAt: record.updatedAt || record.createdAt || new Date().toISOString(),
        });
    }

    return {
        items,
        assets,
        summary: {
            itemCount: items.length,
            assetCount: assets.length,
            exportedAt: manifest.exportedAt || '',
            appVersion: manifest.appVersion || '',
            formatVersion: manifest.formatVersion,
        },
    };
}

export function triggerBlobDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = fileName;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
}
