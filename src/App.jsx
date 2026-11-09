import Workspace from './Workspace.jsx';
import AuthPage from './pages/AuthPage.jsx';
import { useAuth } from './hooks/useAuth.js';
import { useTheme } from './hooks/useTheme.js';

export default function App() {
  const { user, checking, bootError, retry, login, register, logout } = useAuth();
  const [theme, toggleTheme] = useTheme();

  if (checking) {
    return (
      <div className="splash" role="status">
        <span className="spinner" /> Loading…
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="fatal">
        <h1>Can’t reach the server</h1>
        <p>{bootError}</p>
        <button className="btn btn-primary" onClick={retry}>Try again</button>
      </div>
    );
  }

  if (!user) return <AuthPage onLogin={login} onRegister={register} theme={theme} onToggleTheme={toggleTheme} />;

  // key={user.id} gives every user a fresh workspace, so data never leaks between accounts.
  return <Workspace key={user.id} user={user} onLogout={logout} theme={theme} toggleTheme={toggleTheme} />;
}

