import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import DonutChart from '../components/DonutChart.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { CATEGORIES, countByStatus, daysLabel, formatDate, LOW_STOCK_LIMIT } from '../utils/expiry.js';

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

function StatCard({ href, tone, icon, label, value, hint }) {
  return (
    <a className={`stat stat-${tone}`} href={href}>
      <span className="stat-icon"><Icon name={icon} size={24} /></span>
      <span className="stat-body">
        <span className="stat-label">{label}</span>
        <span className="stat-value">{value}</span>
        <span className="stat-hint">{hint}</span>
      </span>
    </a>
  );
}

function ProductRow({ p, onView, right }) {
  return (
    <li>
      <button className="list-row" onClick={() => onView(p)}>
        <span className={`cat-chip cat-${p.category.toLowerCase()}`}>
          <Icon name={p.category === 'Medicine' ? 'pill' : 'sparkle'} size={18} />
        </span>
        <span className="list-main">
          <strong>{p.name}</strong>
          <small>{p.brand} · {p.category}</small>
        </span>
        <span className="list-side">{right}</span>
      </button>
    </li>
  );
}

export default function Dashboard({ items, onAdd, onView }) {
  const stats = useMemo(() => {
    const counts = countByStatus(items);
    const upcoming = items.filter((p) => p.days >= 0).sort((a, b) => a.days - b.days).slice(0, 6);
    const recent = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
    const lowStock = items.filter((p) => p.lowStock).sort((a, b) => a.quantity - b.quantity).slice(0, 5);
    const lowStockTotal = items.filter((p) => p.lowStock).length;
    const categories = CATEGORIES.map((c) => {
      const list = items.filter((p) => p.category === c);
      return { name: c, total: list.length, ...countByStatus(list) };
    });
    const outlook = [
      { label: 'Expired', value: items.filter((p) => p.days < 0).length, color: 'var(--exp-solid)' },
      { label: '0–7 days', value: items.filter((p) => p.days >= 0 && p.days <= 7).length, color: 'var(--exp-solid)' },
      { label: '8–15 days', value: items.filter((p) => p.days >= 8 && p.days <= 15).length, color: 'var(--soon-solid)' },
      { label: '16–30 days', value: items.filter((p) => p.days >= 16 && p.days <= 30).length, color: 'var(--soon-solid)' },
      { label: 'Over 30 days', value: items.filter((p) => p.days > 30).length, color: 'var(--safe-solid)' },
    ];
    return { counts, upcoming, recent, lowStock, lowStockTotal, categories, outlook };
  }, [items]);

  const total = items.length;
  const { counts } = stats;

  if (total === 0) {
    return (
      <div className="card">
        <EmptyState
          icon="box"
          title="No products added yet."
        >
          <button className="btn btn-primary" onClick={onAdd}><Icon name="plus" size={18} /> Add Product</button>
        </EmptyState>
      </div>
    );
  }

  const maxOutlook = Math.max(1, ...stats.outlook.map((o) => o.value));

  return (
    <div className="stack">
      <section className="banner">
        <div>
          <h2>{counts.expired > 0 ? `${counts.expired} product${counts.expired === 1 ? ' has' : 's have'} expired` : counts.soon > 0 ? `${counts.soon} product${counts.soon === 1 ? ' is' : 's are'} expiring soon` : 'Everything looks safe'}</h2>
          <p>
            {counts.expired > 0 || counts.soon > 0
              ? 'Review them now and remove or replace anything past its date.'
              : 'No products are expired or close to expiring.'}
          </p>
        </div>
        <button className="btn btn-light" onClick={onAdd}><Icon name="plus" size={18} /> Add Product</button>
      </section>

      <section className="grid-4" aria-label="Summary">
        <StatCard href="#/products" tone="primary" icon="box" label="Total Products" value={total} hint="All tracked items" />
        <StatCard href="#/products?status=safe" tone="safe" icon="shield" label="Safe Products" value={counts.safe} hint="More than 30 days left" />
        <StatCard href="#/products?status=soon" tone="soon" icon="clock" label="Expiring Soon" value={counts.soon} hint="Within 30 days" />
        <StatCard href="#/products?status=expired" tone="expired" icon="alert" label="Expired Products" value={counts.expired} hint="Past expiry date" />
      </section>

      <section className="grid-2">
        <div className="card">
          <h3 className="card-title">Expiry status overview</h3>
          <div className="donut-wrap">
            <DonutChart
              total={total}
              segments={[
                { label: 'Safe', value: counts.safe, color: 'var(--safe-solid)' },
                { label: 'Expiring Soon', value: counts.soon, color: 'var(--soon-solid)' },
                { label: 'Expired', value: counts.expired, color: 'var(--exp-solid)' },
              ]}
            />
            <ul className="legend">
              {[['Safe', counts.safe, 'safe'], ['Expiring Soon', counts.soon, 'soon'], ['Expired', counts.expired, 'exp']].map(([label, value, color]) => (
                <li key={label}>
                  <span className="swatch" style={{ background: `var(--${color}-solid)` }} />
                  <span className="legend-label">{label}</span>
                  <strong>{value}</strong>
                  <span className="legend-pct">{pct(value, total)}%</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">Expiry outlook</h3>
          <ul className="bars">
            {stats.outlook.map((o) => (
              <li key={o.label}>
                <span className="bar-label">{o.label}</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${(o.value / maxOutlook) * 100}%`, background: o.color }} />
                </span>
                <strong className="bar-value">{o.value}</strong>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card">
        <h3 className="card-title">Category statistics</h3>
        <div className="cat-grid">
          {stats.categories.map((c) => (
            <div key={c.name} className="cat-stat">
              <div className="cat-head">
                <span className={`cat-chip cat-${c.name.toLowerCase()}`}><Icon name={c.name === 'Medicine' ? 'pill' : 'sparkle'} size={18} /></span>
                <strong>{c.name}</strong>
                <span className="cat-total">{c.total} product{c.total === 1 ? '' : 's'}</span>
              </div>
              <div className="stacked" role="img" aria-label={`${c.name}: ${c.safe} safe, ${c.soon} expiring soon, ${c.expired} expired`}>
                {c.total === 0 ? <span className="stacked-empty" /> : (
                  <>
                    <span style={{ width: `${pct(c.safe, c.total)}%`, background: 'var(--safe-solid)' }} />
                    <span style={{ width: `${pct(c.soon, c.total)}%`, background: 'var(--soon-solid)' }} />
                    <span style={{ width: `${pct(c.expired, c.total)}%`, background: 'var(--exp-solid)' }} />
                  </>
                )}
              </div>
              <div className="cat-counts">
                <span className="t-safe">Safe {c.safe}</span>
                <span className="t-soon">Soon {c.soon}</span>
                <span className="t-exp">Expired {c.expired}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid-3">
        <div className="card">
          <h3 className="card-title">Upcoming expiries</h3>
          {stats.upcoming.length === 0 ? (
            <p className="muted">No upcoming expiries.</p>
          ) : (
            <ul className="list">
              {stats.upcoming.map((p) => (
                <ProductRow key={p.id} p={p} onView={onView} right={<><StatusBadge status={p.status} /><small>{daysLabel(p.days)}</small></>} />
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h3 className="card-title">Recently added</h3>
          <ul className="list">
            {stats.recent.map((p) => (
              <ProductRow key={p.id} p={p} onView={onView} right={<><small>Expires</small><strong>{formatDate(p.expiryDate)}</strong></>} />
            ))}
          </ul>
        </div>
        <div className="card">
          <h3 className="card-title">Low stock <span className="count-pill">{stats.lowStockTotal}</span></h3>
          {stats.lowStock.length === 0 ? (
            <p className="muted">No items at or below {LOW_STOCK_LIMIT} units.</p>
          ) : (
            <ul className="list">
              {stats.lowStock.map((p) => (
                <ProductRow key={p.id} p={p} onView={onView} right={<strong className="t-soon">{p.quantity} left</strong>} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
