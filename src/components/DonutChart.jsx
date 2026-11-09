export default function DonutChart({ segments, total, label = 'Products' }) {
  const R = 62;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const summary = segments.map((s) => `${s.label}: ${s.value}`).join(', ');
  return (
    <svg viewBox="0 0 160 160" className="donut" role="img" aria-label={`Status chart. ${summary}. Total ${total}.`}>
      <circle cx="80" cy="80" r={R} className="donut-track" />
      {total > 0 &&
        segments.map((s) => {
          if (!s.value) return null;
          const len = (s.value / total) * C;
          const el = (
            <circle
              key={s.label}
              cx="80"
              cy="80"
              r={R}
              fill="none"
              strokeWidth="18"
              style={{ stroke: s.color }}
              strokeDasharray={`${len} ${C - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 80 80)"
            />
          );
          offset += len;
          return el;
        })}
      <text x="80" y="78" textAnchor="middle" className="donut-total">{total}</text>
      <text x="80" y="98" textAnchor="middle" className="donut-label">{label}</text>
    </svg>
  );
}

