import Icon from './Icon.jsx';

const ICONS = { success: 'check', error: 'alert', info: 'info' };

export default function ToastStack({ toasts, onDismiss }) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast--${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
          <Icon name={ICONS[toast.type] || 'info'} size={18} />
          <span className="toast__text">{toast.message}</span>
          <button type="button" className="toast__close" onClick={() => onDismiss(toast.id)} aria-label="Dismiss message">
            <Icon name="x" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

