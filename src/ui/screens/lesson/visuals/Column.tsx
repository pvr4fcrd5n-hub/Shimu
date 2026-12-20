/**
 * A sum or a subtraction written the school way: one number under the other, a column for each
 * place value with its letter on top (C D U), a line, and the answer row.
 * `solved` (teach cards) also shows the answer and the little numbers of the work: the 1 carried
 * above a column (sums), or the crossed-out digit with its new value (subtractions).
 */
const PLACES = [
  { letter: 'U', name: 'unidades', soft: 'var(--c-sky-soft)', chip: 'var(--c-sky)', ink: 'var(--c-teal-ink)' },
  { letter: 'D', name: 'decenas', soft: 'var(--c-coral-soft)', chip: 'var(--c-peach)', ink: 'var(--c-coral-ink)' },
  { letter: 'C', name: 'centenas', soft: 'var(--c-leaf-soft)', chip: 'var(--c-mint)', ink: 'var(--c-moss-ink)' },
  { letter: 'UM', name: 'unidades de millar', soft: 'var(--c-honey-soft)', chip: 'var(--c-lemon)', ink: 'var(--c-honey-ink)' },
  { letter: 'DM', name: 'decenas de millar', soft: 'var(--c-lilac-soft)', chip: 'var(--c-lilac)', ink: 'var(--c-violet-ink)' },
];

/** The digits of `n` by column (index 0 = units); `null` where the number has no digit. */
function split(n: number, cols: number): (number | null)[] {
  const s = String(n);
  return Array.from({ length: cols }, (_, i) => (i < s.length ? Number(s[s.length - 1 - i]) : null));
}

interface Work {
  cols: number;
  a: (number | null)[];
  b: (number | null)[];
  result: (number | null)[];
  /** The little number written above column i (a carried 1, or the digit's new value). */
  marks: (string | null)[];
  /** Subtractions: the digit of the top number in column i is crossed out. */
  struck: boolean[];
}

export function columnWork(op: 'add' | 'sub', a0: number, b0: number): Work {
  const whole = (v: number): number => Math.max(0, Math.min(99999, Math.round(Number.isFinite(v) ? v : 0)));
  const a = whole(a0), b = whole(b0);
  const r = op === 'add' ? a + b : Math.max(0, a - b);
  const cols = Math.min(PLACES.length, Math.max(String(a).length, String(b).length, String(r).length));
  const A = split(a, cols), B = split(b, cols);
  const marks: (string | null)[] = Array.from({ length: cols }, () => null);
  const struck = Array.from({ length: cols }, () => false);
  if (op === 'add') {
    let carry = 0;
    for (let i = 0; i < cols; i++) {
      const sum = (A[i] ?? 0) + (B[i] ?? 0) + carry;
      carry = sum >= 10 ? 1 : 0;
      if (carry && i + 1 < cols) marks[i + 1] = '1';
    }
  } else if (a >= b) {
    let borrow = 0;
    for (let i = 0; i < cols; i++) {
      const had = A[i] ?? 0;
      let top = had - borrow;
      borrow = 0;
      if (top < (B[i] ?? 0)) { top += 10; borrow = 1; }
      if (top !== had && A[i] !== null) { marks[i] = String(top); struck[i] = true; }
    }
  }
  return { cols, a: A, b: B, result: split(r, cols), marks, struck };
}

/** The answer row while a child writes in it: one digit per box, the box in turn, and a tap to choose another. */
export interface ColumnEntryView {
  cells: (string | null)[];
  /** The box the next digit goes to; null when nothing more can be written. */
  cursor: number | null;
  onPick?: (i: number) => void;
  /** Answered right: the boxes turn green. */
  right?: boolean;
}

