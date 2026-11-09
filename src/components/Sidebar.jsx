import Icon from './Icon.jsx';

const NAV = [
  { page: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { page: 'products', label: 'Products', icon: 'box' },
  { page: 'notifications', label: 'Notifications', icon: 'bell' },
  { page: 'calendar', label: 'Expiry Calendar', icon: 'calendar' },
];

export default function Sidebar({ current, open, onNavigate, unreadCount, user, onLogout }) {
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
      <div className="brand">
        <span className="brand-mark">
          <Icon name="clock" size={22} />
        </span>
        <span className="brand-text">
          Smart Expiry
          <small>Alert System</small>
        </span>
      </div>
      <nav>
        {NAV.map((n) => (
          <a
            key={n.page}
            href={`#/${n.page}`}
            className={`nav-link ${current === n.page ? 'active' : ''}`}
            aria-current={current === n.page ? 'page' : undefined}
            onClick={onNavigate}
          >
            <Icon name={n.icon} />
            <span>{n.label}</span>
            {n.page === 'notifications' && unreadCount > 0 && <span className="nav-count">{unreadCount}</span>}
          </a>
        ))}
      </nav>
      <div className="user-card">
        <span className="avatar" aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</span>
        <span className="user-meta">
          <strong>{user.name}</strong>
          <small>{user.email}</small>
        </span>
      </div>
      <button className="signout" onClick={onLogout}>
        <Icon name="logout" size={18} /> Sign out
      </button>
      <div className="sidebar-note">
        <Icon name="shield" size={18} />
        <span>Your products are saved to your account.</span>
      </div>
    </aside>
  );
}

