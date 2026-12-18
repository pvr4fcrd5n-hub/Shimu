/** A fraction picture: a pie, a bar or a square cut into equal parts, some of them coloured. */
export function FractionVisual({ shape, parts, filled, px }: { shape: 'circle' | 'bar' | 'square'; parts: number; filled: number; px: number }) {
  const n = Math.max(1, Math.min(12, Math.round(parts)));
  const f = Math.max(0, Math.min(n, Math.round(filled)));
  const label = `${f} de ${n} partes pintadas`;
  const on = 'var(--c-coral)', off = 'var(--c-cloud)', ink = 'var(--c-ink)';
  if (shape === 'circle') {
    const r = 86, c = 100;
    const wedge = (i: number) => {
      if (n === 1) return null;
      const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      return `M${c},${c} L${c + r * Math.cos(a0)},${c + r * Math.sin(a0)} A${r},${r} 0 ${large} 1 ${c + r * Math.cos(a1)},${c + r * Math.sin(a1)} Z`;
    };
    return (
      <svg class="s-lv-frac" viewBox="0 0 200 206" width={px} height={px * 1.03} role="img" aria-label={label}>
        <circle cx={c} cy={c + 6} r={r} fill="var(--c-paper-lip)" />
        {n === 1
          ? <circle cx={c} cy={c} r={r} fill={f ? on : off} stroke={ink} stroke-width="5" />
          : Array.from({ length: n }, (_, i) => <path key={i} d={wedge(i)!} fill={i < f ? on : off} stroke={ink} stroke-width="4.5" stroke-linejoin="round" />)}
        <circle cx={c} cy={c} r={r} fill="none" stroke={ink} stroke-width="5" />
      </svg>
    );
  }
  if (shape === 'bar') {
    const w = 260, h = 70, x0 = 10, y0 = 10, cw = w / n;
    return (
      <svg class="s-lv-frac" viewBox="0 0 280 96" width={px * 1.4} height={px * 0.48} role="img" aria-label={label}>
        <rect x={x0} y={y0 + 6} width={w} height={h} rx="14" fill="var(--c-paper-lip)" />
        <clipPath id={`fb${n}-${f}`}><rect x={x0} y={y0} width={w} height={h} rx="14" /></clipPath>
        <g clip-path={`url(#fb${n}-${f})`}>
          {Array.from({ length: n }, (_, i) => <rect key={i} x={x0 + i * cw} y={y0} width={cw} height={h} fill={i < f ? on : off} />)}
          {Array.from({ length: n - 1 }, (_, i) => <line key={i} x1={x0 + (i + 1) * cw} y1={y0} x2={x0 + (i + 1) * cw} y2={y0 + h} stroke={ink} stroke-width="4" />)}
        </g>
        <rect x={x0} y={y0} width={w} height={h} rx="14" fill="none" stroke={ink} stroke-width="5" />
      </svg>
    );
  }
  // square: the most even grid of rows × cols for n parts
  let rows = 1;
  for (let r = Math.floor(Math.sqrt(n)); r >= 1; r--) if (n % r === 0) { rows = r; break; }
  const cols = n / rows, s = 172, x0 = 14, y0 = 10, cw = s / cols, ch = s / rows;
  return (
    <svg class="s-lv-frac" viewBox="0 0 200 198" width={px} height={px * 0.99} role="img" aria-label={label}>
      <rect x={x0} y={y0 + 6} width={s} height={s} rx="16" fill="var(--c-paper-lip)" />
      <clipPath id={`fs${n}-${f}`}><rect x={x0} y={y0} width={s} height={s} rx="16" /></clipPath>
      <g clip-path={`url(#fs${n}-${f})`}>
        {Array.from({ length: n }, (_, i) => (
          <rect key={i} x={x0 + (i % cols) * cw} y={y0 + Math.floor(i / cols) * ch} width={cw} height={ch} fill={i < f ? on : off} />
        ))}
        {Array.from({ length: cols - 1 }, (_, i) => <line key={'c' + i} x1={x0 + (i + 1) * cw} y1={y0} x2={x0 + (i + 1) * cw} y2={y0 + s} stroke={ink} stroke-width="4" />)}
        {Array.from({ length: rows - 1 }, (_, i) => <line key={'r' + i} x1={x0} y1={y0 + (i + 1) * ch} x2={x0 + s} y2={y0 + (i + 1) * ch} stroke={ink} stroke-width="4" />)}
      </g>
      <rect x={x0} y={y0} width={s} height={s} rx="16" fill="none" stroke={ink} stroke-width="5" />
    </svg>
  );
}
