import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);

const ICONS = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const COLORS = {
  success: { bg: 'rgba(16, 185, 129, 0.12)', border: '#10b981', icon: '#10b981', progress: '#10b981' },
  error:   { bg: 'rgba(239, 68, 68, 0.12)',  border: '#ef4444', icon: '#ef4444', progress: '#ef4444' },
  warning: { bg: 'rgba(245, 158, 11, 0.12)', border: '#f59e0b', icon: '#f59e0b', progress: '#f59e0b' },
  info:    { bg: 'rgba(99, 102, 241, 0.12)', border: '#6366f1', icon: '#6366f1', progress: '#6366f1' },
};

const ToastItem = ({ toast, onRemove }) => {
  const IconComponent = ICONS[toast.type] || Info;
  const colors = COLORS[toast.type] || COLORS.info;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.75rem',
        padding: '1rem 1.25rem',
        borderRadius: '14px',
        background: colors.bg,
        border: `1px solid ${colors.border}`,
        backdropFilter: 'blur(12px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        maxWidth: '380px',
        width: '100%',
        position: 'relative',
        overflow: 'hidden',
        animation: 'toastIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        color: 'var(--text-main)',
      }}
    >
      {/* Progress bar */}
      <div style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        height: '3px',
        background: colors.progress,
        animation: `toastProgress ${toast.duration}ms linear forwards`,
        borderRadius: '0 0 0 14px',
      }} />

      <IconComponent size={20} color={colors.icon} style={{ flexShrink: 0, marginTop: '1px' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        {toast.title && (
          <p style={{ fontWeight: '700', fontSize: '0.9rem', marginBottom: '0.15rem' }}>{toast.title}</p>
        )}
        <p style={{ fontSize: '0.85rem', color: toast.title ? 'var(--text-muted)' : 'var(--text-main)', lineHeight: '1.4' }}>
          {toast.message}
        </p>
      </div>
      <button
        onClick={() => onRemove(toast.id)}
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--text-muted)', padding: '2px', flexShrink: 0,
          display: 'flex', alignItems: 'center',
        }}
        aria-label="Dismiss"
      >
        <X size={16} />
      </button>
    </div>
  );
};

const ToastContainer = ({ toasts, onRemove }) => {
  if (toasts.length === 0) return null;
  return (
    <div style={{
      position: 'fixed',
      top: '1.25rem',
      right: '1.25rem',
      zIndex: 99999,
      display: 'flex',
      flexDirection: 'column',
      gap: '0.75rem',
      pointerEvents: 'none',
    }}>
      {toasts.map(t => (
        <div key={t.id} style={{ pointerEvents: 'auto' }}>
          <ToastItem toast={t} onRemove={onRemove} />
        </div>
      ))}
    </div>
  );
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'info', options = {}) => {
    const duration = options.duration ?? 4500;
    const id = `${Date.now()}-${Math.random()}`;
    const toast = { id, message, type, duration, title: options.title || null };
    setToasts(prev => [...prev, toast]);
    setTimeout(() => removeToast(id), duration);
    return id;
  }, [removeToast]);

  // Convenience helpers
  const toast = {
    success: (msg, opts) => addToast(msg, 'success', opts),
    error:   (msg, opts) => addToast(msg, 'error', { duration: 6000, ...opts }),
    warning: (msg, opts) => addToast(msg, 'warning', opts),
    info:    (msg, opts) => addToast(msg, 'info', opts),
  };

  return (
    <ToastContext.Provider value={{ addToast, removeToast, toast }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
};
