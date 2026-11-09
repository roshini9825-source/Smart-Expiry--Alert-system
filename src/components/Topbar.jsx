import Icon from './Icon.jsx';

const TITLES = {
  dashboard: 'Dashboard',
  products: 'Products',
  calendar: 'Expiry Calendar',
  notifications: 'Notifications',
};

export default function Topbar({ route, today, theme, unreadCount, onMenu, onToggleTheme, onNotifications, onAdd }) {
  const dateText = today.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <header className="topbar">
      <button type="button" className="icon-btn menu-btn" onClick={onMenu} aria-label="Open menu">
        <Icon name="menu" />
      </button>

      <div className="topbar__title">
        <h1>{TITLES[route]}</h1>
        <p>{dateText}</p>
      </div>

      <div className="topbar__actions">
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>

        <button
          type="button"
          className="icon-btn bell"
          onClick={onNotifications}
          aria-label={`Notifications, ${unreadCount} unread`}
          title="Notifications"
        >
          <Icon name="bell" />
          {unreadCount > 0 && <span className="bell__count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </button>

        <button type="button" className="btn btn--primary" onClick={onAdd}>
          <Icon name="plus" size={18} />
          <span className="btn__label">Add Product</span>
        </button>
      </div>
    </header>
  );
}

