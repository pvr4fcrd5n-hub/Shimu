/** A friendly round clock: thick rim, numbers 1-12, chunky hands, a berry centre. */
export function ClockVisual({ h, m, px }: { h: number; m: number; px: number }) {
  const hh = ((Math.round(h) % 12) + 12) % 12;
  const mm = Math.max(0, Math.min(59, Math.round(m)));
  const hourA = (hh + mm / 60) * 30;
  const minA = mm * 6;
  const small = px < 90;
  return (
    <svg class="s-lv-clock" viewBox="0 0 200 200" width={px} height={px} role="img" aria-label={`Un reloj que marca las ${h}:${mm < 10 ? '0' : ''}${mm}`}>
      <circle cx="100" cy="106" r="92" fill="var(--c-honey-lip)" />
      <circle cx="100" cy="100" r="92" fill="var(--c-honey)" />
      <circle cx="100" cy="100" r="80" fill="var(--c-cloud)" />
      <circle cx="100" cy="100" r="80" fill="none" stroke="var(--c-paper-line)" stroke-width="3" />
      {Array.from({ length: 60 }, (_, i) => {
        if (i % 5 === 0) return null;
        const a = (i * 6 * Math.PI) / 180;
        return <circle key={i} cx={100 + Math.sin(a) * 72} cy={100 - Math.cos(a) * 72} r="1.6" fill="var(--c-ink-3)" />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const n = i + 1;
        const a = (n * 30 * Math.PI) / 180;
        const r = small ? 60 : 62;
        return (
          <text key={n} x={100 + Math.sin(a) * r} y={100 - Math.cos(a) * r} text-anchor="middle" dominant-baseline="central"
            font-family="var(--font-display)" font-weight="700" font-size={small ? 22 : 19} fill="var(--c-ink)">{n}</text>
        );
      })}
      <g transform={`rotate(${hourA} 100 100)`}>
        <line x1="100" y1="108" x2="100" y2="58" stroke="var(--c-ink)" stroke-width="11" stroke-linecap="round" />
      </g>
      <g transform={`rotate(${minA} 100 100)`}>
        <line x1="100" y1="110" x2="100" y2="34" stroke="var(--c-berry)" stroke-width="7" stroke-linecap="round" />
      </g>
      <circle cx="100" cy="100" r="9" fill="var(--c-berry)" />
      <circle cx="100" cy="100" r="3.5" fill="var(--c-cloud)" />
    </svg>
  );
}
