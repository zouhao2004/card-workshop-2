import React, { useEffect, useRef, useState } from 'react';
import { formatBytes } from '../../services/collectionStorage';
import { BACKUP_ACCEPT } from '../../services/backupService';

function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('zh-CN', { hour12: false });
}

const actionButtonStyle = {
    padding: '8px 12px',
    borderRadius: '6px',
    border: '1px solid #555',
    background: '#2b2b2b',
    color: 'white',
    cursor: 'pointer',
    fontSize: '0.85rem',
};

function CollectionTile({ item, onOpen, onRemove, busy }) {
    const thumbBlob = item.thumbnail?.blob || item.cover?.blob || null;
    const [thumbUrl] = useState(() => (thumbBlob ? URL.createObjectURL(thumbBlob) : null));
    const revokeTimerRef = useRef(null);

    useEffect(() => {
        // 开发环境的 StrictMode 会立即“卸载再挂载”：延迟回收并在重新挂载时取消，
        // 避免封面缩略图的 blob URL 在真正展示前被提前释放。
        if (!thumbUrl) return undefined;
        if (revokeTimerRef.current) {
            clearTimeout(revokeTimerRef.current);
            revokeTimerRef.current = null;
        }
        return () => {
            revokeTimerRef.current = setTimeout(() => {
                revokeTimerRef.current = null;
                URL.revokeObjectURL(thumbUrl);
            }, 0);
        };
    }, [thumbUrl]);

    const isGif = Boolean(item.projectSnapshot?.imageMeta?.isGif);
    return (
        <article
            style={{
                background: '#1f1f1f',
                border: '1px solid #333',
                borderRadius: '10px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
            }}
        >
            <button
                type="button"
                onClick={() => onOpen(item)}
                aria-label={`查看收藏卡「${item.title}」`}
                style={{
                    position: 'relative',
                    display: 'block',
                    width: '100%',
                    aspectRatio: '2 / 3',
                    padding: 0,
                    border: 'none',
                    background: '#141414',
                    cursor: 'pointer',
                    overflow: 'hidden',
                }}
            >
                {thumbUrl ? (
                    <img
                        src={thumbUrl}
                        alt={`${item.title} 封面`}
                        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                    />
                ) : (
                    <span style={{ color: '#888', fontSize: '0.85rem' }}>暂无缩略图</span>
                )}
                {isGif && (
                    <span style={{
                        position: 'absolute', top: '8px', right: '8px',
                        background: 'rgba(247, 151, 30, 0.92)', color: '#1a1a1a',
                        fontSize: '0.7rem', fontWeight: 'bold', padding: '2px 6px', borderRadius: '4px',
                    }}>
                        GIF
                    </span>
                )}
            </button>
            <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                <div
                    title={item.title}
                    style={{ fontWeight: 'bold', fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                    {item.title}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#999' }}>
                    更新于 {formatTime(item.updatedAt)}
                </div>
                <div style={{ display: 'flex', gap: '6px', marginTop: 'auto', paddingTop: '4px' }}>
                    <button
                        type="button"
                        onClick={() => onOpen(item)}
                        disabled={busy}
                        style={{ ...actionButtonStyle, flex: 1, border: '1px solid #4b6cb7', background: '#2a3f78' }}
                    >
                        查看
                    </button>
                    <button
                        type="button"
                        onClick={() => onRemove(item)}
                        disabled={busy}
                        style={{ ...actionButtonStyle, color: '#ff9b9b', border: '1px solid #5a2a2a', background: '#2b1d1d' }}
                    >
                        移除
                    </button>
                </div>
            </div>
        </article>
    );
}

export default function LibraryView({
    items,
    loading,
    error,
    notice,
    storageInfo,
    busy,
    onOpen,
    onRemove,
    onGoEditor,
    onBackup,
    onRestoreFile,
    onClear,
    onRetry,
}) {
    const fileInputRef = useRef(null);
    const hasItems = items.length > 0;
    const nearQuota = storageInfo && storageInfo.quota > 0 && (storageInfo.usage / storageInfo.quota) > 0.85;

    return (
        <div style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: '24px 28px 40px',
            boxSizing: 'border-box',
        }}>
            <div style={{ maxWidth: '1180px', margin: '0 auto' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                    <div style={{ marginRight: 'auto' }}>
                        <h2 style={{ margin: 0, fontSize: '1.4rem' }}>我的收藏库</h2>
                        <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#999' }}>
                            共 {items.length} 张卡牌 · 数据保存在本机浏览器，不会上传到网络
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onBackup}
                        disabled={busy || loading || !hasItems}
                        style={{ ...actionButtonStyle, opacity: (busy || loading || !hasItems) ? 0.55 : 1 }}
                    >
                        备份收藏库
                    </button>
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={busy || loading}
                        style={{ ...actionButtonStyle, opacity: (busy || loading) ? 0.55 : 1 }}
                    >
                        恢复备份
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept={BACKUP_ACCEPT}
                        aria-label="选择收藏库备份文件"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                            const file = e.target.files && e.target.files[0];
                            e.target.value = '';
                            if (file) onRestoreFile(file);
                        }}
                    />
                    <button
                        type="button"
                        onClick={onClear}
                        disabled={busy || !hasItems}
                        style={{ ...actionButtonStyle, color: '#ff9b9b', border: '1px solid #5a2a2a', background: '#2b1d1d', opacity: (busy || !hasItems) ? 0.55 : 1 }}
                    >
                        清空收藏库
                    </button>
                </div>

                {storageInfo && storageInfo.quota > 0 && (
                    <div style={{ fontSize: '0.78rem', color: nearQuota ? '#ffcc66' : '#8a8a8a', marginBottom: '12px' }}>
                        本地存储估算：已用 {formatBytes(storageInfo.usage)} / 可用约 {formatBytes(storageInfo.quota)}
                        {nearQuota ? '（空间接近上限，建议先导出备份并移除部分收藏）' : ''}
                    </div>
                )}

                {notice && (
                    <div role="status" aria-live="polite" style={{
                        marginBottom: '14px', padding: '10px 12px', borderRadius: '6px',
                        background: '#1d3324', border: '1px solid #2e6b3f', color: '#b7e4c7', fontSize: '0.88rem',
                    }}>
                        {notice}
                    </div>
                )}

                {error && (
                    <div role="alert" style={{
                        marginBottom: '14px', padding: '10px 12px', borderRadius: '6px',
                        background: '#3a1f1f', border: '1px solid #7a3535', color: '#ffb3b3', fontSize: '0.88rem',
                        display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap',
                    }}>
                        <span style={{ flex: 1 }}>{error}</span>
                        {onRetry && (
                            <button type="button" onClick={onRetry} style={actionButtonStyle}>重试</button>
                        )}
                    </div>
                )}

                {loading && !hasItems ? (
                    <div style={{ color: '#aaa', padding: '80px 0', textAlign: 'center' }}>正在读取收藏库…</div>
                ) : !hasItems ? (
                    <div style={{
                        border: '1px dashed #444', borderRadius: '12px', padding: '64px 24px',
                        textAlign: 'center', background: '#181818',
                    }}>
                        <div style={{ fontSize: '2.4rem', marginBottom: '10px' }} aria-hidden="true">🃏</div>
                        <h3 style={{ margin: '0 0 8px', fontSize: '1.1rem' }}>收藏库还是空的</h3>
                        <p style={{ margin: '0 0 20px', color: '#999', fontSize: '0.9rem', lineHeight: 1.6 }}>
                            制作一张卡牌后点击「加入收藏」，即可在这里以封面卡墙展览、查看动图 / 全息 / 3D 效果，并再次编辑。
                        </p>
                        <button
                            type="button"
                            onClick={onGoEditor}
                            style={{
                                padding: '10px 22px', borderRadius: '8px', border: 'none',
                                background: 'linear-gradient(135deg, #6e8efb, #a777e3)', color: 'white',
                                fontWeight: 'bold', cursor: 'pointer',
                            }}
                        >
                            去制作一张卡牌
                        </button>
                    </div>
                ) : (
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
                        gap: '16px',
                    }}>
                        {items.map(item => (
                            <CollectionTile
                                key={`${item.id}-${item.updatedAt || ''}`}
                                item={item}
                                onOpen={onOpen}
                                onRemove={onRemove}
                                busy={busy}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
