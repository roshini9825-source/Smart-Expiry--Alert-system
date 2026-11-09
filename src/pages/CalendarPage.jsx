import { useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { toISODate, daysLabel } from '../utils/expiry.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPage({ items, now, onView }) {
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const todayISO = toISODate(now);

  const byDate = useMemo(() => {
    const map = {};
    for (const p of items) (map[p.expiryDate] ||= []).push(p);
    return map;
  }, [items]);

  const cells = useMemo(() => {
    const lead = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    const out = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= count; d += 1) out.push(toISODate(new Date(year, month, d)));
    while (out.length % 7) out.push(null);
    return out;
  }, [year, month]);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthTotal = Object.entries(byDate)
    .filter(([d]) => d.startsWith(monthPrefix))
    .reduce((sum, [, list]) => sum + list.length, 0);

  const selectedItems = selected ? byDate[selected] || [] : [];
  const shift = (n) => {
    setCursor(new Date(year, month + n, 1));
    setSelected(null);
  };

  return (
    <div className="stack">
      <div className="card toolbar between">
        <div className="btn-row">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month"><Icon name="chevronL" /></button>
          <h2 className="cal-title" aria-live="polite">
            {cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          </h2>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month"><Icon name="chevronR" /></button>
        </div>
        <div className="btn-row">
          <span className="muted">{monthTotal} expiring this month</span>
          <button className="btn btn-ghost" onClick={() => { setCursor(new Date(now.getFullYear(), now.getMonth(), 1)); setSelected(null); }}>
            Today
          </button>
        </div>
      </div>

      <div className="card cal">
        <div className="cal-grid cal-head" aria-hidden="true">
          {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
        </div>
        <div className="cal-grid">
          {cells.map((iso, i) => {
            if (!iso) return <span key={`b${i}`} className="cal-cell blank" />;
            const list = byDate[iso] || [];
            const day = Number(iso.slice(8));
            const worst = list.some((p) => p.status === 'expired') ? 'expired' : list.some((p) => p.status === 'soon') ? 'soon' : list.length ? 'safe' : '';
            return (
              <button
                key={iso}
                className={`cal-cell ${iso === todayISO ? 'is-today' : ''} ${selected === iso ? 'is-selected' : ''} ${worst ? `has-${worst}` : ''}`}
                onClick={() => setSelected(iso)}
                aria-label={`${iso}, ${list.length} product${list.length === 1 ? '' : 's'} expiring${iso === todayISO ? ', today' : ''}`}
                aria-pressed={selected === iso}
              >
                <span className="cal-day">{day}</span>
                {list.length > 0 && <span className={`cal-count cal-count-${worst}`}>{list.length}</span>}
              </button>
            );
          })}
        </div>
        <div className="cal-legend">
          <span><i className="swatch" style={{ background: 'var(--safe-solid)' }} /> Safe</span>
          <span><i className="swatch" style={{ background: 'var(--soon-solid)' }} /> Expiring soon</span>
          <span><i className="swatch" style={{ background: 'var(--exp-solid)' }} /> Expired</span>
        </div>
      </div>

      {selected && (
        <div className="card">
          <h3 className="card-title">
            {new Date(`${selected}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </h3>
          {selectedItems.length === 0 ? (
            <p className="muted">No products expire on this date.</p>
          ) : (
            <ul className="list">
              {selectedItems.map((p) => (
                <li key={p.id}>
                  <button className="list-row" onClick={() => onView(p)}>
                    <span className="list-main">
                      <strong>{p.name}</strong>
                      <small>
                        {p.brand} · {p.category} · Qty {p.quantity}
                        {p.isSample && <span className="sample-label">Sample</span>}
                      </small>
                    </span>
                    <span className="list-side"><StatusBadge status={p.status} /><small>{daysLabel(p.days)}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

