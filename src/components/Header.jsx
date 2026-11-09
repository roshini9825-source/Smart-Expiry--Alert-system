import Icon from './Icon.jsx';

const TITLES = {
  dashboard: ['Dashboard', 'Your expiry overview at a glance'],
  products: ['Products', 'Manage every medicine and cosmetic'],
  notifications: ['Notifications', 'In-app expiry alerts'],
  calendar: ['Expiry Calendar', 'See what expires and when'],
};

export default function Header({ page, theme, onToggleTheme, onMenu, onAdd, onScan, unreadCount }) {
  const [title, subtitle] = TITLES[page];
  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenu} aria-label="Open navigation menu">
        <Icon name="menu" />
      </button>
      <div className="topbar-title">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="topbar-actions">
        <button
          className="icon-btn"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <a
          href="#/notifications"
          className="icon-btn bell"
          aria-label={`Notifications, ${unreadCount} unread`}
          title="Notifications"
        >
          <Icon name="bell" />
          {unreadCount > 0 && <span className="bell-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </a>
        <button className="btn btn-ghost" onClick={onScan} title="Scan a barcode or identify from a photo">
          <Icon name="barcode" size={18} />
          <span className="hide-sm">Scan</span>
        </button>
        <button className="btn btn-primary" onClick={onAdd}>
          <Icon name="plus" size={18} />
          <span className="hide-sm">Add Product</span>
        </button>
      </div>
    </header>
  );
}

