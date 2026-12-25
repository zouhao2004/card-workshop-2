import React, { useEffect } from 'react';

export default function ConfirmDialog({
    open,
    title,
    message,
    confirmLabel = '确定',
    cancelLabel = '取消',
    danger = false,
    busy = false,
    onConfirm,
    onCancel,
}) {
    useEffect(() => {
        if (!open) return undefined;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !busy) onCancel?.();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, busy, onCancel]);

    if (!open) return null;

    return (
        <div
            role="presentation"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !busy) onCancel?.();
            }}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 1000,
                background: 'rgba(0, 0, 0, 0.68)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px',
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="confirm-dialog-title"
                style={{
                    width: 'min(460px, 92vw)',
                    background: '#222',
                    border: '1px solid #444',
                    borderRadius: '10px',
                    padding: '20px',
                    color: 'white',
                    boxShadow: '0 12px 40px rgba(0,0,0,0.55)',
                }}
            >
                <h3 id="confirm-dialog-title" style={{ margin: '0 0 10px', fontSize: '1.1rem' }}>
                    {title}
                </h3>
                <p style={{ margin: '0 0 18px', color: '#ccc', lineHeight: 1.65, fontSize: '0.92rem', whiteSpace: 'pre-line' }}>
                    {message}
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={busy}
                        style={{
                            padding: '8px 16px',
                            borderRadius: '6px',
                            border: '1px solid #555',
                            background: '#333',
                            color: 'white',
                            cursor: busy ? 'not-allowed' : 'pointer',
                            opacity: busy ? 0.6 : 1,
                        }}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={busy}
                        style={{
                            padding: '8px 16px',
                            borderRadius: '6px',
                            border: 'none',
                            background: danger ? '#c0392b' : '#2f6fed',
                            color: 'white',
                            fontWeight: 'bold',
                            cursor: busy ? 'not-allowed' : 'pointer',
                            opacity: busy ? 0.7 : 1,
                        }}
                    >
                        {busy ? '处理中…' : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
