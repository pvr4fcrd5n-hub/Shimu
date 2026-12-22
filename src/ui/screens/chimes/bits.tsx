/** Small pieces of Cristales que cantan: a drawn crystal, the flags, the words of a song, and the keys and names over the picture. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { SongNote } from '../../../data/songs';
import { CRYSTALS, LETTERS } from '../../../data/chimes';
import { noteName } from '../../../data/songs';
import { useApp } from '../../app/context';
import { Icon, cx } from '../../kit';
import type { Free } from '../cuarzo/parts';

export type Names = 'num' | 'do' | 'abc';
export const nameOf = (n: number, names: Names): string => (names === 'num' ? `${n}` : names === 'do' ? noteName(n) : LETTERS[n - 1]!);
export const hue = (n: number): Record<string, string> => ({ '--c': CRYSTALS[n - 1]![0], '--p': CRYSTALS[n - 1]![1] });

/** A crystal cut in facets, in a golden ring: height `h` of a 40-wide column of 100, standing at `x`. */
export function Gem({ n, x, h, w = 22 }: { n: number; x: number; h: number; w?: number }) {
  const [c, p] = CRYSTALS[n - 1]!, b = 90, t = b - h, s = t + w * 0.72, r = w / 2;
  return (
    <g>
      <ellipse cx={x} cy={b + 2} rx={r * 1.34} ry={5.4} fill="#e9a93a" /><ellipse cx={x} cy={b} rx={r * 1.34} ry={5} fill="#ffd977" />
      <path d={`M${x - r} ${s}L${x - r * 0.82} ${b}Q${x} ${b + 4} ${x + r * 0.82} ${b}L${x + r} ${s}L${x} ${t}Z`} fill={p} stroke={c} stroke-width="2.4" stroke-linejoin="round" />
      <path d={`M${x - r} ${s}L${x - r * 0.82} ${b}Q${x - r * 0.5} ${b + 2} ${x - r * 0.24} ${b + 2.4}L${x - r * 0.3} ${s + 4}Z`} fill={c} opacity="0.62" />
      <path d={`M${x + r * 0.34} ${s + 3}L${x + r} ${s}L${x + r * 0.82} ${b}Q${x + r * 0.6} ${b + 1.6} ${x + r * 0.36} ${b + 2.4}Z`} fill={c} opacity="0.24" />
      <path d={`M${x} ${t + 3}L${x - r * 0.3} ${s + 4}L${x + r * 0.34} ${s + 3}Z`} fill="#fff" opacity="0.75" />
    </g>
  );
}

const STAR = 'M0-9.6L2.9-3.4 9.6-2.6 4.7 2 6 8.6 0 5.3-6 8.6-4.7 2-9.6-2.6-2.9-3.4Z';
/** What each of the three games looks like. */
export function GameArt({ game }: { game: 'songs' | 'echo' | 'free' }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {game === 'songs' && <><Gem n={1} x={22} h={64} /><Gem n={3} x={50} h={52} /><Gem n={5} x={78} h={40} /><path d="M28 18Q40-2 51 20" fill="none" stroke="#f3ae2d" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 7" /><g transform="translate(52 27) rotate(-8) scale(1.35)"><path d={STAR} fill="#ffd34d" stroke="#e79a1c" stroke-width="2" stroke-linejoin="round" /></g></>}
      {game === 'echo' && <><Gem n={6} x={24} h={56} w={25} /><Gem n={8} x={76} h={46} w={25} />{[0, 1, 2].map(i => <path key={i} d={`M${40 + i * 7} ${46 - i * 6}Q${46 + i * 8.4} 56 ${40 + i * 7} ${66 + i * 6}`} fill="none" stroke="#8357da" stroke-width="4.4" stroke-linecap="round" opacity={0.95 - i * 0.27} />)}</>}
      {game === 'free' && <><Gem n={2} x={20} h={58} /><Gem n={4} x={45} h={50} /><Gem n={7} x={70} h={42} /><g fill="#8357da"><path d="M60 14l18-5v21h-4V17l-10 3v14h-4z" /><ellipse cx="60" cy="35" rx="6" ry="4.6" transform="rotate(-18 60 35)" /><ellipse cx="74" cy="31" rx="6" ry="4.6" transform="rotate(-18 74 31)" /></g><g transform="translate(24 20)" fill="#ee6fb0"><path d="M4-12h3.6V6H4z" /><ellipse cx="2" cy="6" rx="6" ry="4.6" transform="rotate(-18 2 6)" /><path d="M7-12q8 2 7 10-3-5-7-5z" /></g></>}
    </svg>
  );
}

