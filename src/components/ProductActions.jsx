import Icon from './Icon.jsx';

export default function ProductActions({ product, onView, onEdit, onDelete }) {
  return (
    <div className="row-actions">
      <button className="icon-btn sm" onClick={() => onView(product)} aria-label={`View ${product.name}`} title="View">
        <Icon name="eye" size={18} />
      </button>
      <button className="icon-btn sm" onClick={() => onEdit(product)} aria-label={`Edit ${product.name}`} title="Edit">
        <Icon name="edit" size={18} />
      </button>
      <button className="icon-btn sm danger" onClick={() => onDelete(product)} aria-label={`Delete ${product.name}`} title="Delete">
        <Icon name="trash" size={18} />
      </button>
    </div>
  );
}

