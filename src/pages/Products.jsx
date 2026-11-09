import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ProductActions from '../components/ProductActions.jsx';
import { CATEGORIES, countByStatus, daysLabel, filterAndSort, formatDate, LOW_STOCK_LIMIT } from '../utils/expiry.js';

const STATUS_TABS = [
  ['all', 'All'],
  ['safe', 'Safe'],
  ['soon', 'Expiring Soon'],
  ['expired', 'Expired'],
];

function Qty({ p }) {
  return (
    <span className="qty">
      {p.quantity}
      {p.lowStock && <span className="chip-low" title={`Low stock (${LOW_STOCK_LIMIT} or fewer)`}>Low</span>}
    </span>
  );
}

export default function Products({ items, initialStatus, onAdd, onView, onEdit, onDelete, onExport, onLoadSamples }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState(initialStatus || 'all');
  const [sort, setSort] = useState('nearest');

  useEffect(() => {
    setStatus(['safe', 'soon', 'expired'].includes(initialStatus) ? initialStatus : 'all');
  }, [initialStatus]);

  const counts = useMemo(() => countByStatus(items), [items]);
  const list = useMemo(() => filterAndSort(items, { search, category, status, sort }), [items, search, category, status, sort]);
  const filtersActive = search || category !== 'all' || status !== 'all';
  const clearFilters = () => {
    setSearch('');
    setCategory('all');
    setStatus('all');
  };

  if (items.length === 0) {
    return (
      <div className="card">
        <EmptyState icon="box" title="No products yet" text="Start by adding a medicine or cosmetic, or load sample data to try the app.">
          
        </EmptyState>
      </div>
    );
  }

  const tabCount = { all: items.length, ...counts };

  return (
    <div className="stack">
      <div className="card toolbar">
        <div className="search">
          <Icon name="search" size={18} />
          <input
            type="search"
            className="input"
            placeholder="Search by product name or brand"
            aria-label="Search products by name or brand"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <label className="select-wrap">
          <span className="sr-only">Category</span>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="select-wrap">
          <span className="sr-only">Sort</span>
          <select className="input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
            <option value="nearest">Nearest expiry first</option>
            <option value="farthest">Farthest expiry first</option>
            <option value="name">Name (A–Z)</option>
            <option value="quantity">Lowest quantity</option>
          </select>
        </label>
        <button className="btn btn-ghost" onClick={() => onExport(list)} disabled={list.length === 0} title="Exports the products currently shown">
          <Icon name="download" size={18} /> <span>Export CSV</span>
        </button>
      </div>

      <div className="tabs" role="group" aria-label="Filter by expiry status">
        {STATUS_TABS.map(([key, label]) => (
          <button key={key} className={`tab ${status === key ? 'active' : ''}`} aria-pressed={status === key} onClick={() => setStatus(key)}>
            {label} <span className="tab-count">{tabCount[key]}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="card">
          <EmptyState icon="search" title="No matching products" text="Try a different search or clear your filters.">
            {filtersActive && <button className="btn btn-primary" onClick={clearFilters}>Clear filters</button>}
          </EmptyState>
        </div>
      ) : (
        <>
          <p className="result-count" aria-live="polite">Showing {list.length} of {items.length} product{items.length === 1 ? '' : 's'}</p>

          <div className="card table-card">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Category</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Expiry date</th>
                  <th scope="col">Days remaining</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <button className="link-btn" onClick={() => onView(p)}>
                        <strong>{p.name}</strong>
                        <small>{p.brand}{p.isSample && <span className="sample-label">Sample</span>}</small>
                      </button>
                    </td>
                    <td>{p.category}</td>
                    <td><Qty p={p} /></td>
                    <td>{formatDate(p.expiryDate)}</td>
                    <td><span className={`days days-${p.status}`}>{daysLabel(p.days)}</span></td>
                    <td><StatusBadge status={p.status} /></td>
                    <td><ProductActions product={p} onView={onView} onEdit={onEdit} onDelete={onDelete} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="card-list">
            {list.map((p) => (
              <li key={p.id} className="card product-card">
                <button className="link-btn" onClick={() => onView(p)}>
                  <strong>{p.name}</strong>
                  <small>{p.brand} · {p.category}{p.isSample && <span className="sample-label">Sample</span>}</small>
                </button>
                <div className="product-card-meta">
                  <StatusBadge status={p.status} />
                  <span className={`days days-${p.status}`}>{daysLabel(p.days)}</span>
                </div>
                <div className="product-card-meta">
                  <span>Expires {formatDate(p.expiryDate)}</span>
                  <Qty p={p} />
                </div>
                <ProductActions product={p} onView={onView} onEdit={onEdit} onDelete={onDelete} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

