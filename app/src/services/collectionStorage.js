// 收藏库本地存储层（IndexedDB，阶段 4）
// 结构见 ADR-001 3.3：assets（原始素材 Blob）、items（CollectionItem，含封面 / 缩略图 Blob）、meta。

const DB_NAME = 'card-workshop';
const DB_VERSION = 1;
const ASSETS = 'assets';
const ITEMS = 'items';
const META = 'meta';

let dbPromise = null;

export function wrapStorageError(error) {
    if (error && typeof error === 'object') {
        if (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
            return new Error('浏览器本地存储空间不足，无法保存收藏。请先导出整库备份并清理部分收藏，或释放磁盘空间后重试。');
        }
        if (error.name === 'VersionError') {
            return new Error('收藏库数据版本与本页面不兼容，请刷新页面后重试。');
        }
        if (error.name === 'SecurityError' || error.name === 'InvalidStateError') {
            return new Error('当前浏览器环境不允许使用本地收藏库（IndexedDB），请更换浏览器或关闭无痕模式后重试。');
        }
        if (error.message && /[\u4e00-\u9fff]/.test(error.message)) {
            return error instanceof Error ? error : new Error(String(error.message));
        }
        return new Error(`收藏库读写失败：${error.message || '未知错误'}`);
    }
    return new Error('收藏库读写失败，请重试。');
}

export function openCollectionDb() {
    if (typeof indexedDB === 'undefined') {
        return Promise.reject(new Error('当前浏览器不支持本地收藏库存储（IndexedDB 不可用）。'));
    }
    if (!dbPromise) {
        dbPromise = new Promise((resolve, reject) => {
            let request;
            try {
                request = indexedDB.open(DB_NAME, DB_VERSION);
            } catch (error) {
                reject(wrapStorageError(error));
                return;
            }
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains(ASSETS)) {
                    db.createObjectStore(ASSETS, { keyPath: 'assetId' });
                }
                if (!db.objectStoreNames.contains(ITEMS)) {
                    const store = db.createObjectStore(ITEMS, { keyPath: 'id' });
                    store.createIndex('updatedAt', 'updatedAt', { unique: false });
                    store.createIndex('createdAt', 'createdAt', { unique: false });
                }
                if (!db.objectStoreNames.contains(META)) {
                    db.createObjectStore(META, { keyPath: 'key' });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => {
                dbPromise = null;
                reject(wrapStorageError(request.error));
            };
            request.onblocked = () => {
                dbPromise = null;
                reject(new Error('收藏库数据库被其他页面占用，请关闭其他标签页后重试。'));
            };
        });
    }
    return dbPromise;
}

function requestAsPromise(request) {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(wrapStorageError(request.error));
    });
}

function transactionDone(tx) {
    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(wrapStorageError(tx.error));
        tx.onabort = () => reject(wrapStorageError(tx.error || new Error('收藏库操作被中止。')));
    });
}

function sortItems(items) {
    return [...items].sort((a, b) => {
        const ta = Date.parse(a.updatedAt || a.createdAt || 0) || 0;
        const tb = Date.parse(b.updatedAt || b.createdAt || 0) || 0;
        return tb - ta;
    });
}

export async function listCollectionItems() {
    const db = await openCollectionDb();
    const tx = db.transaction(ITEMS, 'readonly');
    const done = transactionDone(tx);
    const items = await requestAsPromise(tx.objectStore(ITEMS).getAll());
    await done;
    return sortItems(items || []);
}

export async function getCollectionItem(id) {
    if (!id) return null;
    const db = await openCollectionDb();
    const tx = db.transaction(ITEMS, 'readonly');
    const done = transactionDone(tx);
    const item = await requestAsPromise(tx.objectStore(ITEMS).get(id));
    await done;
    return item || null;
}

export async function getAsset(assetId) {
    if (!assetId) return null;
    const db = await openCollectionDb();
    const tx = db.transaction(ASSETS, 'readonly');
    const done = transactionDone(tx);
    const asset = await requestAsPromise(tx.objectStore(ASSETS).get(assetId));
    await done;
    return asset || null;
}

