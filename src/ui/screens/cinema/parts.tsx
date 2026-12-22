/** What the Cine Luciérnaga is drawn with: posters, the ticket card and the captions. */
import type { CinemaInfo, FilmInfo } from '../../../core/selectors';
import type { Reward } from '../../../core/types';
import type { EmblemId } from '../../../data/stories/types';
import { joinSigns, paragraphs, splitWords, type TextSeg } from '../../../data/stories/read';
import type { FamilyNames } from '../../../data/stories/family';
import { useThumb } from '../../app/context';
import { Icon, cx } from '../../kit';
import { BOX_ICON, BOX_NAME } from '../quests/shared';
import type { Hole } from './pace';

const ray = (n: number, r0: number, r1: number, w: number): string => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2, p = (r: number, d: number): string => `${(50 + Math.sin(a + d) * r).toFixed(1)} ${(50 - Math.cos(a + d) * r).toFixed(1)}`;
  return `M${p(r0, -w)}L${p(r1, 0)}L${p(r0, w)}Z`;
}).join('');
const star = (cx0: number, cy: number, r: number, n = 5, k = 0.5): string => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2, q = i % 2 ? r * k : r; return `${(cx0 + Math.sin(a) * q).toFixed(1)} ${(cy - Math.cos(a) * q).toFixed(1)}`; }).join('L') + 'Z';

