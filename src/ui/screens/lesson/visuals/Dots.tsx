/** rows × cols beads: each row is one group on its own little string ("3 grupos de 4"). */
const ROW_FILLS = ['var(--c-coral)', 'var(--c-sky-lip)', 'var(--c-leaf)', 'var(--c-honey)'];

export function DotsVisual({ rows, cols, px }: { rows: number; cols: number; px: number }) {
  const r = Math.max(1, Math.min(12, Math.round(rows)));
  const c = Math.max(1, Math.min(12, Math.round(cols)));
  const cell = 30, padX = 18, padY = 14;
  const w = padX * 2 + c * cell, h = padY * 2 + r * cell;
  // keep beads a readable size: the picture's width follows the number of columns
  const scale = Math.min(px * 1.5 / w, px * 1.15 / h, 1.6);
  return (
    <svg class="s-lv-dots" viewBox={`0 0 ${w} ${h}`} width={Math.round(w * scale)} height={Math.round(h * scale)} role="img" aria-label={`${r} ${r === 1 ? 'grupo' : 'grupos'} de ${c}`}>
      <rect x="2" y="2" width={w - 4} height={h - 4} rx="16" fill="var(--c-cloud)" stroke="var(--c-paper-line)" stroke-width="3" />
      {Array.from({ length: r }, (_, i) => {
        const y = padY + i * cell + cell / 2;
        return (
          <g key={i}>
            <line x1={padX - 6} y1={y} x2={w - padX + 6} y2={y} stroke="var(--c-paper-lip)" stroke-width="3" stroke-linecap="round" />
            {Array.from({ length: c }, (_, j) => {
              const x = padX + j * cell + cell / 2;
              return (
                <g key={j}>
                  <circle cx={x} cy={y + 2} r="11" fill="var(--c-ink)" opacity="0.14" />
                  <circle cx={x} cy={y} r="11" fill={ROW_FILLS[i % ROW_FILLS.length]} stroke="var(--c-ink)" stroke-width="2.5" />
                  <circle cx={x - 3.5} cy={y - 3.5} r="3" fill="var(--c-cloud)" opacity="0.8" />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
