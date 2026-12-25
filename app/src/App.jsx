import React, { useState, useEffect, useRef, useCallback } from 'react';
import Card3D from './components/Card/Card3D';
import ControlPanel from './components/Editor/ControlPanel';
import CardFace from './components/Card/CardFace'; // 导出用卡面
import LibraryView from './components/Collection/LibraryView';
import ExhibitionView from './components/Collection/ExhibitionView';
import ConfirmDialog from './components/Common/ConfirmDialog';
import {
  CARD_SCHEMA_VERSION,
  CARD_TEMPLATE,
  DEFAULT_FRAMING,
  createCardId,
  normalizeFraming,
} from './config/template';
import {
  createCollectionPayloadFromProject,
  exportCardGif,
  exportCardPng,
} from './services/exportService';
import { hydrateProjectFromSnapshot } from './services/collectionContract';
import {
  clearCollection,
  deleteCollectionItem,
  estimateStorageUsage,
  getAsset,
  getCollectionItem,
  getAllLibraryData,
  listCollectionItems,
  putCollectionItem,
  replaceLibrary,
} from './services/collectionStorage';
import {
  buildBackupBlob,
  buildBackupFileName,
  parseBackupFile,
  triggerBlobDownload,
} from './services/backupService';

const cloneProject = (project) => {
  if (typeof structuredClone === 'function') return structuredClone(project);
  return JSON.parse(JSON.stringify(project));
};

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('读取收藏素材失败，请重试。'));
  reader.readAsDataURL(blob);
});

const createDefaultCardData = () => ({
  cardId: createCardId(),
  schemaVersion: CARD_SCHEMA_VERSION,
  name: '闪光猫',
  power: 100,
  type: 'Normal',
  role: 'Attack',
  category: 'Human',
  rarity: 'Standard',
  layout: 'Standard',
  cardPattern: 'none',
  patternScale: 100,
  patternOpacity: 30,
  imageLayer: 'top',
  description: '传说中毛茸茸的猫咪，身上闪烁着如千颗太阳般的光辉。',
  image: null,
  imageMeta: null,
  framing: { ...DEFAULT_FRAMING },
  bgImage: null,
  bgPos: { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, blur: 0 },
  rarityBrightness: 100,
  level: 'Uncommon',
  stars: 5,
  enableEffect: true,
  imageLayerEffect: 11,
  fontFamily: 'Itim',
  typeStyle: 'Normal',
  categoryStyle: 'Normal',
  stickers: [],
});

const navButtonStyle = (active) => ({
  padding: '8px 14px',
  borderRadius: '8px',
  border: active ? '1px solid #5b7cfa' : '1px solid transparent',
  background: active ? '#263a6b' : 'transparent',
  color: active ? '#fff' : '#aaa',
  cursor: 'pointer',
  fontWeight: active ? 'bold' : 'normal',
  fontSize: '0.9rem',
});

/**
 * App 组件
 *
 * 应用入口：制作卡牌（编辑器）+ 收藏库（封面卡墙 / 单卡展览）+ 整库备份恢复。
 * 模板逻辑尺寸 600×900（2:3），PNG 默认 2x 导出 1200×1800，GIF 导出 600×900。
 */