export function ColumnVisual({ op, a, b, solved, px, entry }: { op: 'add' | 'sub'; a: number; b: number; solved?: boolean; px: number; entry?: ColumnEntryView }) {
  const k = columnWork(op, a, b);
  const showMarks = !!solved && k.marks.some(m => m !== null);
  const cw = 38, rh = 40, headH = 24, markH = showMarks ? 22 : 0, opW = 30, pad = 12, gap = 12;
  const w = pad * 2 + opW + k.cols * cw;
  const yHead = pad;
  const yMark = yHead + headH + 2;
  const yA = yMark + markH + 2;
  const yB = yA + rh;
  const yLine = yB + rh + gap / 2;
  const yR = yLine + gap / 2;
  const h = yR + rh + pad;
  const cx = (i: number): number => pad + opW + (k.cols - 1 - i) * cw + cw / 2;
  const scale = Math.min((px * 1.25) / w, (px * 1.3) / h, 1.7);
  const sign = op === 'add' ? '+' : '−';
  const label = `${Math.round(a)} ${op === 'add' ? 'más' : 'menos'} ${Math.round(b)}${solved ? ` es igual a ${op === 'add' ? Math.round(a) + Math.round(b) : Math.max(0, Math.round(a) - Math.round(b))}` : ''}`;
  const columns = Array.from({ length: k.cols }, (_, i) => i);
  return (
    <svg class={`s-lv-col${entry ? ' is-entry' : ''}`} viewBox={`0 0 ${w} ${h}`} width={Math.round(w * scale)} height={Math.round(h * scale)} role={entry ? 'group' : 'img'} aria-label={label}>
      <rect x="2" y="2" width={w - 4} height={h - 4} rx="16" fill="var(--c-cloud)" stroke="var(--c-paper-line)" stroke-width="3" />
      {columns.map(i => {
        const p = PLACES[i];
        const x = cx(i);
        return (
          <g key={i}>
            {/* the column: a soft band from its letter down to the answer */}
            <rect x={x - cw / 2 + 2} y={yHead} width={cw - 4} height={yR + rh - yHead} rx="10" fill={p.soft} opacity="0.75" />
            <rect x={x - cw / 2 + 4} y={yHead + 2} width={cw - 8} height={headH - 4} rx="9" fill={p.chip} />
            <text class="s-lv-col__head" x={x} y={yHead + headH / 2 + 0.5} fill={p.ink} font-size={p.letter.length > 1 ? 12 : 14}>{p.letter}</text>
          </g>
        );
      })}
      {columns.map(i => {
        const x = cx(i);
        const da = k.a[i], db = k.b[i], dr = k.result[i];
        const mark = showMarks ? k.marks[i] : null;
        return (
          <g key={i}>
            {mark !== null && (op === 'add'
              ? (
                <g>
                  <circle cx={x} cy={yMark + markH / 2} r="9.5" fill="var(--c-cloud)" stroke="var(--c-coral-lip)" stroke-width="2" />
                  <text class="s-lv-col__mark" x={x} y={yMark + markH / 2 + 0.5} fill="var(--c-coral-ink)" font-size="14">{mark}</text>
                </g>
              )
              : <text class="s-lv-col__mark" x={x} y={yMark + markH / 2 + 0.5} fill="var(--c-coral-ink)" font-size="16">{mark}</text>)}
            {da !== null && <text class="s-lv-col__digit" x={x} y={yA + rh / 2 + 1} fill="var(--c-ink)" font-size="30" opacity={showMarks && k.struck[i] ? 0.45 : 1}>{da}</text>}
            {showMarks && k.struck[i] && (
              <line x1={x - 10} y1={yA + rh / 2 + 11} x2={x + 10} y2={yA + rh / 2 - 11} stroke="var(--c-coral-lip)" stroke-width="3" stroke-linecap="round" />
            )}
            {db !== null && <text class="s-lv-col__digit" x={x} y={yB + rh / 2 + 1} fill="var(--c-ink)" font-size="30">{db}</text>}
            {solved
              ? dr !== null && (
                <g>
                  <rect x={x - cw / 2 + 5} y={yR + 4} width={cw - 10} height={rh - 8} rx="9" fill="var(--c-cloud)" stroke="var(--c-moss)" stroke-width="2.5" />
                  <text class="s-lv-col__digit" x={x} y={yR + rh / 2 + 1} fill="var(--c-moss-ink)" font-size="28">{dr}</text>
                </g>
              )
              : entry
                ? <EntryBox i={i} x={x} y={yR} cw={cw} rh={rh} entry={entry} />
                : <rect x={x - cw / 2 + 5} y={yR + 4} width={cw - 10} height={rh - 8} rx="9" fill="var(--c-cloud)" stroke="var(--c-paper-lip)" stroke-width="2.5" stroke-dasharray="5 5" />}
          </g>
        );
      })}
      {/* the sign, in its own bead to the left of the second number */}
      <circle cx={pad + opW / 2} cy={yB + rh / 2 + 2} r="12.5" fill="var(--c-ink)" opacity="0.14" />
      <circle cx={pad + opW / 2} cy={yB + rh / 2} r="12.5" fill="var(--c-lemon)" stroke="var(--c-ink)" stroke-width="2.5" />
      <text class="s-lv-col__sign" x={pad + opW / 2} y={yB + rh / 2 + 0.5} fill="var(--c-ink)" font-size="20">{sign}</text>
      <line x1={pad + 3} y1={yLine} x2={w - pad - 1} y2={yLine} stroke="var(--c-ink)" stroke-width="4" stroke-linecap="round" />
    </svg>
  );
}

/** One box of the answer row in a question: its digit, the cursor, and a roomy place to tap. */
function EntryBox({ i, x, y, cw, rh, entry }: { i: number; x: number; y: number; cw: number; rh: number; entry: ColumnEntryView }) {
  const digit = entry.cells[i] ?? null;
  const active = entry.cursor === i;
  const pick = entry.onPick && entry.cursor !== null ? entry.onPick : null;
  const stroke = entry.right ? 'var(--c-moss)' : active ? 'var(--c-violet)' : 'var(--c-paper-lip)';
  return (
    <g class={`s-lv-col__box${active ? ' is-active' : ''}`}>
      <rect x={x - cw / 2 + 5} y={y + 4} width={cw - 10} height={rh - 8} rx="9"
        fill={active ? 'var(--c-lilac-soft)' : 'var(--c-cloud)'} stroke={stroke} stroke-width={active ? 3 : 2.5}
        stroke-dasharray={digit === null && !active ? '5 5' : undefined} />
      {digit !== null && <text class="s-lv-col__digit" x={x} y={y + rh / 2 + 1} fill={entry.right ? 'var(--c-moss-ink)' : 'var(--c-ink)'} font-size="28">{digit}</text>}
      {active && digit === null && <rect class="s-lv-col__caret" x={x - 1.5} y={y + 10} width="3" height={rh - 20} rx="1.5" fill="var(--c-violet)" />}
      {pick && (
        <rect class="s-lv-col__hit" x={x - cw / 2} y={y - 2} width={cw} height={rh + 8} fill="transparent" role="button" tabIndex={0}
          aria-label={`Casilla de ${PLACES[i]?.name ?? 'números'}`} onClick={() => pick(i)} />
      )}
    </g>
  );
}
