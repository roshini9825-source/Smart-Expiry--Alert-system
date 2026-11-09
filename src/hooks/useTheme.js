import { useEffect, useState } from 'react';
import { loadJSON, saveJSON } from '../services/productService.js';

const KEY = 'smart-expiry-theme';

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    const saved = loadJSON(KEY, null);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveJSON(KEY, theme);
  }, [theme]);

  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