function App() {
  const cardRef = useRef(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const [cardData, setCardData] = useState(createDefaultCardData);

  const [isFlipped, setIsFlipped] = useState(false);
  const [zoom, setZoom] = useState(() => {
    if (typeof window === 'undefined') return 1;
    const fitted = (window.innerHeight - 200) / CARD_TEMPLATE.height;
    return Number(Math.min(1, Math.max(0.5, fitted)).toFixed(2));
  });
  const [cardY, setCardY] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  // ---- 视图与收藏状态 ----
  const [view, setView] = useState('editor'); // 'editor' | 'library' | 'exhibition'
  const [editContext, setEditContext] = useState(null); // { originalId, title, originalProject }
  const [libraryItems, setLibraryItems] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState('');
  const [libraryNotice, setLibraryNotice] = useState('');
  const [storageInfo, setStorageInfo] = useState(null);
  const [libraryBusy, setLibraryBusy] = useState(false);
  const [exhibitionId, setExhibitionId] = useState(null);
  const [exhibitionReload, setExhibitionReload] = useState(0);
  const [exhibitionData, setExhibitionData] = useState({ item: null, project: null, loading: false, error: '' });
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const refreshLibrary = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLibraryLoading(true);
    setLibraryError('');
    try {
      const items = await listCollectionItems();
      setLibraryItems(items);
      const estimate = await estimateStorageUsage();
      setStorageInfo(estimate);
      return items;
    } catch (error) {
      console.error('读取收藏库失败：', error);
      setLibraryError(error?.message || '读取收藏库失败，请重试。');
      return [];
    } finally {
      if (!silent) setLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshLibrary({ silent: true });
  }, [refreshLibrary]);

  // 预加载 / 切换单卡展览
  useEffect(() => {
    if (view !== 'exhibition' || !exhibitionId) return undefined;
    let cancelled = false;
    let objectUrl = null;
    setExhibitionData({ item: null, project: null, loading: true, error: '' });
    (async () => {
      try {
        const item = await getCollectionItem(exhibitionId);
        if (!item) throw new Error('该收藏记录不存在，可能已被移除。');
        const asset = item.assetId ? await getAsset(item.assetId) : null;
        if (item.assetId && !asset) {
          throw new Error('该收藏卡的原图素材缺失，可能数据已损坏或未完整导入。');
        }
        if (asset?.blob) objectUrl = URL.createObjectURL(asset.blob);
        const project = hydrateProjectFromSnapshot(item.projectSnapshot, objectUrl || null);
        if (cancelled) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          return;
        }
        setExhibitionData({ item, project, loading: false, error: '' });
      } catch (error) {
        console.error('加载收藏卡失败：', error);
        if (!cancelled) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          setExhibitionData({ item: null, project: null, loading: false, error: error?.message || '加载收藏卡失败，请重试。' });
        }
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [view, exhibitionId, exhibitionReload]);

  const existingCollectionItem = libraryItems.find(it => it.id === cardData.cardId) || null;
  const exhibitionIndex = exhibitionId ? libraryItems.findIndex(it => it.id === exhibitionId) : -1;
  const canPrev = exhibitionIndex > 0;
  const canNext = exhibitionIndex >= 0 && exhibitionIndex < libraryItems.length - 1;

  // ---- 编辑器状态 ----
  const updateCardData = (updater) => {
    setCardData(prev => (typeof updater === 'function' ? updater(prev) : updater));
    setIsDirty(true);
  };

  const updateFraming = (patch) => {
    setCardData(prev => ({
      ...prev,
      framing: normalizeFraming({ ...normalizeFraming(prev.framing, prev.imagePos), ...patch }),
    }));
    setIsDirty(true);
  };

  const exportCard = async () => {
    if (cardRef.current === null) {
      throw new Error('导出容器不可用，请刷新页面后重试。');
    }
    return exportCardPng(cardRef.current, cardData);
  };

  const exportGif = async (onProgress) => {
    if (cardRef.current === null) {
      throw new Error('导出容器不可用，请刷新页面后重试。');
    }
    return exportCardGif({ node: cardRef.current, project: cardData, onProgress });
  };

  // ---- 收藏：加入 / 更新 / 另存 / 取消 ----
  const handleAddToCollection = async () => {
    if (cardRef.current === null) throw new Error('导出容器不可用，请刷新页面后重试。');
    const existing = await getCollectionItem(cardData.cardId);
    const { item, asset } = await createCollectionPayloadFromProject(cardRef.current, cardData, existing);
    await putCollectionItem(item, asset);
    const items = await refreshLibrary({ silent: true });
    setIsDirty(false);
    return { updated: Boolean(existing), title: item.title, count: items.length };
  };

  const handleUpdateOriginal = async () => {
    if (!editContext) throw new Error('当前不在收藏编辑模式。');
    if (cardRef.current === null) throw new Error('导出容器不可用，请刷新页面后重试。');
    const original = await getCollectionItem(editContext.originalId);
    if (!original) throw new Error('原收藏记录不存在，可能已被移除，无法更新原卡。');
    const projectForSave = { ...cardData, cardId: original.cardId || original.id };
    const { item, asset } = await createCollectionPayloadFromProject(cardRef.current, projectForSave, original);
    await putCollectionItem(item, asset);
    const items = await refreshLibrary({ silent: true });
    setEditContext(null);
    setIsDirty(false);
    setView('library');
    setExhibitionId(null);
    setLibraryError('');
    setLibraryNotice(`已更新原卡「${item.title}」（收藏库共 ${items.length} 张），其余收藏保持不变。`);
  };

  const handleSaveAsNew = async () => {
    if (!editContext) throw new Error('当前不在收藏编辑模式。');
    if (cardRef.current === null) throw new Error('导出容器不可用，请刷新页面后重试。');
    const newProject = { ...cardData, cardId: createCardId(), schemaVersion: CARD_SCHEMA_VERSION };
    const { item, asset } = await createCollectionPayloadFromProject(cardRef.current, newProject, null);
    await putCollectionItem(item, asset);
    setCardData(newProject);
    const items = await refreshLibrary({ silent: true });
    setEditContext(null);
    setIsDirty(false);
    setView('library');
    setExhibitionId(null);
    setLibraryError('');
    setLibraryNotice(`已另存为新卡「${item.title}」（收藏库共 ${items.length} 张），原收藏保持不变。`);
  };

  const applyCancelEdit = ({ navigate = true, notice = '' } = {}) => {
    if (editContext?.originalProject) {
      setCardData(cloneProject(editContext.originalProject));
    }
    setIsDirty(false);
    setEditContext(null);
    if (navigate) {
      setView('library');
      setExhibitionId(null);
      setLibraryNotice(notice);
      setLibraryError('');
      refreshLibrary({ silent: true });
    }
  };

  // ---- 确认弹窗 ----
  const askConfirm = (config) => setConfirmState(config);
  const closeConfirm = () => {
    if (!confirmBusy) setConfirmState(null);
  };
  const executeConfirm = async () => {
    if (!confirmState || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await confirmState.onConfirm?.();
      setConfirmState(null);
    } catch (error) {
      console.error('确认操作失败：', error);
      setLibraryError(error?.message || '操作失败，请重试。');
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  // ---- 收藏库 / 展览操作 ----
  const openLibrary = () => {
    setView('library');
    setExhibitionId(null);
    setLibraryNotice('');
    setLibraryError('');
    refreshLibrary();
  };

  const handleNewCard = () => {
    const reset = () => {
      setCardData(createDefaultCardData());
      setIsDirty(false);
      setEditContext(null);
      setView('editor');
      setExhibitionId(null);
      setLibraryNotice('');
      setLibraryError('');
      setExhibitionData({ item: null, project: null, loading: false, error: '' });
    };
    if (editContext) {
      askConfirm({
        title: '新建空白卡牌？',
        message: '当前正在从收藏库编辑卡牌。新建卡牌不会保存本次编辑，原收藏保持不变。',
        confirmLabel: '放弃编辑并新建',
        cancelLabel: '继续编辑',
        danger: true,
        onConfirm: async () => reset(),
      });
      return;
    }
    if (isDirty) {
      askConfirm({
        title: '新建空白卡牌？',
        message: '当前卡牌有未保存的更改，新建卡牌将丢弃这些更改（不会影响收藏库中已保存的卡牌）。',
        confirmLabel: '新建空白卡牌',
        cancelLabel: '取消',
        danger: true,
        onConfirm: async () => reset(),
      });
      return;
    }
    reset();
  };

  const handleNav = (target) => {
    if (target === 'editor') {
      if (view === 'editor') return;
      setView('editor');
      setExhibitionId(null);
      setLibraryNotice('');
      setLibraryError('');
      return;
    }
    if (view === 'library' || view === 'exhibition') {
      openLibrary();
      return;
    }
    // 从编辑器进入收藏库：若处于收藏回编模式，先确认放弃编辑
    if (editContext) {
      askConfirm({
        title: '放弃本次编辑？',
        message: '你正在从收藏库编辑卡牌。离开编辑器不会保存任何更改，原收藏保持不变。',
        confirmLabel: '放弃编辑并返回收藏库',
        cancelLabel: '继续编辑',
        danger: true,
        onConfirm: async () => {
          applyCancelEdit({ navigate: true, notice: '已取消编辑，原收藏未改变。' });
        },
      });
      return;
    }
    openLibrary();
  };

  const handleOpenExhibition = (item) => {
    if (!item) return;
    setView('exhibition');
    setExhibitionId(item.id);
    setLibraryNotice('');
    setLibraryError('');
  };

  const goRelative = (delta) => {
    if (exhibitionIndex < 0) return;
    const next = libraryItems[exhibitionIndex + delta];
    if (next) {
      setLibraryNotice('');
      setExhibitionId(next.id);
    }
  };

  const handleEditExhibition = async () => {
    if (libraryBusy) return;
    setLibraryBusy(true);
    try {
      let item = exhibitionData.item;
      if (!item && exhibitionId) item = await getCollectionItem(exhibitionId);
      if (!item) throw new Error('该收藏记录不存在，无法进入编辑。');
      const asset = item.assetId ? await getAsset(item.assetId) : null;
      if (item.assetId && !asset) throw new Error('该收藏卡的原图素材缺失，无法进入编辑。');
      const imageDataUrl = asset?.blob ? await blobToDataUrl(asset.blob) : null;
      const project = hydrateProjectFromSnapshot(item.projectSnapshot, imageDataUrl);
      const originalProject = cloneProject(project);
      setCardData(cloneProject(project));
      setIsDirty(false);
      setEditContext({ originalId: item.id, title: item.title || '未命名卡牌', originalProject });
      setView('editor');
      setExhibitionId(null);
      setExhibitionData({ item: null, project: null, loading: false, error: '' });
      setLibraryNotice('');
      setLibraryError('');
    } catch (error) {
      console.error('进入编辑失败：', error);
      setExhibitionData(prev => ({ ...prev, error: error?.message || '进入编辑失败，请重试。' }));
    } finally {
      setLibraryBusy(false);
    }
  };

  const handleRemoveItem = (item) => {
    if (!item) return;
    askConfirm({
      title: '移除收藏',
      message: `确定从收藏库移除「${item.title || '未命名卡牌'}」吗？\n\n此操作只删除收藏库中的记录与浏览器内副本，不会删除你本地的原始立绘文件。`,
      confirmLabel: '移除收藏',
      danger: true,
      onConfirm: async () => {
        await deleteCollectionItem(item.id);
        const items = await refreshLibrary({ silent: true });
        if (view === 'exhibition' && exhibitionId === item.id) {
          setView('library');
          setExhibitionId(null);
        }
        setLibraryError('');
        setLibraryNotice(`已移除收藏「${item.title || '未命名卡牌'}」，本地原始文件未被删除（收藏库共 ${items.length} 张）。`);
      },
    });
  };

  const handleClearLibrary = () => {
    if (!libraryItems.length) return;
    askConfirm({
      title: '清空收藏库',
      message: `确定清空收藏库中的全部 ${libraryItems.length} 张卡牌吗？\n\n此操作只清空浏览器内的收藏记录与副本，不会删除你本地的原始立绘文件；清空后无法撤销（如已备份可通过备份恢复）。`,
      confirmLabel: '清空收藏库',
      danger: true,
      onConfirm: async () => {
        await clearCollection();
        await refreshLibrary({ silent: true });
        setView('library');
        setExhibitionId(null);
        setLibraryError('');
        setLibraryNotice('已清空收藏库，本地原始文件未被删除。');
      },
    });
  };

  const handleBackupExport = async () => {
    if (libraryBusy) return;
    setLibraryBusy(true);
    setLibraryError('');
    setLibraryNotice('');
    try {
      const data = await getAllLibraryData();
      if (!data.items.length) throw new Error('收藏库为空，没有可备份的卡牌。');
      const blob = await buildBackupBlob(data);
      const name = buildBackupFileName();
      triggerBlobDownload(blob, name);
      setLibraryNotice(`已导出收藏库备份：${name}（${data.items.length} 张卡牌，${(blob.size / 1024 / 1024).toFixed(2)} MB）。请妥善保存该备份文件。`);
    } catch (error) {
      console.error('备份收藏库失败：', error);
      setLibraryError(error?.message || '备份收藏库失败，请重试。');
    } finally {
      setLibraryBusy(false);
    }
  };

  const handleRestoreFile = async (file) => {
    if (libraryBusy || !file) return;
    setLibraryBusy(true);
    setLibraryError('');
    setLibraryNotice('');
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseBackupFile(buffer);
      setLibraryBusy(false);
      const existingCount = libraryItems.length;
      const exportedDate = parsed.summary.exportedAt ? new Date(parsed.summary.exportedAt) : null;
      const exportedAtText = exportedDate && !Number.isNaN(exportedDate.getTime())
        ? exportedDate.toLocaleString('zh-CN', { hour12: false })
        : '';
      askConfirm({
        title: '恢复收藏库备份',
        message: existingCount > 0
          ? `备份包校验通过，包含 ${parsed.summary.itemCount} 张卡牌${exportedAtText ? `（备份时间 ${exportedAtText}）` : ''}。\n\n恢复后将覆盖当前收藏库（现有 ${existingCount} 张）。此操作不会影响你本地的原始立绘文件，确定继续吗？`
          : `备份包校验通过，包含 ${parsed.summary.itemCount} 张卡牌${exportedAtText ? `（备份时间 ${exportedAtText}）` : ''}。\n\n恢复后将写入备份内容。确定继续吗？`,
        confirmLabel: existingCount > 0 ? '覆盖并恢复' : '恢复备份',
        danger: existingCount > 0,
        onConfirm: async () => {
          await replaceLibrary({ items: parsed.items, assets: parsed.assets });
          const items = await refreshLibrary({ silent: true });
          setView('library');
          setExhibitionId(null);
          setLibraryError('');
          setLibraryNotice(`已从备份恢复 ${items.length} 张卡牌${exportedAtText ? `（备份时间 ${exportedAtText}）` : ''}。`);
        },
      });
    } catch (error) {
      console.error('恢复备份失败：', error);
      setLibraryBusy(false);
      setLibraryError(error?.message || '恢复备份失败，请检查备份文件是否完整。');
    } finally {
      setLibraryBusy(false);
    }
  };

  const exportStyle = {
    '--mx': '50%',
    '--my': '50%',
    '--pointer-x': '50%',
    '--pointer-y': '50%',
    '--pointer-from-left': 0.5,
    '--pointer-from-top': 0.5,
    '--pointer-from-center': 0,
    '--background-x': '50%',
    '--background-y': '50%',
    '--card-opacity': 1
  };

  // 全息视差：全局鼠标位置写入 CSS 变量
  useEffect(() => {
    const handleGlobalMouseMove = (e) => {
      const x = (e.clientX / window.innerWidth) * 100;
      const y = (e.clientY / window.innerHeight) * 100;
      document.documentElement.style.setProperty('--mx', x + '%');
      document.documentElement.style.setProperty('--my', y + '%');
    };

    document.addEventListener('mousemove', handleGlobalMouseMove);
    return () => document.removeEventListener('mousemove', handleGlobalMouseMove);
  }, []);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      height: '100vh',
      overflow: 'hidden',
      background: 'transparent',
    }}>
      {/* 导出隐藏容器（平面版，逻辑 600×900，始终挂载） */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        <div
          ref={cardRef}
          style={{ width: `${CARD_TEMPLATE.width}px`, height: `${CARD_TEMPLATE.height}px`, ...exportStyle }}
        >
          <CardFace data={cardData} transformStyle={exportStyle} isBack={isFlipped} isExport={true} />
        </div>
      </div>

      {/* 顶部导航 */}
      <header style={{
        flex: '0 0 56px',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        padding: '0 20px',
        background: '#141414',
        borderBottom: '1px solid #2c2c2c',
        zIndex: 50,
        boxSizing: 'border-box',
      }}>
        <div style={{ fontWeight: 'bold', letterSpacing: '0.5px', fontSize: '1rem', whiteSpace: 'nowrap' }}>
          🃏 卡牌工坊 <span style={{ color: '#888', fontWeight: 'normal', fontSize: '0.78rem' }}>2.0</span>
        </div>
        <nav style={{ display: 'flex', gap: '8px', alignItems: 'center' }} aria-label="主导航">
          <button
            type="button"
            onClick={() => handleNav('editor')}
            aria-current={view === 'editor' ? 'page' : undefined}
            style={navButtonStyle(view === 'editor')}
          >
            制作卡牌
          </button>
          <button
            type="button"
            onClick={() => handleNav('library')}
            aria-current={view !== 'editor' ? 'page' : undefined}
            style={navButtonStyle(view !== 'editor')}
          >
            收藏库
            <span style={{
              display: 'inline-block', marginLeft: '6px', padding: '1px 6px', borderRadius: '999px',
              background: view !== 'editor' ? 'rgba(255,255,255,0.16)' : '#2c2c2c', color: '#ddd', fontSize: '0.72rem',
            }}>
              {libraryItems.length}
            </span>
          </button>
          <button
            type="button"
            onClick={handleNewCard}
            style={{
              padding: '8px 12px', borderRadius: '8px', border: '1px solid #3a3a3a',
              background: 'transparent', color: '#bbb', cursor: 'pointer', fontSize: '0.86rem',
            }}
          >
            ＋ 新建卡牌
          </button>
        </nav>
        {view === 'editor' && editContext && (
          <span style={{ marginLeft: 'auto', fontSize: '0.78rem', color: '#9fc5ff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            正在编辑收藏卡「{editContext.title}」
          </span>
        )}
      </header>

      {view === 'editor' && (
        <div style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'row',
          width: '100%',
          overflow: 'hidden',
          background: 'transparent',
        }}>
          {/* 主预览区 */}
          <div style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
            overflow: 'hidden',
            position: 'relative',
            boxSizing: 'border-box',
          }}>
            {/* 收起 / 展开设置栏 */}
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              style={{
                position: 'absolute',
                right: '20px',
                top: '20px',
                zIndex: 100,
                background: '#333',
                color: 'white',
                border: '1px solid #555',
                borderRadius: '50%',
                width: '64px',
                height: '64px',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 10px rgba(0,0,0,0.5)',
                fontSize: '20px'
              }}
              title={isSidebarOpen ? '收起设置栏' : '展开设置栏'}
              aria-label={isSidebarOpen ? '收起设置栏' : '展开设置栏'}
              aria-expanded={isSidebarOpen}
            >
              ⚙️
            </button>

            {/* 3D 卡牌预览 */}
            <div style={{ transform: `translateY(${cardY}px)`, transition: 'transform 0.2s' }}>
              <Card3D
                data={cardData}
                isFlipped={isFlipped}
                globalScale={zoom}
                isAnimating={isAnimating}
                onFramingChange={updateFraming}
              />
            </div>

            {/* 页脚 */}
            <footer style={{
              position: 'absolute',
              bottom: '10px',
              width: '100%',
              textAlign: 'center',
              color: 'rgba(255, 255, 255, 0.3)',
              fontSize: '0.75rem',
              pointerEvents: 'none',
              userSelect: 'none',
              letterSpacing: '1px',
            }}>
              <span>卡牌工坊 2.0 · 基于 Holo Card Editor · GPL-3.0 许可</span>
            </footer>
          </div>

          {/* 右侧设置栏 */}
          <div style={{
            width: isSidebarOpen ? '450px' : '0px',
            minWidth: isSidebarOpen ? '320px' : '0px',
            height: '100%',
            background: '#1a1a1a',
            borderLeft: isSidebarOpen ? '1px solid #333' : 'none',
            overflowY: 'auto',
            overflowX: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 10,
            boxShadow: isSidebarOpen ? '-5px 0 15px rgba(0,0,0,0.3)' : 'none',
            transition: 'width 0.3s ease, min-width 0.3s ease',
            opacity: isSidebarOpen ? 1 : 0
          }}>
            <div style={{ minWidth: '350px' }}>
              <ControlPanel
                data={cardData}
                setData={updateCardData}
                isDirty={isDirty}
                onMarkClean={() => setIsDirty(false)}
                onFramingChange={updateFraming}
                isFlipped={isFlipped}
                setIsFlipped={setIsFlipped}
                zoom={zoom}
                setZoom={setZoom}
                cardY={cardY}
                setCardY={setCardY}
                isAnimating={isAnimating}
                setIsAnimating={setIsAnimating}
                exportCard={exportCard}
                exportGif={exportGif}
                collectionEdit={editContext ? { title: editContext.title } : null}
                collectionExists={Boolean(existingCollectionItem)}
                onAddToCollection={handleAddToCollection}
                onUpdateOriginal={handleUpdateOriginal}
                onSaveAsNew={handleSaveAsNew}
                onCancelEdit={() => applyCancelEdit({ navigate: true, notice: '已取消编辑，原收藏未改变。' })}
              />
            </div>
          </div>
        </div>
      )}

      {view === 'library' && (
        <LibraryView
          items={libraryItems}
          loading={libraryLoading}
          error={libraryError}
          notice={libraryNotice}
          storageInfo={storageInfo}
          busy={libraryBusy}
          onOpen={handleOpenExhibition}
          onRemove={handleRemoveItem}
          onGoEditor={() => handleNav('editor')}
          onBackup={handleBackupExport}
          onRestoreFile={handleRestoreFile}
          onClear={handleClearLibrary}
          onRetry={() => refreshLibrary()}
        />
      )}

      {view === 'exhibition' && (
        <ExhibitionView
          item={exhibitionData.item}
          project={exhibitionData.project}
          loading={exhibitionData.loading}
          error={exhibitionData.error}
          index={exhibitionIndex}
          total={libraryItems.length}
          canPrev={canPrev}
          canNext={canNext}
          notice={libraryNotice}
          busy={libraryBusy}
          onPrev={() => goRelative(-1)}
          onNext={() => goRelative(1)}
          onBack={() => { setView('library'); setExhibitionId(null); setLibraryNotice(''); refreshLibrary(); }}
          onEdit={handleEditExhibition}
          onRemove={() => {
            const item = exhibitionData.item || libraryItems.find(it => it.id === exhibitionId);
            handleRemoveItem(item);
          }}
          onRetry={() => setExhibitionReload(v => v + 1)}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        cancelLabel={confirmState?.cancelLabel}
        danger={Boolean(confirmState?.danger)}
        busy={confirmBusy}
        onConfirm={executeConfirm}
        onCancel={closeConfirm}
      />
    </div>
  );
}

export default App;