/** The covers' emblems as flat pictures, 100 × 100 (`currentColor`; `.lo` is a darker part). */
const EMBLEMS: Record<EmblemId, preact.JSX.Element> = {
  star: <path d={star(50, 52, 44)} />,
  moon: <><path d="M62 10a42 42 0 1 0 25 56A34 34 0 0 1 62 10Z" /><path d={star(76, 30, 11)} /></>,
  sun: <><path d={ray(12, 33, 48, 0.14)} /><circle cx="50" cy="50" r="27" /></>,
  heart: <path d="M50 88C16 64 8 46 12 31c5-18 29-20 38-2 9-18 33-16 38 2 4 15-4 33-38 57Z" />,
  cloud: <path d="M28 76a19 19 0 0 1-2-38 25 25 0 0 1 47-5 22 22 0 0 1 1 43Z" />,
  leaf: <><path d="M14 86C6 40 36 10 88 12c2 52-28 82-74 74Z" /><path class="lo" d="m12 90 48-50 3 3-48 50Z" /></>,
  flower: <>{[0, 60, 120, 180, 240, 300].map(a => <ellipse key={a} cx="50" cy="25" rx="14" ry="20" transform={`rotate(${a} 50 50)`} />)}<circle class="lo" cx="50" cy="50" r="13" /></>,
  shell: <><path d="M50 88c-8 0-13-4-15-9C18 72 8 56 12 38c10-26 66-26 76 0 4 18-6 34-23 41-2 5-7 9-15 9Z" /><path class="lo" d="M48.5 78 30 32l3-1 17 40 17-40 3 1-18.5 46Z" /></>,
  snow: <>{[0, 60, 120].map(a => <g key={a} transform={`rotate(${a} 50 50)`}><rect x="46" y="6" width="8" height="88" rx="4" /><path d="m50 30-13-12 5-5 8 8 8-8 5 5ZM50 70l13 12-5 5-8-8-8 8-5-5Z" /></g>)}</>,
  drop: <><path d="M50 8c4 20 30 34 30 56a30 30 0 0 1-60 0C20 42 46 28 50 8Z" /><path class="lo" d="M34 62a17 17 0 0 0 12 17l-1 5a22 22 0 0 1-16-22Z" /></>,
  key: <path fill-rule="evenodd" d="M36 12a24 24 0 0 0-6 47l0 0v29h12v-8h12V69H42V59a24 24 0 0 0-6-47Zm0 13a11 11 0 1 1 0 22 11 11 0 0 1 0-22Z" />,
  letter: <><rect x="10" y="22" width="80" height="58" rx="8" /><path class="lo" d="m14 26 36 30 36-30 3 4-39 33-39-33Z" /></>,
  paw: <><ellipse cx="50" cy="66" rx="24" ry="20" /><ellipse cx="20" cy="44" rx="9" ry="12" /><ellipse cx="39" cy="26" rx="10" ry="13" /><ellipse cx="61" cy="26" rx="10" ry="13" /><ellipse cx="80" cy="44" rx="9" ry="12" /></>,
  crown: <><path d="M12 80 6 30l24 20 20-34 20 34 24-20-6 50Z" /><circle class="lo" cx="50" cy="66" r="6" /><circle class="lo" cx="28" cy="68" r="4.5" /><circle class="lo" cx="72" cy="68" r="4.5" /></>,
  butterfly: <>{[1, -1].map(k => <g key={k} transform={k < 0 ? 'matrix(-1 0 0 1 100 0)' : undefined}><path d="M53 47C58 20 82 6 94 16c10 10-1 38-39 40ZM54 58c21-1 34 9 29 23-6 13-24 6-30-17Z" /><circle class="lo" cx="80" cy="28" r="6.5" /><circle class="lo" cx="70" cy="73" r="5" /><path d="M50 32c2-10 6-17 13-21l2 3c-6 4-9 10-11 18Z" /></g>)}<rect class="lo" x="45.5" y="32" width="9" height="46" rx="4.5" /></>,
  volcano: <><path d="M6 90 33 45c2-3 5-4 8-3 6 2 12 2 18 0 3-1 6 0 8 3l27 45Z" /><path class="lo" d="M40 42c6 3 14 3 20 0l5 15c1 5-6 6-7 1l-2-5-1 19c0 5-8 5-8 0l-1-14-3 7c-2 5-9 3-8-2Z" /><circle cx="50" cy="29" r="9" /><circle cx="63" cy="19" r="8" /><circle cx="48" cy="13" r="7" /></>,
  planet: <><circle cx="50" cy="50" r="27" /><path class="lo" d="M23.6 44.500c17-1 34 1 52 9l-1.600 6c-16-7-34-9-51-8Z" /><path fill-rule="evenodd" d="M27 38C10 38 0 42 3 50c4 11 34 24 60 28 21 3 36 0 34-9-1-6-9-12-21-18 1 3 1 6 0 9 6 3 9 6 9 7-1 4-14 4-24 2C38 65 15 55 14 49c0-2 4-3 10-3 0-3 1-5 3-8Z" /></>,
  bottle: <><path d="M41 22h18v9c0 5 11 8 11 20v33a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8V51c0-12 11-15 11-20Z" /><rect x="38" y="6" width="24" height="12" rx="4" /><rect class="lo" x="30" y="54" width="40" height="20" /></>,
  cup: <><path d="M14 42h58v24a24 24 0 0 1-24 24H38a24 24 0 0 1-24-24Z" /><path d="M72 48h6a14 14 0 0 1 0 28h-9l3-9h6a5 5 0 0 0 0-10h-6Z" /><path d="M29 34c-5-6 4-10 0-17l5-3c6 9-3 12 1 18ZM48 34c-6-8 5-14 0-24l5-3c7 12-4 18 1 25Z" /><path class="lo" d="M43 78c-12-8-15-14-12-19 3-5 9-4 12 1 3-5 9-6 12-1 3 5 0 11-12 19Z" /></>,
  pixel: <path d="M20 15h20v10h-20ZM60 15h20v10h-20ZM20 25h20v10h-20ZM60 25h20v10h-20ZM20 35h20v10h-20ZM60 35h20v10h-20ZM10 45h80v10h-80ZM10 55h10v10h-10ZM30 55h40v10h-40ZM80 55h10v10h-10ZM10 65h80v10h-80ZM20 75h60v10h-60Z" />,
  print: <path d="M50 95c-10 0-16-8-14-20 1-7-3-13-9-18C17 49 10 39 9 24c9 2 19 11 27 22 3 5 6 4 6-2-1-15 2-29 8-41 6 12 9 26 8 41 0 6 3 7 6 2 8-11 18-20 27-22-1 15-8 25-18 33-6 5-10 11-9 18 2 12-4 20-14 20Z" />,
};
export const Emblem = ({ id }: { id: EmblemId }) => <svg class="s-cine__emblem" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">{EMBLEMS[id]}</svg>;

