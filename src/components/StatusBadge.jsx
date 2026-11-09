import { STATUS_META } from '../utils/expiry.js';

export default function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      <span className="badge-dot" aria-hidden="true" />
      {STATUS_META[status].label}
    </span>
  );
}

