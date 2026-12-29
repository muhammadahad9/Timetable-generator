import './StatCard.css';

export default function StatCard({ label, value, hint, tone = 'default', children }) {
  return (
    <div className={`stat-card tone-${tone}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {hint && <span className="stat-hint">{hint}</span>}
      {children}
    </div>
  );
}

/** Circular gauge for the 0-100 quality score. */
export function ScoreRing({ value, size = 92 }) {
  const r = size / 2 - 8;
  const c = 2 * Math.PI * r;
  const colour = value >= 80 ? 'var(--ok)' : value >= 50 ? 'var(--warn)' : 'var(--danger)';
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="score-ring" role="img" aria-label={`Quality ${value}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef0f4" strokeWidth="8" />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth="8" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize="20" fontWeight="600" fill="var(--text)">{value}</text>
    </svg>
  );
}

/** Simple horizontal bar list: items = [{ label, value, sub? }] */
export function BarList({ items, max, tone = 'primary', format = (v) => v }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="bar-list">
      {items.map((i) => (
        <li key={i.label}>
          <span className="bar-label">{i.label}</span>
          <span className="bar-track"><span className={`bar-fill ${tone}`} style={{ width: `${Math.min(100, (i.value / top) * 100)}%` }} /></span>
          <span className="bar-value">{format(i.value)}{i.sub && <small> {i.sub}</small>}</span>
        </li>
      ))}
    </ul>
  );
}
