import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => api.hasToken());
  const [bootError, setBootError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // Restore the session from a saved token.
  useEffect(() => {
    if (!api.hasToken()) {
      setChecking(false);
      return undefined;
    }
    let cancelled = false;
    setChecking(true);
    setBootError('');
    api
      .me()
      .then((u) => !cancelled && setUser(u))
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 401) api.clearToken();
        else setBootError(err.message);
      })
      .finally(() => !cancelled && setChecking(false));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Token expired / rejected while using the app.
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const login = useCallback(async (credentials) => {
    const u = await api.login(credentials);
    window.location.hash = '#/dashboard';
    setUser(u);
  }, []);

  const register = useCallback(async (details) => {
    const u = await api.register(details);
    window.location.hash = '#/dashboard';
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    api.logout();
    window.location.hash = '#/dashboard';
    setUser(null);
  }, []);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  return { user, checking, bootError, retry, login, register, logout };
}

