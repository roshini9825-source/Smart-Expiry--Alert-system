import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { BUCKETS } from '../hooks/useNotifications.js';

const FILTERS = [
  ['all', 'All'],
  ['unread', 'Unread'],
  ['expired', 'Expired'],
  ['d7', '≤ 7 days'],
  ['d15', '≤ 15 days'],
  ['d30', '≤ 30 days'],
];

function timeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function Notifications({ notif, onOpenProduct }) {
  const [filter, setFilter] = useState('all');
  const { list, unreadCount, clearedCount } = notif;

  const visible = list.filter((n) => (filter === 'all' ? true : filter === 'unread' ? !n.read : n.bucket === filter));

  const open = (n) => {
    notif.markRead(n.id);
    onOpenProduct(n.productId);
  };

  return (
    <div className="stack">
      <div className="card toolbar between">
        <div>
          <strong>{list.length} notification{list.length === 1 ? '' : 's'}</strong>
          <span className="muted"> · {unreadCount} unread</span>
        </div>
        <div className="btn-row">
          <button className="btn btn-ghost" onClick={notif.markAllRead} disabled={unreadCount === 0}>
            <Icon name="checkAll" size={18} /> Mark all read
          </button>
          <button className="btn btn-danger-outline" onClick={notif.clearAll} disabled={list.length === 0}>
            <Icon name="trash" size={18} /> Clear all
          </button>
        </div>
      </div>

      <p className="notice notice-info">
        <Icon name="info" size={18} />
        These are in-app alerts shown while you use the application. Browser push notifications are not enabled.
      </p>

      <div className="tabs" role="group" aria-label="Filter notifications">
        {FILTERS.map(([key, label]) => (
          <button key={key} className={`tab ${filter === key ? 'active' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bell"
            title={list.length === 0 ? 'You’re all caught up' : 'Nothing in this filter'}
            text={list.length === 0 ? 'No products are expired or expiring within 30 days.' : 'Try another filter to see more notifications.'}
          >
            {clearedCount > 0 && list.length === 0 && (
              <button className="btn btn-ghost" onClick={notif.restoreCleared}>Restore {clearedCount} cleared</button>
            )}
          </EmptyState>
        </div>
      ) : (
        <ul className="notif-list">
          {visible.map((n) => (
            <li key={n.id} className={`notif notif-${n.severity} ${n.read ? 'is-read' : 'is-unread'}`}>
              <span className="notif-icon"><Icon name={n.bucket === 'expired' ? 'alert' : 'clock'} size={22} /></span>
              <button className="notif-main" onClick={() => open(n)}>
                <span className="notif-title">
                  {!n.read && <span className="unread-dot" aria-label="Unread" />}
                  {n.title}
                  {n.isSample && <span className="sample-label">Sample</span>}
                </span>
                <span className="notif-msg">{n.message}</span>
                <span className="notif-meta">
                  <span className={`bucket bucket-${n.severity}`}>{BUCKETS[n.bucket].label}</span>
                  {n.timestamp && <span>Alerted {timeAgo(n.timestamp)}</span>}
                </span>
              </button>
              <div className="notif-actions">
                {!n.read && (
                  <button className="icon-btn sm" onClick={() => notif.markRead(n.id)} aria-label={`Mark ${n.name} notification as read`} title="Mark as read">
                    <Icon name="check" size={18} />
                  </button>
                )}
                <button className="icon-btn sm danger" onClick={() => notif.clearOne(n.id)} aria-label={`Dismiss ${n.name} notification`} title="Dismiss">
                  <Icon name="close" size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {clearedCount > 0 && list.length > 0 && (
        <button className="btn btn-link" onClick={notif.restoreCleared}>Restore {clearedCount} cleared notification{clearedCount === 1 ? '' : 's'}</button>
      )}
    </div>
  );
}

