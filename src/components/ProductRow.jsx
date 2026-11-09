import { describeDays } from '../utils/expiry.js';
import Icon from './Icon.jsx';

/** Compact clickable product line used in the dashboard lists. */
export default function ProductRow({ product, onView }) {
  return (
    <li>
      <button type="button" className="row-item" onClick={() => onView(product.id)}>
        <span className={`row-item__icon row-item__icon--${product.status}`}>
          <Icon name={product.category === 'Medicine' ? 'pill' : 'sparkle'} size={18} />
        </span>
        <span className="row-item__main">
          <strong>{product.name}</strong>
          <span>
            {product.brand} &middot; {product.category}
          </span>
        </span>
        <span className={`row-item__days row-item__days--${product.status}`}>{describeDays(product.daysRemaining)}</span>
      </button>
    </li>
  );
}

