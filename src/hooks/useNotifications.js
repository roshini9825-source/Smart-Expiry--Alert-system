import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadJSON, saveJSON } from '../services/productService.js';
import { daysLabel } from '../utils/expiry.js';

const KEY_BASE = 'smart-expiry-notifications';
const EMPTY = { read: {}, cleared: {}, seen: {} };

export const BUCKETS = {
  expired: { label: 'Expired', severity: 'expired', rank: 0 },
  d7: { label: 'Within 7 days', severity: 'expired', rank: 1 },
  d15: { label: 'Within 15 days', severity: 'soon', rank: 2 },
  d30: { label: 'Within 30 days', severity: 'soon', rank: 3 },
};

function bucketFor(days) {
  if (days < 0) return 'expired';
  if (days <= 7) return 'd7';
  if (days <= 15) return 'd15';
  if (days <= 30) return 'd30';
  return null;
}

function loadState(key) {
  const s = loadJSON(key, EMPTY);
  return {
    read: s && typeof s.read === 'object' && s.read ? s.read : {},
    cleared: s && typeof s.cleared === 'object' && s.cleared ? s.cleared : {},
    seen: s && typeof s.seen === 'object' && s.seen ? s.seen : {},
  };
}

/**
 * In-app notifications derived from product data. A notification's id is `${productId}:${bucket}`,
 * so when a product moves into a more urgent bucket a fresh (unread) notification appears.
 * NOTE: these are in-app only – browser push notifications are NOT used.
 */
export function useNotifications(items, userId) {
  const key = `${KEY_BASE}:${userId}`;
  const [state, setState] = useState(() => loadState(key));

  const active = useMemo(
    () =>
      items
        .map((p) => {
          const bucket = bucketFor(p.days);
          return bucket
            ? { id: `${p.id}:${bucket}`, productId: p.id, name: p.name, brand: p.brand, bucket, days: p.days, isSample: p.isSample }
            : null;
        })
        .filter(Boolean),
    [items]
  );

  // Record first-seen time and drop state for notifications that no longer apply.
  useEffect(() => {
    setState((prev) => {
      const ids = new Set(active.map((a) => a.id));
      let changed = false;
      const seen = { ...prev.seen };
      for (const id of ids) {
        if (!seen[id]) {
          seen[id] = new Date().toISOString();
          changed = true;
        }
      }
      const prune = (obj) => {
        const out = {};
        for (const k of Object.keys(obj)) {
          if (ids.has(k)) out[k] = obj[k];
          else changed = true;
        }
        return out;
      };
      const next = { read: prune(prev.read), cleared: prune(prev.cleared), seen: prune(seen) };
      return changed ? next : prev;
    });
  }, [active]);

  useEffect(() => {
    saveJSON(key, state);
  }, [key, state]);

  const list = useMemo(
    () =>
      active
        .filter((a) => !state.cleared[a.id])
        .map((a) => ({
          ...a,
          title:
            a.bucket === 'expired'
              ? `${a.name} has expired`
              : a.days === 0
              ? `${a.name} expires today`
              : `${a.name} expires in ${a.days} day${a.days === 1 ? '' : 's'}`,
          message: `${a.brand} · ${daysLabel(a.days)}`,
          severity: BUCKETS[a.bucket].severity,
          timestamp: state.seen[a.id] || null,
          read: Boolean(state.read[a.id]),
        }))
        .sort((x, y) => BUCKETS[x.bucket].rank - BUCKETS[y.bucket].rank || x.days - y.days),
    [active, state]
  );

  const unreadCount = list.filter((n) => !n.read).length;
  const clearedCount = active.length - list.length;

  const markRead = useCallback((id) => setState((s) => (s.read[id] ? s : { ...s, read: { ...s.read, [id]: true } })), []);
  const markAllRead = useCallback(
    () => setState((s) => ({ ...s, read: { ...s.read, ...Object.fromEntries(active.map((a) => [a.id, true])) } })),
    [active]
  );
  const clearOne = useCallback((id) => setState((s) => ({ ...s, cleared: { ...s.cleared, [id]: true } })), []);
  const clearAll = useCallback(
    () => setState((s) => ({ ...s, cleared: { ...s.cleared, ...Object.fromEntries(active.map((a) => [a.id, true])) } })),
    [active]
  );
  const restoreCleared = useCallback(() => setState((s) => ({ ...s, cleared: {} })), []);

  return { list, unreadCount, clearedCount, markRead, markAllRead, clearOne, clearAll, restoreCleared };
}