/** The language of the words: two little flags, or a note when there are none. */
export function Flag({ lang }: { lang: 'es' | 'en' | null }) {
  if (!lang) return <span class="s-chimes__flag is-note" role="img" aria-label="Sin letra: se canta con las notas"><Icon name="music" size={20} /></span>;
  return (
    <svg class="s-chimes__flag" viewBox="0 0 30 21" role="img" aria-label={lang === 'es' ? 'Letra en español' : 'Letra en inglés'}>
      {lang === 'es'
        ? <><path d="M0 0h10v21H0z" fill="#3fa66b" /><path d="M10 0h10v21H10z" fill="#fffdf6" /><path d="M20 0h10v21H20z" fill="#e25d62" /><circle cx="15" cy="10.5" r="2.7" fill="#c69650" /></>
        : <><path d="M0 0h30v21H0z" fill="#fffdf6" />{[0, 1, 2, 3].map(i => <path key={i} d={`M0 ${i * 6}h30v3H0z`} fill="#e25d62" />)}<path d="M0 0h13v12H0z" fill="#4f78c9" />{[[3, 3], [6.5, 3], [10, 3], [4.8, 6], [8.3, 6], [3, 9], [6.5, 9], [10, 9]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="0.95" fill="#fff" />)}</>}
    </svg>
  );
}

/**
 * The words of a song: the line that is sung, big, with the piece of the next note lit in the colour of its
 * crystal and lifted, and the ones already sung filled; under each piece, the number of its crystal. The line that comes is small.
 * `at` = the note that is lit, counted from the beginning of the song.
 */
export function Karaoke({ lines, at, lang, idle, show, children }: { lines: readonly (readonly SongNote[])[]; at: number; lang: 'es' | 'en' | null; idle?: boolean; show?: boolean; children?: ComponentChildren }) {
  let row = 0, first = 0;
  while (row < lines.length - 1 && at >= first + lines[row]!.length) first += lines[row++]!.length;
  const line = lines[row]!, next = lines[row + 1];
  const words: { note: SongNote; i: number }[][] = [];
  line.forEach((note, i) => { if (i && line[i - 1]!.joins) words[words.length - 1]!.push({ note, i: first + i }); else words.push([{ note, i: first + i }]); });
  const letters = line.reduce((n, x) => n + x.word.length + (x.joins ? 0 : 1), 0);
  return (
    <div class={cx('s-chimes__song', idle && 'is-idle', show && 'is-show')} lang={lang ?? undefined}>
      <div class="s-chimes__now">
        <p key={row} class={cx(letters > 30 && 'is-long', letters > 44 && 'is-longest')}>
          {words.map((w, k) => (
            <span key={k} class="s-chimes__word">
              {w.map(({ note, i }) => <span key={i} class={cx('s-chimes__bit', i < at && 'is-sung', i === at && 'is-lit')} style={hue(note.n)}>{note.word}<i>{note.n}</i></span>)}
            </span>
          ))}
        </p>
        {children}
      </div>
      <p class="s-chimes__next" aria-hidden="true">{next ? next.map(x => x.word + (x.joins ? '' : ' ')).join('') : ' '}</p>
    </div>
  );
}

/** The eight keys that stand for the crystals where there is no 3D world. */
export function Keys({ free, next, idle, lit, no, names, onTap }: { free: Free; next: number | null; idle: boolean; lit: number[]; no: number | null; names: Names; onTap(n: number, slide: boolean): void }) {
  const last = useRef(new Map<number, number>()); // finger → the key it is on
  const under = (e: PointerEvent): number | null => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-key]'); return k ? Number(k.dataset.key) : null; };
  return (
    <div class="s-chimes__keys" style={{ bottom: `${free.bottom}px`, right: `${free.right}px`, top: `${free.top}px` }}
      onPointerDown={e => { const n = under(e); if (n) { last.current.set(e.pointerId, n); onTap(n, false); } }}
      onPointerMove={e => { if (!last.current.has(e.pointerId)) return; const n = under(e); if (n && n !== last.current.get(e.pointerId)) { last.current.set(e.pointerId, n); onTap(n, true); } }}
      onPointerUp={e => { last.current.delete(e.pointerId); }} onPointerCancel={e => { last.current.delete(e.pointerId); }}>
      {CRYSTALS.map((_, i) => {
        const n = i + 1;
        return <button key={n} type="button" data-key={n} class={cx(next === n && 'is-next', next === n && idle && 'is-idle', lit.includes(n) && 'is-lit', no === n && 'is-no')} style={{ ...hue(n), height: `${100 - i * 8}%` }} aria-label={`Cristal ${n}, ${noteName(n)}`}>{next === n && <Icon name="star" size={34} />}<b>{nameOf(n, names)}</b></button>;
      })}
    </div>
  );
}

/** The name of each crystal, written over its tip. */
export function Tags({ names }: { names: Names }) {
  const { world } = useApp(), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const put = (): void => {
      const tips = world.crystalTips(), el = box.current;
      if (el) { el.hidden = !tips; tips?.forEach((p, i) => { const k = el.children[i] as HTMLElement | undefined; if (k) k.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; }); }
      raf = requestAnimationFrame(put);
    };
    put();
    return () => cancelAnimationFrame(raf);
  }, []);
  if (names === 'num') return null; // (their plaques say it)
  return <div class="s-chimes__tags" ref={box} hidden aria-hidden="true">{CRYSTALS.map((_, i) => <span key={i}><b style={hue(i + 1)}>{nameOf(i + 1, names)}</b></span>)}</div>;
}
