/**
 * ControlPanel 组件
 *
 * 卡牌属性编辑面板，包含：
 * - 视图设置（缩放、垂直位置、体感）
 * - 卡牌信息（名称、属性、定位、描述）
 * - 卡牌设计（版式、稀有度、纹理、字体）
 * - 立绘与背景（上传、位置、滤镜、图层）
 * - 装饰与贴纸（添加、编辑、排序、移除）
 * - 保存 / 加载 / 导出
 */
import React from 'react';
import {
    CATEGORY_LABELS,
    FONT_OPTIONS,
    IMAGE_LAYER_LABELS,
    LAYOUT_LABELS,
    LEVEL_LABELS,
    PATTERN_LABELS,
    RARITY_LABELS,
    ROLE_LABELS,
    STICKER_LAYER_LABELS,
    TYPE_LABELS,
} from '../../i18n/zh';
import {
    ART_ACCEPT,
    DEFAULT_FRAMING,
    GIF_EXPORT_CONFIG,
    MAX_ART_FILE_BYTES,
    MAX_ART_FILE_MB,
    getImageMeta,
    migrateCardData,
    normalizeFraming,
    sanitizeFileName,
} from '../../config/template';

export default function ControlPanel({
    data,
    setData,
    isDirty = false,
    onMarkClean,
    zoom,
    setZoom,
    cardY,
    setCardY,
    exportCard,
    exportGif,
    collectionEdit = null,
    collectionExists = false,
    onAddToCollection,
    onUpdateOriginal,
    onSaveAsNew,
    onCancelEdit,
}) {

    const [activeStickerId, setActiveStickerId] = React.useState(null);
    const [imageError, setImageError] = React.useState('');
    const [imageLoading, setImageLoading] = React.useState(false);
    const [pngExporting, setPngExporting] = React.useState(false);
    const [gifExporting, setGifExporting] = React.useState(false);
    const [exportProgress, setExportProgress] = React.useState(null);
    const [exportMessage, setExportMessage] = React.useState('');
    const [exportError, setExportError] = React.useState('');
    const [collectionBusy, setCollectionBusy] = React.useState(false);
    const [collectionMessage, setCollectionMessage] = React.useState('');
    const [collectionError, setCollectionError] = React.useState('');

    const framing = normalizeFraming(data.framing, data.imagePos);
    const imageMeta = getImageMeta(data);

    const updateFraming = (patch) => {
        setData(prev => ({
            ...prev,
            framing: normalizeFraming({ ...normalizeFraming(prev.framing, prev.imagePos), ...patch }),
        }));
    };

    // ==============================
    // 贴纸管理
    // ==============================
    const handleStickerUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const newSticker = {
                    id: Date.now(),
                    src: reader.result,
                    x: 0,
                    y: 0,
                    scale: 1,
                    rotate: 0,
                    opacity: 1,
                    layer: 'over_effect', // 'under_effect' | 'over_effect' | 'back'
                };
                setData(prev => ({
                    ...prev,
                    stickers: [...(prev.stickers || []), newSticker]
                }));
                setActiveStickerId(newSticker.id);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleStickerRemove = (id) => {
        setData(prev => ({
            ...prev,
            stickers: (prev.stickers || []).filter(s => s.id !== id)
        }));
        if (activeStickerId === id) setActiveStickerId(null);
    };

    const handleStickerUpdate = (id, field, value) => {
        setData(prev => ({
            ...prev,
            stickers: (prev.stickers || []).map(s =>
                s.id === id ? { ...s, [field]: value } : s
            )
        }));
    };

    const handleStickerMove = (index, direction) => {
        setData(prev => {
            const stickers = [...(prev.stickers || [])];
            if (direction === 'up' && index < stickers.length - 1) {
                [stickers[index], stickers[index + 1]] = [stickers[index + 1], stickers[index]];
            } else if (direction === 'down' && index > 0) {
                [stickers[index], stickers[index - 1]] = [stickers[index - 1], stickers[index]];
            }
            return { ...prev, stickers };
        });
    };

    // ==============================
    // 立绘与背景
    // ==============================
    const readFileAsDataURL = (file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error('读取文件失败'));
        reader.readAsDataURL(file);
    });

    const decodeImageFile = (file) => new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const info = { width: img.naturalWidth, height: img.naturalHeight };
            URL.revokeObjectURL(url);
            if (!info.width || !info.height) {
                reject(new Error('图片尺寸无效'));
            } else {
                resolve(info);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('图片解码失败'));
        };
        img.src = url;
    });

    const handleImageUpload = async (e) => {
        const input = e.target;
        const file = input.files && input.files[0];
        if (!file) return;
        setImageError('');
        const lowerName = (file.name || '').toLowerCase();
        const extIsGif = lowerName.endsWith('.gif');
        const extIsPng = lowerName.endsWith('.png');
        const typeIsGif = file.type === 'image/gif';
        const typeIsPng = file.type === 'image/png';
        const typeIsEmpty = !file.type;
        if (!(typeIsGif || typeIsPng || (typeIsEmpty && (extIsGif || extIsPng)))) {
            setImageError('仅支持 PNG 或 GIF 格式的立绘文件，请重新选择。');
            input.value = '';
            return;
        }
        if (file.size > MAX_ART_FILE_BYTES) {
            setImageError(`立绘文件过大（${(file.size / 1024 / 1024).toFixed(1)} MB），单文件上限 ${MAX_ART_FILE_MB} MB，请压缩后重试。`);
            input.value = '';
            return;
        }
        setImageLoading(true);
        try {
            const info = await decodeImageFile(file);
            const dataUrl = await readFileAsDataURL(file);
            const isGif = typeIsGif || extIsGif;
            setData(prev => ({
                ...prev,
                image: dataUrl,
                imageMeta: {
                    fileName: file.name,
                    fileType: isGif ? 'image/gif' : 'image/png',
                    width: info.width,
                    height: info.height,
                    isGif,
                    size: file.size,
                },
                framing: { ...DEFAULT_FRAMING },
            }));
            setActiveStickerId(null);
        } catch (error) {
            console.error('读取立绘失败：', error);
            setImageError('立绘图片无法解码，请确认文件完整且为有效的 PNG / GIF。');
        } finally {
            setImageLoading(false);
            input.value = '';
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setData(prev => ({ ...prev, [name]: value }));
    };

    const handleBGUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setData(prev => ({ ...prev, bgImage: reader.result }));
            };
            reader.readAsDataURL(file);
        }
    };

    const handleBGPosChange = (name, value) => {
        setData(prev => ({
            ...prev,
            bgPos: {
                ...prev.bgPos,
                [name]: parseFloat(value)
            }
        }));
    };

    const removeImage = () => {
        setImageError('');
        setData(prev => ({
            ...prev,
            image: null,
            imageMeta: null,
            framing: { ...DEFAULT_FRAMING },
        }));
    };

    const removeBG = () => {
        setData(prev => ({ ...prev, bgImage: null }));
    };

    // ==============================
    // 工程保存 / 加载
    // ==============================
    const fileInputRef = React.useRef(null);

    const handleSaveFile = () => {
        const jsonString = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonString], { type: "application/json" });
        const href = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = href;
        link.download = `${sanitizeFileName(data.name, "卡牌工程")}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(href), 4000);
        onMarkClean?.();
        setExportError('');
        setExportMessage('已保存工程 JSON。');
    };

    const handleImportFile = (event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const importedData = JSON.parse(e.target.result);
                    if (importedData && typeof importedData === 'object') {
                        setData(prev => migrateCardData(importedData, prev));
                        setActiveStickerId(null);
                        onMarkClean?.();
                        setExportError('');
                        setExportMessage('已载入工程 JSON。');
                    }
                } catch (error) {
                    console.error("解析 JSON 失败：", error);
                    alert("JSON 文件格式无效，无法载入。");
                }
            };
            reader.readAsText(file);
        }
        event.target.value = null; // 允许重复选择同一文件
    };

    // ==============================
    // PNG / GIF 导出
    // ==============================
    const exportBusy = pngExporting || gifExporting;

    const handleExportPng = async () => {
        if (exportBusy || !exportCard) return;
        setPngExporting(true);
        setExportError('');
        setExportMessage('');
        try {
            const result = await exportCard();
            setExportMessage(`已导出 PNG：${result.fileName}（${result.width}×${result.height}）`);
        } catch (error) {
            console.error('导出 PNG 失败：', error);
            setExportError(error?.message || '导出 PNG 失败，请稍后重试。');
        } finally {
            setPngExporting(false);
        }
    };

    const handleExportGif = async () => {
        if (exportBusy || !exportGif) return;
        setGifExporting(true);
        setExportError('');
        setExportMessage('');
        setExportProgress({ percent: 0, message: '正在准备导出 GIF…' });
        try {
            const result = await exportGif((progress) => {
                setExportProgress({ percent: progress?.percent || 0, message: progress?.message || '正在导出 GIF…' });
            });
            const messages = [`已导出 GIF：${result.fileName}（${result.width}×${result.height}，${result.exportedFrames} 帧，${(result.bytes / 1024 / 1024).toFixed(2)} MB）`];
            if (!result.isAnimatedGif) messages.push('当前立绘不是 GIF，已按单帧导出。');
            if (result.sampled) messages.push(`源 GIF 共 ${result.sourceFrames} 帧，已均匀采样为 ${result.exportedFrames} 帧（保留完整循环时长）。`);
            setExportMessage(messages.join(' '));
        } catch (error) {
            console.error('导出 GIF 失败：', error);
            setExportError(error?.message || '导出 GIF 失败，请稍后重试。');
        } finally {
            setGifExporting(false);
            setExportProgress(null);
        }
    };

    // ==============================
    // 收藏库操作
    // ==============================
    const handleCollectionAdd = async () => {
        if (collectionBusy || exportBusy || !onAddToCollection) return;
        setCollectionBusy(true);
        setCollectionError('');
        setCollectionMessage('');
        try {
            const result = await onAddToCollection();
            if (result?.updated) {
                setCollectionMessage(`已更新收藏「${result.title}」，可在「收藏库」查看。`);
            } else {
                setCollectionMessage(`已加入收藏「${result?.title || data.name || '未命名卡牌'}」，可在「收藏库」查看。`);
            }
        } catch (error) {
            console.error('加入收藏失败：', error);
            setCollectionError(error?.message || '加入收藏失败，请稍后重试。');
        } finally {
            setCollectionBusy(false);
        }
    };

    const handleCollectionUpdate = async () => {
        if (collectionBusy || exportBusy || !onUpdateOriginal) return;
        setCollectionBusy(true);
        setCollectionError('');
        setCollectionMessage('');
        try {
            await onUpdateOriginal();
        } catch (error) {
            console.error('更新原卡失败：', error);
            setCollectionError(error?.message || '更新原卡失败，请稍后重试。');
        } finally {
            setCollectionBusy(false);
        }
    };

    const handleCollectionSaveNew = async () => {
        if (collectionBusy || exportBusy || !onSaveAsNew) return;
        setCollectionBusy(true);
        setCollectionError('');
        setCollectionMessage('');
        try {
            await onSaveAsNew();
        } catch (error) {
            console.error('另存为新卡失败：', error);
            setCollectionError(error?.message || '另存为新卡失败，请稍后重试。');
        } finally {
            setCollectionBusy(false);
        }
    };

    // 样式
    const sectionStyle = { marginBottom: '10px', border: '1px solid #444', borderRadius: '6px', overflow: 'hidden', background: '#222' };
    const summaryStyle = { padding: '10px', background: '#333', cursor: 'pointer', fontWeight: 'bold', userSelect: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
    const contentStyle = { padding: '10px', display: 'flex', flexDirection: 'column', gap: '10px' };
    const btnStyle = { padding: '8px', borderRadius: '4px', border: 'none', cursor: 'pointer', fontWeight: '500', color: 'white', width: '100%' };

    return (
        <div style={{ padding: '16px', color: 'white', display: 'flex', flexDirection: 'column', gap: '12px', boxSizing: 'border-box', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', borderBottom: '1px solid #444', paddingBottom: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '1.2rem' }}>卡牌工坊 · 编辑器</h2>
                <span
                    role="status"
                    aria-live="polite"
                    style={{ fontSize: '0.75em', color: isDirty ? '#ffcc66' : '#9ad0a0', whiteSpace: 'nowrap' }}
                >
                    {isDirty ? '● 有未保存更改' : '未修改'}
                </span>
            </div>

            {/* 操作按钮 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button onClick={handleSaveFile} style={{ ...btnStyle, background: '#28a745' }}>💾 保存工程 JSON</button>
                <div style={{ position: 'relative' }}>
                    <button onClick={() => fileInputRef.current?.click()} style={{ ...btnStyle, background: '#17a2b8' }}>📂 加载工程 JSON</button>
                    <input type="file" ref={fileInputRef} style={{ display: 'none' }} onChange={handleImportFile} accept=".json" />
                </div>
                <button
                    onClick={handleExportPng}
                    disabled={exportBusy}
                    style={{ ...btnStyle, background: 'linear-gradient(135deg, #6e8efb, #a777e3)', padding: '10px 8px', fontWeight: 'bold', opacity: exportBusy ? 0.65 : 1 }}
                >
                    {pngExporting ? '正在导出 PNG…' : '📥 导出 PNG'}
                </button>
                <button
                    onClick={handleExportGif}
                    disabled={exportBusy}
                    style={{ ...btnStyle, background: 'linear-gradient(135deg, #f7971e, #ffd200)', color: '#222', padding: '10px 8px', fontWeight: 'bold', opacity: exportBusy ? 0.65 : 1 }}
                >
                    {gifExporting ? '正在导出 GIF…' : '🎞️ 导出 GIF'}
                </button>
                {(pngExporting || gifExporting) && (
                    <div style={{ gridColumn: 'span 2', background: '#2a2a2a', border: '1px solid #444', borderRadius: '4px', padding: '8px' }} role="status" aria-live="polite">
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8em', marginBottom: '4px', gap: '8px' }}>
                            <span>{pngExporting ? '正在导出 PNG…' : (exportProgress?.message || '正在导出 GIF…')}</span>
                            {gifExporting && <span>{Math.round(exportProgress?.percent || 0)}%</span>}
                        </div>
                        {gifExporting && (
                            <div style={{ height: '6px', background: '#1a1a1a', borderRadius: '3px', overflow: 'hidden' }}>
                                <div style={{ width: `${Math.min(100, Math.max(0, exportProgress?.percent || 0))}%`, height: '100%', background: 'linear-gradient(90deg, #f7971e, #ffd200)', transition: 'width 0.2s ease' }} />
                            </div>
                        )}
                    </div>
                )}
                <p style={{ gridColumn: 'span 2', margin: 0, fontSize: '0.76em', color: '#999', lineHeight: 1.5 }}>
                    PNG：{1200}×{1800}；GIF：{GIF_EXPORT_CONFIG.width}×{GIF_EXPORT_CONFIG.height}，最多 {GIF_EXPORT_CONFIG.maxFrames} 帧（超出时均匀采样并保留完整循环时长）。
                </p>
                {exportMessage && (
                    <div role="status" style={{ gridColumn: 'span 2', fontSize: '0.8em', color: '#9ad0a0', lineHeight: 1.5 }}>
                        {exportMessage}
                    </div>
                )}
                {exportError && (
                    <div role="alert" style={{ gridColumn: 'span 2', fontSize: '0.8em', color: '#ff8a8a', lineHeight: 1.5 }}>
                        {exportError}
                    </div>
                )}
            </div>

            {/* 收藏库操作 */}
            <div style={{ background: '#1d2733', border: '1px solid #2f4258', borderRadius: '6px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {collectionEdit ? (
                    <>
                        <div style={{ fontSize: '0.82em', color: '#9fc5ff', lineHeight: 1.5 }}>
                            正在编辑收藏卡「{collectionEdit.title}」。保存时请选择更新原卡或另存为新卡；取消编辑不会改变原收藏。
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                            <button
                                type="button"
                                onClick={handleCollectionUpdate}
                                disabled={collectionBusy || exportBusy}
                                style={{ ...btnStyle, background: '#2f6fed', opacity: (collectionBusy || exportBusy) ? 0.6 : 1 }}
                            >
                                {collectionBusy ? '保存中…' : '💾 更新原卡'}
                            </button>
                            <button
                                type="button"
                                onClick={handleCollectionSaveNew}
                                disabled={collectionBusy || exportBusy}
                                style={{ ...btnStyle, background: '#7d56d9', opacity: (collectionBusy || exportBusy) ? 0.6 : 1 }}
                            >
                                📄 另存为新卡
                            </button>
                            <button
                                type="button"
                                onClick={() => onCancelEdit?.()}
                                disabled={collectionBusy}
                                style={{ ...btnStyle, gridColumn: 'span 2', background: '#444' }}
                            >
                                取消编辑（原收藏保持不变）
                            </button>
                        </div>
                    </>
                ) : (
                    <button
                        type="button"
                        onClick={handleCollectionAdd}
                        disabled={collectionBusy || exportBusy}
                        style={{ ...btnStyle, background: collectionExists ? '#2e7d32' : '#a67c00', opacity: (collectionBusy || exportBusy) ? 0.6 : 1 }}
                    >
                        {collectionBusy ? '正在保存到收藏库…' : collectionExists ? '⭐ 更新收藏' : '⭐ 加入收藏'}
                    </button>
                )}
                {collectionMessage && (
                    <div role="status" style={{ fontSize: '0.8em', color: '#9ad0a0', lineHeight: 1.5 }}>{collectionMessage}</div>
                )}
                {collectionError && (
                    <div role="alert" style={{ fontSize: '0.8em', color: '#ff8a8a', lineHeight: 1.5 }}>{collectionError}</div>
                )}
                {!collectionEdit && (
                    <p style={{ margin: 0, fontSize: '0.74em', color: '#8fa3b8', lineHeight: 1.5 }}>
                        收藏库保存在本机浏览器（IndexedDB），可在顶部「收藏库」中展览、回编与整库备份。
                    </p>
                )}
            </div>

            {/* 视图设置 */}
            <details open style={sectionStyle}>
                <summary style={summaryStyle}>👁️ 视图设置</summary>
                <div style={contentStyle}>
                    <div className="control-group">
                        <label style={{ display: 'flex', justifyContent: 'space-between' }}>缩放 <span style={{ opacity: 0.7 }}>{zoom}x</span></label>
                        <input type="range" min="0.5" max="2" step="0.05" value={zoom} onChange={(e) => setZoom(parseFloat(e.target.value))} style={{ width: '100%' }} />
                    </div>
                    <div className="control-group">
                        <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                            垂直位置
                            <span style={{ opacity: 0.7, cursor: 'pointer' }} onClick={() => setCardY && setCardY(0)}>↺ {Math.round(cardY || 0)}px</span>
                        </label>
                        <input type="range" min="-400" max="400" step="10" value={cardY || 0} onChange={(e) => setCardY && setCardY(parseInt(e.target.value))} style={{ width: '100%' }} />
                    </div>
                    {/* iOS 体感权限 */}
                    {typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function' && (
                        <button onClick={() => {
                            DeviceOrientationEvent.requestPermission().then(r => r === 'granted' ? alert('已授权体感操作。') : alert('体感权限被拒绝，可继续使用鼠标或触摸预览。')).catch(console.error);
                        }}
                            style={{ ...btnStyle, background: '#007aff' }}>📱 启用体感（iOS）</button>
                    )}
                </div>
            </details>

            {/* 卡牌信息 */}
            <details open style={sectionStyle}>
                <summary style={summaryStyle}>📝 卡牌信息</summary>
                <div style={contentStyle}>
                    <div className="control-group">
                        <label>卡牌名称</label>
                        <input type="text" name="name" value={data.name} onChange={handleChange} maxLength={24} style={{ width: '100%' }} />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div className="control-group">
                            <label>生命 / 战力</label>
                            <input type="number" name="power" value={data.power} onChange={handleChange} style={{ width: '100%' }} />
                        </div>
                        <div className="control-group">
                            <label>星级</label>
                            <input type="number" name="stars" value={data.stars} onChange={handleChange} min="0" max="10" style={{ width: '100%' }} />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div className="control-group">
                            <label>等级</label>
                            <select name="level" value={data.level} onChange={handleChange} style={{ width: '100%' }}>
                                {Object.keys(LEVEL_LABELS).map(value => (
                                    <option key={value} value={value}>{LEVEL_LABELS[value]}</option>
                                ))}
                            </select>
                        </div>
                        <div className="control-group">
                            <label>定位</label>
                            <select name="role" value={data.role || 'Attack'} onChange={handleChange} style={{ width: '100%' }}>
                                {Object.keys(ROLE_LABELS).map(value => (
                                    <option key={value} value={value}>{ROLE_LABELS[value]}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div className="control-group">
                            <label>属性</label>
                            <select name="type" value={data.type} onChange={handleChange} style={{ width: '100%' }}>
                                {Object.keys(TYPE_LABELS).map(value => (
                                    <option key={value} value={value}>{TYPE_LABELS[value]}</option>
                                ))}
                            </select>
                        </div>
                        <div className="control-group">
                            <label>种族</label>
                            <select name="category" value={data.category} onChange={handleChange} style={{ width: '100%' }}>
                                {Object.keys(CATEGORY_LABELS).map(value => (
                                    <option key={value} value={value}>{CATEGORY_LABELS[value]}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="control-group">
                        <label>描述</label>
                        <textarea name="description" rows="3" value={data.description} onChange={handleChange} style={{ resize: 'vertical', width: '100%' }} />
                    </div>
                </div>
            </details>

            {/* 卡牌设计 */}
            <details style={sectionStyle}>
                <summary style={summaryStyle}>🎨 卡牌设计</summary>
                <div style={contentStyle}>
                    <div className="control-group">
                        <label>版式</label>
                        <select name="layout" value={data.layout || 'Standard'} onChange={handleChange} style={{ width: '100%' }}>
                            {Object.keys(LAYOUT_LABELS).map(value => (
                                <option key={value} value={value}>{LAYOUT_LABELS[value]}</option>
                            ))}
                        </select>
                    </div>

                    <div className="control-group">
                        <label>稀有度样式</label>
                        <select name="rarity" value={data.rarity} onChange={handleChange} style={{ width: '100%' }}>
                            {Object.keys(RARITY_LABELS).map(value => (
                                <option key={value} value={value}>{RARITY_LABELS[value]}</option>
                            ))}
                        </select>
                    </div>
                    {/* 稀有度亮度 */}
                    {data.rarity !== 'Standard' && (
                        <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px' }}>
                            <label style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '0.9em' }}>亮度</label>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <input type="range" min="20" max="300" step="5" name="rarityBrightness" value={data.rarityBrightness || 100} onChange={handleChange} style={{ flex: 1 }} aria-label="稀有度亮度滑块" />
                                <input type="number" min="20" max="300" style={{ width: '60px' }} name="rarityBrightness" value={data.rarityBrightness || 100} onChange={handleChange} aria-label="稀有度亮度数值" />
                                <button onClick={() => setData(prev => ({ ...prev, rarityBrightness: 100 }))} aria-label="重置亮度" title="重置亮度">⟳</button>
                            </div>
                        </div>
                    )}

                    <div className="control-group">
                        <label>卡面纹理</label>
                        <select name="cardPattern" value={data.cardPattern || 'none'} onChange={handleChange} style={{ width: '100%' }}>
                            <option value="none">{PATTERN_LABELS.none}</option>
                            <optgroup label="🌌 宇宙">
                                <option value="cosmos">{PATTERN_LABELS.cosmos}</option>
                                <option value="galaxy">{PATTERN_LABELS.galaxy}</option>
                            </optgroup>
                            <optgroup label="✨ 几何">
                                <option value="ancient">{PATTERN_LABELS.ancient}</option>
                                <option value="angular">{PATTERN_LABELS.angular}</option>
                                <option value="geometric">{PATTERN_LABELS.geometric}</option>
                                <option value="crossover">{PATTERN_LABELS.crossover}</option>
                            </optgroup>
                            <optgroup label="🎨 艺术">
                                <option value="illusion">{PATTERN_LABELS.illusion}</option>
                                <option value="illusion2">{PATTERN_LABELS.illusion2}</option>
                                <option value="stylish">{PATTERN_LABELS.stylish}</option>
                                <option value="stylish2">{PATTERN_LABELS.stylish2}</option>
                                <option value="wave">{PATTERN_LABELS.wave}</option>
                            </optgroup>
                            <optgroup label="💎 材质">
                                <option value="metal">{PATTERN_LABELS.metal}</option>
                                <option value="grain">{PATTERN_LABELS.grain}</option>
                                <option value="glitter">{PATTERN_LABELS.glitter}</option>
                            </optgroup>
                            <optgroup label="🎴 背景">
                                <option value="trainerbg">{PATTERN_LABELS.trainerbg}</option>
                                <option value="vmaxbg">{PATTERN_LABELS.vmaxbg}</option>
                                <option value="rainbow">{PATTERN_LABELS.rainbow}</option>
                            </optgroup>
                        </select>
                    </div>
                    {/* 纹理调整 */}
                    {data.cardPattern && data.cardPattern !== 'none' && (
                        <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px' }}>
                            <label style={{ fontSize: '0.9em', marginBottom: '4px' }}>纹理调整</label>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '4px' }}>
                                <span style={{ width: '40px', fontSize: '0.8em' }}>大小：</span>
                                <input type="range" min="50" max="200" step="10" name="patternScale" value={data.patternScale || 100} onChange={handleChange} style={{ flex: 1 }} aria-label="纹理大小滑块" />
                                <input type="number" min="50" max="200" style={{ width: '60px' }} name="patternScale" value={data.patternScale || 100} onChange={handleChange} aria-label="纹理大小数值" />
                                <button onClick={() => setData(prev => ({ ...prev, patternScale: 100 }))} aria-label="重置纹理大小" title="重置纹理大小">⟳</button>
                            </div>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <span style={{ width: '40px', fontSize: '0.8em' }}>浓度：</span>
                                <input type="range" min="0" max="100" step="5" name="patternOpacity" value={data.patternOpacity ?? 30} onChange={handleChange} style={{ flex: 1 }} aria-label="纹理浓度滑块" />
                                <input type="number" min="0" max="100" style={{ width: '60px' }} name="patternOpacity" value={data.patternOpacity ?? 30} onChange={handleChange} aria-label="纹理浓度数值" />
                                <button onClick={() => setData(prev => ({ ...prev, patternOpacity: 30 }))} aria-label="重置纹理浓度" title="重置纹理浓度">⟳</button>
                            </div>
                        </div>
                    )}

                    <div className="control-group">
                        <label>卡面字体</label>
                        <select name="fontFamily" value={data.fontFamily || 'Itim'} onChange={handleChange} style={{ width: '100%' }}>
                            {FONT_OPTIONS.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </details>

            {/* 立绘与背景 */}
            <details style={sectionStyle}>
                <summary style={summaryStyle}>🖼️ 立绘与背景</summary>
                <div style={contentStyle}>
                    {/* 主立绘上传 */}
                    <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <label style={{ margin: 0, fontSize: '0.9em' }}>主立绘</label>
                            {data.image && <button onClick={removeImage} style={{ fontSize: '0.8em', color: '#ff6b6b' }}>移除 🗑️</button>}
                        </div>
                        <div style={{ position: 'relative' }}>
                            <button style={{ width: '100%', padding: '6px', fontSize: '0.9em' }} disabled={imageLoading}>{imageLoading ? '正在读取立绘…' : data.image ? '更换立绘' : '上传立绘'}</button>
                            <input type="file" accept={ART_ACCEPT} aria-label="上传主立绘（PNG 或 GIF）" onChange={handleImageUpload} style={{ opacity: 0, position: 'absolute', inset: 0, cursor: 'pointer' }} />
                        </div>
                        <p style={{ margin: '6px 0 0', fontSize: '0.78em', color: '#aaa', lineHeight: 1.5 }}>
                            支持 PNG / GIF，任意宽高比，单文件不超过 {MAX_ART_FILE_MB} MB；GIF 全部帧共用同一构图。
                        </p>
                        {imageMeta && (
                            <p style={{ margin: '4px 0 0', fontSize: '0.78em', color: '#9ad0ff' }}>
                                {imageMeta.isGif ? 'GIF 动图' : 'PNG 图片'}
                                {imageMeta.width && imageMeta.height ? ` · ${imageMeta.width}×${imageMeta.height}` : ''}
                                {imageMeta.fileName ? ` · ${imageMeta.fileName}` : ''}
                            </p>
                        )}
                        {imageError && (
                            <p role="alert" style={{ margin: '6px 0 0', fontSize: '0.8em', color: '#ff8a8a', lineHeight: 1.5 }}>
                                {imageError}
                            </p>
                        )}
                    </div>

                    {/* 立绘构图与图层 */}
                    {data.image && (
                        <div className="control-group" style={{ background: '#2a2a2a', padding: '8px', borderRadius: '4px', border: '1px solid #444' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                <label style={{ margin: 0, fontSize: '0.9em', fontWeight: 'bold' }}>立绘构图（2:3 模板）</label>
                                <button type="button" onClick={() => updateFraming(DEFAULT_FRAMING)} style={{ fontSize: '0.78em', padding: '2px 8px' }}>重置构图</button>
                            </div>
                            <p style={{ margin: '0 0 8px', fontSize: '0.78em', color: '#aaa', lineHeight: 1.5 }}>
                                直接在卡面的立绘上拖动即可定位；下方滑杆可调整缩放与旋转。裁剪由模板画框完成。
                            </p>

                            <div style={{ marginBottom: '8px' }}>
                                <label style={{ fontSize: '0.9em' }}>适配方式</label>
                                <select
                                    name="framingFit"
                                    value={framing.fit}
                                    onChange={(e) => updateFraming({ fit: e.target.value })}
                                    style={{ width: '100%' }}
                                    aria-label="立绘适配方式"
                                >
                                    <option value="cover">填充画框并裁剪（推荐）</option>
                                    <option value="contain">完整显示（不裁剪）</option>
                                </select>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 64px', gap: '6px', alignItems: 'center', marginBottom: '4px' }}>
                                <span style={{ fontSize: '0.8em' }}>缩放</span>
                                <input type="range" min="0.25" max="5" step="0.05" value={framing.zoom} onChange={(e) => updateFraming({ zoom: e.target.value })} aria-label="立绘缩放" />
                                <input type="number" min="0.25" max="5" step="0.05" value={Number(framing.zoom.toFixed(2))} onChange={(e) => updateFraming({ zoom: e.target.value })} style={{ width: '100%', padding: '2px' }} aria-label="立绘缩放数值" />

                                <span style={{ fontSize: '0.8em' }}>旋转</span>
                                <input type="range" min="-180" max="180" step="1" value={framing.rotation} onChange={(e) => updateFraming({ rotation: e.target.value })} aria-label="立绘旋转" />
                                <input type="number" min="-180" max="180" step="1" value={Math.round(framing.rotation)} onChange={(e) => updateFraming({ rotation: e.target.value })} style={{ width: '100%', padding: '2px' }} aria-label="立绘旋转数值" />

                                <span style={{ fontSize: '0.8em' }}>透明</span>
                                <input type="range" min="0" max="1" step="0.05" value={framing.opacity} onChange={(e) => updateFraming({ opacity: e.target.value })} aria-label="立绘透明度" />
                                <input type="number" min="0" max="1" step="0.05" value={Number(framing.opacity.toFixed(2))} onChange={(e) => updateFraming({ opacity: e.target.value })} style={{ width: '100%', padding: '2px' }} aria-label="立绘透明度数值" />

                                <span style={{ fontSize: '0.8em' }}>模糊</span>
                                <input type="range" min="0" max="10" step="0.5" value={framing.blur} onChange={(e) => updateFraming({ blur: e.target.value })} aria-label="立绘模糊" />
                                <input type="number" min="0" max="10" step="0.5" value={framing.blur} onChange={(e) => updateFraming({ blur: e.target.value })} style={{ width: '100%', padding: '2px' }} aria-label="立绘模糊数值" />
                            </div>

                            <div style={{ marginTop: '8px' }}>
                                <label style={{ fontSize: '0.9em' }}>图层顺序</label>
                                <select name="imageLayer" value={data.imageLayer || 'bottom'} onChange={handleChange} style={{ width: '100%' }}>
                                    {Object.keys(IMAGE_LAYER_LABELS).map(value => (
                                        <option key={value} value={value}>{IMAGE_LAYER_LABELS[value]}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}

                    {/* 背景上传 */}
                    <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px', marginTop: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <label style={{ margin: 0, fontSize: '0.9em' }}>背景图</label>
                            {data.bgImage && <button onClick={removeBG} style={{ fontSize: '0.8em', color: '#ff6b6b' }}>移除 🗑️</button>}
                        </div>
                        <div style={{ position: 'relative' }}>
                            <button style={{ width: '100%', padding: '6px', fontSize: '0.9em' }}>{data.bgImage ? '更换背景' : '上传背景'}</button>
                            <input type="file" accept="image/*" aria-label="上传背景图" onChange={handleBGUpload} style={{ opacity: 0, position: 'absolute', inset: 0, cursor: 'pointer' }} />
                        </div>
                    </div>

                    {/* 背景位置控制 */}
                    {data.bgImage && (
                        <div className="control-group" style={{ background: '#2a2a2a', padding: '8px', borderRadius: '4px', border: '1px solid #444' }}>
                            <label style={{ fontSize: '0.9em', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>背景位置与滤镜</label>
                            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 60px auto', gap: '4px', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.8em' }}>X</span>
                                <input type="range" min="-1000" max="1000" value={data.bgPos?.x || 0} onChange={(e) => handleBGPosChange('x', e.target.value)} aria-label="背景横向位置" />
                                <input type="number" value={data.bgPos?.x || 0} onChange={(e) => handleBGPosChange('x', e.target.value)} style={{ width: '100%', padding: '2px' }} aria-label="背景横向位置数值" />
                                <button onClick={() => handleBGPosChange('x', 0)} aria-label="重置背景横向位置" title="重置背景横向位置">⟳</button>

                                <span style={{ fontSize: '0.8em' }}>Y</span>
                                <input type="range" min="-1000" max="1000" value={data.bgPos?.y || 0} onChange={(e) => handleBGPosChange('y', e.target.value)} aria-label="背景纵向位置" />
                                <input type="number" value={data.bgPos?.y || 0} onChange={(e) => handleBGPosChange('y', e.target.value)} style={{ width: '100%', padding: '2px' }} aria-label="背景纵向位置数值" />
                                <button onClick={() => handleBGPosChange('y', 0)} aria-label="重置背景纵向位置" title="重置背景纵向位置">⟳</button>

                                <span style={{ fontSize: '0.8em' }}>缩放</span>
                                <input type="range" min="0.1" max="10" step="0.1" value={data.bgPos?.scale || 1} onChange={(e) => handleBGPosChange('scale', e.target.value)} aria-label="背景缩放" />
                                <input type="number" min="0.1" max="10" step="0.1" value={data.bgPos?.scale || 1} onChange={(e) => handleBGPosChange('scale', e.target.value)} style={{ width: '100%', padding: '2px' }} aria-label="背景缩放数值" />
                                <button onClick={() => handleBGPosChange('scale', 1)} aria-label="重置背景缩放" title="重置背景缩放">⟳</button>

                                <span style={{ fontSize: '0.8em' }}>透明</span>
                                <input type="range" min="0" max="1" step="0.1" value={data.bgPos?.opacity ?? 1} onChange={(e) => handleBGPosChange('opacity', e.target.value)} aria-label="背景透明度" />
                                <input type="number" min="0" max="1" step="0.1" value={data.bgPos?.opacity ?? 1} onChange={(e) => handleBGPosChange('opacity', e.target.value)} style={{ width: '100%', padding: '2px' }} aria-label="背景透明度数值" />
                                <button onClick={() => handleBGPosChange('opacity', 1)} aria-label="重置背景透明度" title="重置背景透明度">⟳</button>

                                <span style={{ fontSize: '0.8em' }}>模糊</span>
                                <input type="range" min="0" max="10" step="0.1" value={data.bgPos?.blur || 0} onChange={(e) => handleBGPosChange('blur', e.target.value)} aria-label="背景模糊" />
                                <input type="number" min="0" max="10" step="0.1" value={data.bgPos?.blur || 0} onChange={(e) => handleBGPosChange('blur', e.target.value)} style={{ width: '100%', padding: '2px' }} aria-label="背景模糊数值" />
                                <button onClick={() => handleBGPosChange('blur', 0)} aria-label="重置背景模糊" title="重置背景模糊">⟳</button>
                            </div>
                        </div>
                    )}

                    <div className="control-group">
                        <label>立绘层特效</label>
                        <select name="imageLayerEffect" value={data.imageLayerEffect} onChange={handleChange} style={{ width: '100%' }}>
                            <option value="11">关闭</option>
                            <option value="2">开启（分层）</option>
                        </select>
                    </div>
                </div>
            </details>

            {/* 装饰与贴纸 */}
            <details style={sectionStyle}>
                <summary style={summaryStyle}>✨ 装饰与贴纸</summary>
                <div style={contentStyle}>
                    <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px' }}>
                        <div style={{ position: 'relative' }}>
                            <button style={{ width: '100%', padding: '6px' }}>➕ 添加贴纸</button>
                            <input type="file" accept="image/*" aria-label="上传贴纸" onChange={handleStickerUpload} style={{ opacity: 0, position: 'absolute', inset: 0, cursor: 'pointer' }} />
                        </div>
                    </div>

                    {/* 贴纸列表 */}
                    {data.stickers && data.stickers.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '150px', overflowY: 'auto' }}>
                            {data.stickers.map((sticker, index) => (
                                <div key={sticker.id} style={{
                                    display: 'flex', alignItems: 'center', gap: '8px',
                                    background: activeStickerId === sticker.id ? '#555' : '#333',
                                    padding: '6px', borderRadius: '4px', border: activeStickerId === sticker.id ? '1px solid #777' : 'none'
                                }}>
                                    <img src={sticker.src} alt={`贴纸 ${index + 1}`} style={{ width: '24px', height: '24px', objectFit: 'contain' }} />
                                    <span style={{ flex: 1, fontSize: '0.8em' }}>贴纸 {index + 1}</span>
                                    <button onClick={() => setActiveStickerId(sticker.id)} style={{ padding: '2px 6px', fontSize: '0.8em' }}>编辑</button>
                                    <button onClick={() => handleStickerMove(index, 'up')} style={{ padding: '2px 6px', fontSize: '0.8em' }} aria-label="上移贴纸" title="上移贴纸">↑</button>
                                    <button onClick={() => handleStickerMove(index, 'down')} style={{ padding: '2px 6px', fontSize: '0.8em' }} aria-label="下移贴纸" title="下移贴纸">↓</button>
                                    <button onClick={() => handleStickerRemove(sticker.id)} style={{ color: '#ff6b6b', background: 'none', border: 'none', cursor: 'pointer' }} aria-label="移除贴纸" title="移除贴纸">×</button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 正在编辑的贴纸 */}
                    {activeStickerId && data.stickers?.find(s => s.id === activeStickerId) && (
                        <div style={{ background: '#222', padding: '8px', borderRadius: '6px', border: '1px solid #444', marginTop: '8px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                <label style={{ fontSize: '0.9em', color: '#aaa', fontWeight: 'bold' }}>正在编辑贴纸</label>
                                <button onClick={() => setActiveStickerId(null)} style={{ fontSize: '0.7em' }}>完成</button>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.8em' }}>X</span>
                                <input type="range" min="-450" max="450" value={data.stickers.find(s => s.id === activeStickerId).x} onChange={(e) => handleStickerUpdate(activeStickerId, 'x', Number(e.target.value))} aria-label="贴纸横向位置" />

                                <span style={{ fontSize: '0.8em' }}>Y</span>
                                <input type="range" min="-450" max="450" value={data.stickers.find(s => s.id === activeStickerId).y} onChange={(e) => handleStickerUpdate(activeStickerId, 'y', Number(e.target.value))} aria-label="贴纸纵向位置" />

                                <span style={{ fontSize: '0.8em' }}>缩放</span>
                                <input type="range" min="0.1" max="5" step="0.1" value={data.stickers.find(s => s.id === activeStickerId).scale} onChange={(e) => handleStickerUpdate(activeStickerId, 'scale', Number(e.target.value))} aria-label="贴纸缩放" />

                                <span style={{ fontSize: '0.8em' }}>旋转</span>
                                <input type="range" min="-180" max="180" value={data.stickers.find(s => s.id === activeStickerId).rotate} onChange={(e) => handleStickerUpdate(activeStickerId, 'rotate', Number(e.target.value))} aria-label="贴纸旋转" />

                                <span style={{ fontSize: '0.8em' }}>图层</span>
                                <select
                                    value={data.stickers.find(s => s.id === activeStickerId).layer}
                                    onChange={(e) => handleStickerUpdate(activeStickerId, 'layer', e.target.value)}
                                    style={{ width: '100%' }}
                                    aria-label="贴纸图层"
                                >
                                    {Object.keys(STICKER_LAYER_LABELS).map(value => (
                                        <option key={value} value={value}>{STICKER_LAYER_LABELS[value]}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}
                </div>
            </details>
        </div>
    );
}