// 写入或更新一条收藏记录；同时清理不再被任何记录引用的旧素材
export async function putCollectionItem(item, asset = null) {
    if (!item || !item.id) throw new Error('缺少要保存的收藏记录。');
    const db = await openCollectionDb();
    const tx = db.transaction([ITEMS, ASSETS], 'readwrite');
    const done = transactionDone(tx);
    const itemStore = tx.objectStore(ITEMS);
    const assetStore = tx.objectStore(ASSETS);

    const getReq = itemStore.get(item.id);
    getReq.onsuccess = () => {
        try {
            const previous = getReq.result || null;
            if (asset && asset.assetId) {
                assetStore.put(asset);
            }
            itemStore.put(item);
            if (previous && previous.assetId && previous.assetId !== item.assetId) {
                const oldAssetId = previous.assetId;
                const allReq = itemStore.getAll();
                allReq.onsuccess = () => {
                    const stillUsed = (allReq.result || []).some(it => it.assetId === oldAssetId);
                    if (!stillUsed) assetStore.delete(oldAssetId);
                };
            }
        } catch {
            try { tx.abort(); } catch { /* 忽略 */ }
        }
    };
    await done;
    return item;
}

// 移除单条收藏记录与不再使用的素材副本
export async function deleteCollectionItem(id) {
    if (!id) return;
    const db = await openCollectionDb();
    const tx = db.transaction([ITEMS, ASSETS], 'readwrite');
    const done = transactionDone(tx);
    const itemStore = tx.objectStore(ITEMS);
    const assetStore = tx.objectStore(ASSETS);

    const getReq = itemStore.get(id);
    getReq.onsuccess = () => {
        try {
            const existing = getReq.result || null;
            itemStore.delete(id);
            if (existing && existing.assetId) {
                const assetId = existing.assetId;
                const allReq = itemStore.getAll();
                allReq.onsuccess = () => {
                    const stillUsed = (allReq.result || []).some(it => it.assetId === assetId);
                    if (!stillUsed) assetStore.delete(assetId);
                };
            }
        } catch {
            try { tx.abort(); } catch { /* 忽略 */ }
        }
    };
    await done;
}

// 清空收藏库：仅清空 IndexedDB 中的收藏副本，不触碰用户本地原始文件
export async function clearCollection() {
    const db = await openCollectionDb();
    const tx = db.transaction([ITEMS, ASSETS], 'readwrite');
    const done = transactionDone(tx);
    tx.objectStore(ITEMS).clear();
    tx.objectStore(ASSETS).clear();
    await done;
}

export async function getAllLibraryData() {
    const db = await openCollectionDb();
    const tx = db.transaction([ITEMS, ASSETS], 'readonly');
    const done = transactionDone(tx);
    const itemStore = tx.objectStore(ITEMS);
    const assetStore = tx.objectStore(ASSETS);
    const [items, assets] = await Promise.all([
        requestAsPromise(itemStore.getAll()),
        requestAsPromise(assetStore.getAll()),
    ]);
    await done;
    return { items: items || [], assets: assets || [] };
}

// 恢复备份：单事务覆盖整库，失败时自动回滚
export async function replaceLibrary({ items = [], assets = [] }) {
    const db = await openCollectionDb();
    const tx = db.transaction([ITEMS, ASSETS], 'readwrite');
    const done = transactionDone(tx);
    const itemStore = tx.objectStore(ITEMS);
    const assetStore = tx.objectStore(ASSETS);
    try {
        itemStore.clear();
        assetStore.clear();
        for (const asset of assets) {
            if (!asset || !asset.assetId) throw new Error('备份中的素材记录无效。');
            assetStore.put(asset);
        }
        for (const item of items) {
            if (!item || !item.id) throw new Error('备份中的收藏记录无效。');
            itemStore.put(item);
        }
    } catch (error) {
        try { tx.abort(); } catch { /* 忽略 */ }
        throw error;
    }
    await done;
}

export async function estimateStorageUsage() {
    if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.estimate !== 'function') {
        return null;
    }
    try {
        const { usage = 0, quota = 0 } = await navigator.storage.estimate();
        return { usage, quota };
    } catch {
        return null;
    }
}

export function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
    if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
    return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export { DB_NAME, DB_VERSION };
