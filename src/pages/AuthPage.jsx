import { useState } from 'react';
import Icon from '../components/Icon.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validate(mode, f) {
  const e = {};
  if (mode === 'register') {
    if (!f.name.trim()) e.name = 'Full name is required.';
    else if (f.name.trim().length < 2) e.name = 'Name must be at least 2 characters.';
  }
  if (!f.email.trim()) e.email = 'Email is required.';
  else if (!EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email address.';

  if (!f.password) e.password = 'Password is required.';
  else if (mode === 'register') {
    if (f.password.length < 8) e.password = 'Password must be at least 8 characters.';
    else if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = 'Use at least one letter and one number.';
  }
  if (mode === 'register') {
    if (!f.confirm) e.confirm = 'Please confirm your password.';
    else if (f.confirm !== f.password) e.confirm = 'Passwords do not match.';
  }
  return e;
}

const INITIAL = { name: '', email: '', password: '', confirm: '', remember: true };

export default function AuthPage({ onLogin, onRegister, theme, onToggleTheme }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState(INITIAL);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');

  const errors = validate(mode, form);
  const isRegister = mode === 'register';

  const switchMode = (next) => {
    setMode(next);
    setTouched({});
    setSubmitted(false);
    setServerError('');
    setForm((f) => ({ ...INITIAL, email: f.email }));
  };

  const input = (key, extra = {}) => {
    const show = (touched[key] || submitted) && errors[key];
    return {
      id: `auth-${key}`,
      name: key,
      value: form[key],
      onChange: (e) => {
        setServerError('');
        setForm((f) => ({ ...f, [key]: e.target.value }));
      },
      onBlur: () => setTouched((t) => ({ ...t, [key]: true })),
      className: show ? 'input has-error' : 'input',
      'aria-invalid': show ? 'true' : 'false',
      'aria-describedby': show ? `auth-${key}-err` : undefined,
      ...extra,
    };
  };

  const err = (key) =>
    (touched[key] || submitted) && errors[key] ? (
      <p className="field-error" id={`auth-${key}-err`} role="alert">
        <Icon name="alert" size={14} /> {errors[key]}
      </p>
    ) : null;

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setServerError('');
    if (Object.keys(errors).length) return;
    setBusy(true);
    try {
      if (isRegister) await onRegister({ name: form.name, email: form.email, password: form.password });
      else await onLogin({ email: form.email, password: form.password, remember: form.remember });
    } catch (ex) {
      setServerError(ex.message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <aside className="auth-hero">
        <div className="brand">
          <span className="brand-mark"><Icon name="clock" size={22} /></span>
          <span className="brand-text">Smart Expiry<small>Alert System</small></span>
        </div>
        <div className="auth-hero-copy">
          <h2>Never miss an expiry date again.</h2>
          <p>Track medicines and cosmetics, get timely alerts, and keep everything you own safe to use.</p>
          <ul className="auth-points">
            <li><Icon name="shield" size={20} /> Automatic Safe / Expiring Soon / Expired status</li>
            <li><Icon name="bell" size={20} /> Alerts at 30, 15 and 7 days</li>
            <li><Icon name="calendar" size={20} /> Expiry calendar and dashboard charts</li>
          </ul>
        </div>
      </aside>

      <main className="auth-panel">
        <button className="icon-btn auth-theme" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>

        <div className="auth-card">
          <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
          <p className="muted auth-sub">{isRegister ? 'Sign up to start tracking your products.' : 'Sign in to open your dashboard.'}</p>

          <div className="auth-switch" role="tablist" aria-label="Sign in or create account">
            <button role="tab" aria-selected={!isRegister} className={!isRegister ? 'active' : ''} onClick={() => switchMode('login')} type="button">Sign in</button>
            <button role="tab" aria-selected={isRegister} className={isRegister ? 'active' : ''} onClick={() => switchMode('register')} type="button">Create account</button>
          </div>

          {serverError && (
            <p className="notice notice-error" role="alert"><Icon name="alert" size={18} /> {serverError}</p>
          )}

          <form onSubmit={submit} noValidate className="auth-form">
            {isRegister && (
              <div className="field">
                <label htmlFor="auth-name">Full name</label>
                <div className="with-icon">
                  <Icon name="user" size={18} />
                  <input type="text" autoComplete="name" placeholder="Your name" {...input('name')} />
                </div>
                {err('name')}
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <div className="with-icon">
                <Icon name="mail" size={18} />
                <input type="email" autoComplete="email" placeholder="you@example.com" {...input('email')} />
              </div>
              {err('email')}
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <div className="with-icon">
                <Icon name="lock" size={18} />
                <input
                  type={showPw ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? 'At least 8 characters, letters and numbers' : 'Your password'}
                  {...input('password')}
                />
                <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-pressed={showPw}>
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
              {err('password')}
            </div>

            {isRegister && (
              <div className="field">
                <label htmlFor="auth-confirm">Confirm password</label>
                <div className="with-icon">
                  <Icon name="lock" size={18} />
                  <input type={showPw ? 'text' : 'password'} autoComplete="new-password" placeholder="Repeat your password" {...input('confirm')} />
                </div>
                {err('confirm')}
              </div>
            )}

            {!isRegister && (
              <label className="check">
                <input type="checkbox" checked={form.remember} onChange={(e) => setForm((f) => ({ ...f, remember: e.target.checked }))} />
                Keep me signed in on this device
              </label>
            )}

            <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
              {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <p className="auth-foot">
            {isRegister ? 'Already have an account?' : 'New here?'}{' '}
            <button type="button" className="btn-link inline" onClick={() => switchMode(isRegister ? 'login' : 'register')}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </button>
          </p>
          <p className="auth-note">
            <Icon name="info" size={16} /> Your account and products are saved on the app's server. There is no password recovery yet.
          </p>
        </div>
      </main>
    </div>
  );
}

