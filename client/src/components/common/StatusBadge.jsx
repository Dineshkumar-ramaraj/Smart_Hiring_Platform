export default function StatusBadge({ label, status }) {
  const isUp = status === 'up' || status === 'ok';
  const isDegraded = status === 'degraded';

  const badgeStyle = isUp
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : isDegraded
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-rose-50 text-rose-700 border-rose-200';

  const dotStyle = isUp
    ? 'bg-emerald-500'
    : isDegraded
      ? 'bg-amber-500'
      : 'bg-rose-500';

  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${badgeStyle}`}>
      <span className={`h-2 w-2 rounded-full ${dotStyle}`} />
      <span>{label}:</span>
      <span className="uppercase">{status || 'unknown'}</span>
    </span>
  );
}
