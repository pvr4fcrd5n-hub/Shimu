/** A number line: ticks every `step`, labels, and an optional mark that hops onto its place. */
export function NumberLineVisual({ min, max, step, mark, px }: { min: number; max: number; step: number; mark?: number; px: number }) {
  const st = step > 0 ? step : 1;
  const lo = Math.min(min, max), hi = Math.max(min, max);
  const n = Math.min(20, Math.max(1, Math.round((hi - lo) / st)));
  const w = 340, x0 = 24, x1 = w - 24, y = 62;
  const xOf = (v: number) => x0 + ((v - lo) / (hi - lo || 1)) * (x1 - x0);
  const ticks = Array.from({ length: n + 1 }, (_, i) => lo + i * st).filter(v => v <= hi + 1e-9);
  const every = ticks.length > 11 ? 2 : 1;
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1)).replace('-', '−');
  const markX = typeof mark === 'number' ? xOf(Math.max(lo, Math.min(hi, mark))) : null;
  return (
    <svg class="s-lv-line" viewBox={`0 0 ${w} 104`} width={Math.round(px * 1.9)} height={Math.round(px * 1.9 * 104 / w)} role="img"
      aria-label={`Recta numérica de ${fmt(lo)} a ${fmt(hi)}${typeof mark === 'number' ? `, marca en ${fmt(mark)}` : ''}`}>
      <line x1={x0 - 10} y1={y} x2={x1 + 10} y2={y} stroke="var(--c-ink)" stroke-width="5" stroke-linecap="round" />
      {ticks.map((v, i) => {
        const x = xOf(v);
        const major = i % every === 0 || i === ticks.length - 1;
        return (
          <g key={i}>
            <line x1={x} y1={y - (major ? 11 : 7)} x2={x} y2={y + (major ? 11 : 7)} stroke="var(--c-ink)" stroke-width={major ? 4 : 3} stroke-linecap="round" />
            {major && (
              <text x={x} y={y + 32} text-anchor="middle" font-family="var(--font-display)" font-weight="700" font-size="17" fill="var(--c-ink)">{fmt(v)}</text>
            )}
          </g>
        );
      })}
      {markX !== null && (
        <g class="s-lv-line__mark" style={{ transformOrigin: `${markX}px ${y}px` }}>
          <path d={`M${markX},${y - 12} l-11,-16 a13,13 0 1,1 22,0 z`} fill="var(--c-berry)" stroke="var(--c-ink)" stroke-width="3" stroke-linejoin="round" />
          <circle cx={markX} cy={y - 36} r="4.5" fill="var(--c-cloud)" />
        </g>
      )}
    </svg>
  );
}
