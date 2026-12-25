import React, { useEffect, useState } from 'react';
import Card3D from '../Card/Card3D';
import { CARD_TEMPLATE } from '../../config/template';

function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('zh-CN', { hour12: false });
}

const sideButtonBase = {
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #444',
    background: '#2b2b2b',
    color: 'white',
    cursor: 'pointer',
    fontSize: '0.9rem',
};

export default function ExhibitionView({
    item,
    project,
    loading,
    error,
    index,
    total,
    canPrev,
    canNext,
    notice,
    busy,
    onPrev,
    onNext,
    onBack,
    onEdit,
    onRemove,
    onRetry,
}) {
    const [zoom, setZoom] = useState(() => {
        if (typeof window === 'undefined') return 1;
        const fitted = (window.innerHeight - 220) / CARD_TEMPLATE.height;
        return Number(Math.min(1, Math.max(0.45, fitted)).toFixed(2));
    });

    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        const update = () => {
            const fitted = (window.innerHeight - 220) / CARD_TEMPLATE.height;
            setZoom(Number(Math.min(1, Math.max(0.45, fitted)).toFixed(2)));
        };
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);

    useEffect(() => {
        const handleKey = (e) => {
            const tag = e.target && e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (e.key === 'ArrowLeft' && canPrev) onPrev?.();
            if (e.key === 'ArrowRight' && canNext) onNext?.();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [canPrev, canNext, onPrev, onNext]);

    const meta = project?.imageMeta;
    const title = item?.title || project?.name || '收藏卡';
    const description = project?.description || '';
    const isGif = Boolean(meta?.isGif);

    return (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', position: 'relative', overflow: 'hidden' }}>
            {/* 主预览区 */}
            <div style={{
                flex: 1,
                minWidth: 0,
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '56px 24px 24px',
                boxSizing: 'border-box',
                overflow: 'hidden',
            }}>
                <button
                    type="button"
                    onClick={onBack}
                    style={{
                        position: 'absolute', top: '20px', left: '20px', zIndex: 5,
                        padding: '8px 14px', borderRadius: '8px', border: '1px solid #444',
                        background: '#242424', color: 'white', cursor: 'pointer',
                    }}
                >
                    ← 返回收藏库
                </button>

                {loading ? (
                    <div role="status" style={{ color: '#bbb' }}>正在加载卡牌…</div>
                ) : error ? (
                    <div role="alert" style={{ color: '#ffb3b3', textAlign: 'center', maxWidth: '420px', lineHeight: 1.6 }}>
                        <p style={{ marginBottom: '14px' }}>{error}</p>
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                            {onRetry && <button type="button" onClick={onRetry} style={sideButtonBase}>重试</button>}
                            <button type="button" onClick={onBack} style={sideButtonBase}>返回收藏库</button>
                        </div>
                    </div>
                ) : project ? (
                    <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, minHeight: 0 }}>
                            <Card3D key={`${item?.id || 'exhibition'}-${item?.updatedAt || ''}`} data={project} globalScale={zoom} />
                        </div>
                        <div style={{ marginTop: '12px', fontSize: '0.78rem', color: 'rgba(255,255,255,0.45)', textAlign: 'center' }}>
                            移动鼠标体验 3D 与全息效果 · 点击卡牌翻面 · 方向键 ← → 切换上一张 / 下一张
                        </div>
                    </>
                ) : (
                    <div style={{ color: '#aaa' }}>暂无可展示的卡牌。</div>
                )}
            </div>

            {/* 右侧信息与操作 */}
            <aside style={{
                width: '340px',
                flex: '0 0 340px',
                background: '#1a1a1a',
                borderLeft: '1px solid #333',
                overflowY: 'auto',
                padding: '20px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
            }}>
                <div>
                    <div style={{ fontSize: '0.75rem', color: '#888', letterSpacing: '1px' }}>单卡展览</div>
                    <div style={{ fontSize: '0.88rem', color: '#aaa', marginTop: '4px' }}>
                        {total > 0 && index >= 0 ? `第 ${index + 1} / ${total} 张` : '—'}
                    </div>
                </div>

                {notice && (
                    <div role="status" style={{
                        padding: '8px 10px', borderRadius: '6px', fontSize: '0.82rem',
                        background: '#1d3324', border: '1px solid #2e6b3f', color: '#b7e4c7',
                    }}>
                        {notice}
                    </div>
                )}

                <h2 style={{ margin: 0, fontSize: '1.25rem', wordBreak: 'break-word' }}>{title}</h2>

                {item && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ fontSize: '0.74rem', padding: '3px 8px', borderRadius: '999px', background: '#2a2a2a', border: '1px solid #444', color: '#bbb' }}>
                            {isGif ? 'GIF 动图' : '静态 PNG'}
                        </span>
                        {meta?.width && meta?.height && (
                            <span style={{ fontSize: '0.74rem', padding: '3px 8px', borderRadius: '999px', background: '#2a2a2a', border: '1px solid #444', color: '#bbb' }}>
                                {meta.width}×{meta.height}
                            </span>
                        )}
                    </div>
                )}

                {description && (
                    <p style={{ margin: 0, fontSize: '0.88rem', color: '#ccc', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                        {description}
                    </p>
                )}

                {item && (
                    <div style={{ fontSize: '0.76rem', color: '#888', lineHeight: 1.7 }}>
                        更新于 {formatTime(item.updatedAt)}
                    </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '4px' }}>
                    <button
                        type="button"
                        onClick={onPrev}
                        disabled={!canPrev || loading || Boolean(error) || busy}
                        style={{ ...sideButtonBase, opacity: (!canPrev || loading || Boolean(error) || busy) ? 0.5 : 1 }}
                    >
                        ← 上一张
                    </button>
                    <button
                        type="button"
                        onClick={onNext}
                        disabled={!canNext || loading || Boolean(error) || busy}
                        style={{ ...sideButtonBase, opacity: (!canNext || loading || Boolean(error) || busy) ? 0.5 : 1 }}
                    >
                        下一张 →
                    </button>
                </div>

                <button
                    type="button"
                    onClick={onEdit}
                    disabled={loading || Boolean(error) || !item || busy}
                    style={{
                        padding: '11px 12px', borderRadius: '8px', border: 'none',
                        background: 'linear-gradient(135deg, #6e8efb, #a777e3)',
                        color: 'white', fontWeight: 'bold', cursor: (loading || error || !item || busy) ? 'not-allowed' : 'pointer',
                        opacity: (loading || error || !item || busy) ? 0.55 : 1,
                    }}
                >
                    {busy ? '处理中…' : '再次编辑'}
                </button>

                <button
                    type="button"
                    onClick={onRemove}
                    disabled={loading || Boolean(error) || !item || busy}
                    style={{
                        padding: '9px 12px', borderRadius: '8px',
                        border: '1px solid #5a2a2a', background: '#2b1d1d',
                        color: '#ff9b9b', cursor: (loading || error || !item || busy) ? 'not-allowed' : 'pointer',
                        opacity: (loading || error || !item || busy) ? 0.55 : 1,
                    }}
                >
                    移除收藏
                </button>

                <p style={{ margin: 0, fontSize: '0.74rem', color: '#888', lineHeight: 1.6 }}>
                    再次编辑时可选择「更新原卡」或「另存为新卡」；取消编辑或直接离开编辑器不会改变原收藏。
                </p>
            </aside>
        </div>
    );
}
