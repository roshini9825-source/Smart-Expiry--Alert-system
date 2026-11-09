import { describeDays, formatDate } from './expiry.js';

export const BUCKETS = Object.freeze({
  EXPIRED: 'expired',
  WEEK: 'd7',
  FORTNIGHT: 'd15',
  MONTH: 'd30',
});

export const BUCKET_META = {
  expired: { title: 'Product expired', short: 'Expired', rank: 0 },
  d7: { title: 'Expires within 7 days', short: '7 days', rank: 1 },
  d15: { title: 'Expires within 15 days', short: '15 days', rank: 2 },
  d30: { title: 'Expires within 30 days', short: '30 days', rank: 3 },
};

/** Which alert tier a product falls in. Null when it is more than 30 days away. */
export function getBucket(days) {
  if (days < 0) return BUCKETS.EXPIRED;
  if (days <= 7) return BUCKETS.WEEK;
  if (days <= 15) return BUCKETS.FORTNIGHT;
  if (days <= 30) return BUCKETS.MONTH;
  return null;
}

/**
 * One alert per product, in its current tier. The id includes the tier and the
 * expiry date, so when a product moves to a more urgent tier (or its expiry is
 * edited) a brand-new, unread alert is raised instead of an old one being reused.
 */
export function buildCandidates(products) {
  return products
    .map((p) => {
      const bucket = getBucket(p.daysRemaining);
      if (!bucket) return null;
      return {
        id: `${p.id}|${bucket}|${p.expiryDate}`,
        productId: p.id,
        bucket,
        title: BUCKET_META[bucket].title,
        message: `${p.name} (${p.brand}) - ${describeDays(p.daysRemaining)}, expiry ${formatDate(p.expiryDate)}`,
        daysRemaining: p.daysRemaining,
      };
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        BUCKET_META[a.bucket].rank - BUCKET_META[b.bucket].rank || a.daysRemaining - b.daysRemaining,
    );
}

