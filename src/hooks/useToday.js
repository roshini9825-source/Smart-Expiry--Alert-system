import { useEffect, useMemo, useState } from 'react';
import { parseDate, toISODate } from '../utils/expiry.js';

/** Returns today's local date (midnight). Re-renders automatically when the day changes (even if the tab stays open). */
export function useToday() {
  const [key, setKey] = useState(() => toISODate(new Date()));

  useEffect(() => {
    const check = () => setKey((prev) => {
      const next = toISODate(new Date());
      return next === prev ? prev : next;
    });
    const timer = setInterval(check, 60 * 1000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);

  return useMemo(() => parseDate(key), [key]);
}

