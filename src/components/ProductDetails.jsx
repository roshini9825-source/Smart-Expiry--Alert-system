import Modal from './Modal.jsx';
import Icon from './Icon.jsx';
import StatusBadge from './StatusBadge.jsx';
import { daysLabel, formatDate, LOW_STOCK_LIMIT } from '../utils/expiry.js';

export default function ProductDetails({ product, onClose, onEdit, onDelete }) {
  const p = product;
  const rows = [
    ['Product name', p.name],
    ['Brand', p.brand],
    ['Category', p.category],
    ['Quantity', p.quantity],
    ['Manufacturing date', formatDate(p.manufacturingDate)],
    ['Expiry date', formatDate(p.expiryDate)],
  ];
  return (
    <Modal title="Product Details" onClose={onClose}>
      <div className="modal-body">
        <div className={`detail-hero hero-${p.status}`}>
          <div>
            <span className="detail-days">{p.days < 0 ? Math.abs(p.days) : p.days}</span>
            <span className="detail-unit">{p.days < 0 ? 'days overdue' : p.days === 1 ? 'day left' : 'days left'}</span>
          </div>
          <div className="detail-hero-side">
            <StatusBadge status={p.status} />
            <span>{daysLabel(p.days)}</span>
          </div>
        </div>
        {p.isSample && <p className="sample-notice">Demo sample product</p>}
        <dl className="detail-list">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          <div>
            <dt>Current status</dt>
            <dd><StatusBadge status={p.status} /></dd>
          </div>
        </dl>
        {p.lowStock && (
          <p className="notice notice-warn">
            <Icon name="stack" size={18} /> Low stock – {p.quantity} left (limit: {LOW_STOCK_LIMIT} or fewer).
          </p>
        )}
      </div>
      <div className="modal-foot">
        <button className="btn btn-danger-outline" onClick={onDelete}>
          <Icon name="trash" size={18} /> Delete
        </button>
        <button className="btn btn-primary" onClick={onEdit} data-autofocus>
          <Icon name="edit" size={18} /> Edit
        </button>
      </div>
    </Modal>
  );
}