/** A film's poster. `size`: big (today's), mini (a shelf of them). `asleep` = another day's. */
export function Poster({ film, size, badge, asleep }: { film: FilmInfo; size: 'big' | 'mini'; badge?: string; asleep?: boolean }) {
  const { color, trim, emblem } = film.cover;
  return (
    <span class={cx('s-cine__poster', `is-${size}`, asleep && 'is-asleep')} style={{ '--c': color, '--t': trim } as Record<string, string>}>
      <span class="s-cine__art">
        <i class="s-cine__rays" /><i class="s-cine__specks" />
        <Emblem id={emblem} />
        <svg class="s-cine__hills" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14C18 2 34 6 52 13s34 6 48-3v20H0Z" opacity=".45" /><path d="M0 22c22-9 38-6 56-1s32 3 44-3v12H0Z" opacity=".8" /></svg>
      </span>
      <span class="s-cine__words">
        <b>{film.title}</b>
        {size === 'big' && <em lang="en">{film.english}</em>}
      </span>
      {asleep && <span class="s-cine__zzz" aria-hidden="true"><Icon name="moon" size={26} /></span>}
      {badge && <span class="s-cine__badge">{badge}</span>}
    </span>
  );
}

/** The ticket card: a hole for each film and the prize at the end. */
export function Ticket({ info, list, onPrize }: { info: CinemaInfo; list: Hole[]; onPrize: () => void }) {
  const prize = useThumb({ kind: 'item', item: info.prize ?? 'fu_projector', size: 128 });
  const covers = new Map(info.films.map(f => [f.id, f.cover]));
  return (
    <div class="s-cine__ticket">
      <p class="s-cine__ticket-head"><Icon name="star" size={24} /><b>Mi boleto</b><span>{info.seen} de {info.total}</span></p>
      <div class="s-cine__ticket-row">
        <ol class="s-cine__holes" style={{ '--cols': Math.max(3, Math.ceil(list.length / 2)) } as Record<string, number>} aria-label={`Has visto ${info.seen} de ${info.total} películas`}>
          {list.map((h, i) => (
            <li key={h.id} class={cx('s-cine__hole', `is-${h.state}`)} title={h.title} style={{ '--c': covers.get(h.id)?.color, '--t': covers.get(h.id)?.trim } as Record<string, string>}>
              {h.state === 'seen' || h.state === 'new' ? <Emblem id={covers.get(h.id)!.emblem} /> : <span>{i + 1}</span>}
            </li>
          ))}
        </ol>
        <button type="button" class={cx('s-cine__gift', info.prizeWon && 'is-won')} onClick={onPrize} aria-label={info.prizeWon ? `Ya ganaste: ${info.prizeName}` : `Premio del boleto: ${info.prizeName}`}>
          {prize ? <img src={prize} alt="" draggable={false} /> : <Icon name="gift" size={36} />}
          {info.prizeWon && <span class="s-cine__gift-ok"><Icon name="check" size={16} mono /></span>}
        </button>
      </div>
    </div>
  );
}

/** What is being said, big. The word being said is lit and the word learnt in English has its colour. */
export function Caption({ text, names, saying }: { text: string; names: FamilyNames; saying: number | null }) {
  let n = 0;
  const words = (t: string) => splitWords(t).map((w, i) => (w.word ? <span key={i} class={saying === n++ ? 'is-now' : undefined}>{w.t}</span> : w.t));
  const run = (s: TextSeg & { pre?: string; post?: string }, i: number) => (s.en ? <span key={i} class="s-cine__stay">{s.pre}<b>{words(s.text)}</b>{s.post}</span> : <span key={i}>{words(s.text)}</span>);
  return <p class="s-cine__text">{paragraphs(text, names).map((p, k) => <span key={k}>{k > 0 && ' '}{joinSigns(p).map(run)}</span>)}</p>;
}

export const Pay = ({ pay }: { pay: Reward }) => (
  <p class="s-cine__pay">
    {pay.pearls ? <span><Icon name="pearl" size={30} />+{pay.pearls}</span> : null}
    {pay.stars ? <span><Icon name="star" size={30} />+{pay.stars}</span> : null}
    {pay.xp ? <span><Icon name="xp" size={30} />+{pay.xp}</span> : null}
    {(pay.boxes ?? []).map((b, i) => <span key={i}><Icon name={BOX_ICON[b] ?? 'gift'} size={30} />{BOX_NAME[b] ?? ''}</span>)}
  </p>
);
