/**
 * The end of a lesson: "¡Lección terminada!", the stars dropping in one by one, "N de M a la primera",
 * the grade of a toma de lección (when the family shows it), the rewards flying to their counters,
 * the teacher's kind closing line and "Para repasar" (the items that were not right at the first try).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { MissedItem } from '../../../core/learning';
import { CONFIG } from '../../../core/config';
import type { NpcId, Reward, SessionResult } from '../../../core/types';
import { useApp } from '../../app/context';
import { Chip, Icon, confetti, cx, formatNumber, prefersReducedMotion, rewardBurst } from '../../kit';
import { TeacherPortrait } from './parts';
import { answerText } from './shared';
import { closingLine, TEXT } from './text';
import { Visual } from './visuals';
import { npcTone } from '../shop/parts';

export interface SummaryData {
  result: SessionResult;
  reward: Reward | null;
  /** Paid as extra practice (no quest, or over the day's study quests). */
  extra: boolean;
  /** The lesson had been finished already (nothing paid now). */
  already: boolean;
  /** The quest changed while playing: counted as practice. */
  replanned: boolean;
  missed: MissedItem[];
  showGrade: boolean;
  before: { pearls: number; stars: number };
  extraLeft: number;
}

export function Summary({ data, npc, npcName, name, promptLang }: { data: SummaryData; npc: NpcId; npcName: string; name: string; promptLang: 'es' | 'en' }) {
  const app = useApp();
  const { result, reward } = data;
  const exam = result.mode === 'exam';
  const [shown, setShown] = useState(0);
  const [wallet, setWallet] = useState(data.before);
  const pearlRef = useRef<HTMLSpanElement>(null);
  const starRef = useRef<HTMLSpanElement>(null);
  const prizeRef = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const gap = reduced ? 60 : 480;
    for (let i = 1; i <= result.stars; i++) {
      timers.current.push(setTimeout(() => {
        setShown(i);
        app.audio.sfx('star', { pitch: 2 ** ((i - 1) * 3 / 12) });
      }, 420 + i * gap));
    }
    const after = 420 + (result.stars + 1) * gap;
    timers.current.push(setTimeout(() => {
      if (result.stars === 3 && !reduced) confetti({ count: 70 });
      if (result.stars >= 2) app.audio.sfx('success');
      fly();
    }, after));
  }, []);

  /** Pearls and stars fly from the prize pills to the counters on top; the counters count up as they land. */
  const fly = (): void => {
    if (!reward) return;
    const fromEl = prizeRef.current;
    const pearls = reward.pearls ?? 0, stars = reward.stars ?? 0;
    const chipOf = (r: { current: HTMLSpanElement | null }) => r.current?.querySelector('.k-chip') ?? r.current ?? undefined;
    if (pearls && fromEl) {
      rewardBurst({ from: fromEl.querySelector('[data-prize="pearl"]') ?? fromEl, to: chipOf(pearlRef), icon: 'pearl', amount: pearls, onArrive: () => setWallet(w => ({ ...w, pearls: data.before.pearls + pearls })) });
    } else if (pearls) setWallet(w => ({ ...w, pearls: data.before.pearls + pearls }));
    if (stars && fromEl) {
      timers.current.push(setTimeout(() => rewardBurst({ from: fromEl.querySelector('[data-prize="star"]') ?? fromEl, to: chipOf(starRef), icon: 'star', amount: stars, onArrive: () => setWallet(w => ({ ...w, stars: data.before.stars + stars })) }), 260));
    } else if (stars) setWallet(w => ({ ...w, stars: data.before.stars + stars }));
  };

  const prizes: { icon: 'pearl' | 'star' | 'xp'; amount: number; label: string; key: string }[] = [];
  if (reward?.pearls) prizes.push({ icon: 'pearl', amount: reward.pearls, label: 'Perlas', key: 'pearl' });
  if (reward?.stars) prizes.push({ icon: 'star', amount: reward.stars, label: reward.stars === 1 ? 'Estrella' : 'Estrellas', key: 'star' });
  if (reward?.xp) prizes.push({ icon: 'xp', amount: reward.xp, label: 'experiencia', key: 'xp' });

  // The quest card promises the base pearls; the stars of the lesson add some on top. Say so, or the
  // bigger number looks like a mistake.
  const starBonus = !data.extra && !data.already && !data.replanned && reward?.pearls
    ? Math.max(0, reward.pearls - CONFIG.study.pearls) : 0;
  const note = data.already ? '¡Esta lección ya estaba hecha! Tus premios ya son tuyos.'
    : data.replanned ? 'Tu día cambió mientras estudiabas: esta lección cuenta como práctica extra.'
    : data.extra ? (prizes.length ? 'Práctica extra: ¡también tiene premio!' : 'Práctica extra: hoy ya no da premios, pero tu cerebro sí gana.')
    : starBonus > 0 ? `¡${starBonus} perlas más por tus ${result.stars} estrellas!`
    : null;

  return (
    <div class="s-lsum">
      <div class="s-lsum__chips">
        <span ref={pearlRef}><Chip icon="pearl" value={wallet.pearls} label="Perlas" size="sm" /></span>
        <span ref={starRef}><Chip icon="star" value={wallet.stars} label="Estrellas" size="sm" /></span>
      </div>

      <section class="s-lsum__hero">
        <h1 class="s-lsum__title">{TEXT.finished}</h1>
        <div class="s-lsum__stars" role="img" aria-label={`${result.stars} de 3 estrellas`}>
          {[1, 2, 3].map(i => (
            <span key={i} class={cx('s-lsum__star', i <= shown && 'is-on', i <= result.stars && 'is-earned', `s-lsum__star--${i}`)}>
              <Icon name="star" size={i === 2 ? 88 : 70} />
            </span>
          ))}
        </div>
        <p class="s-lsum__count t-num">
          <b>{result.firstTry}</b> de <b>{result.total}</b> a la primera
        </p>
        {exam && data.showGrade && typeof result.grade === 'number' && (
          <p class="s-lsum__grade">Calificación: <b class="t-num">{formatNumber(result.grade)}</b></p>
        )}
        {prizes.length > 0 && (
          <div class="s-lsum__prizes" ref={prizeRef}>
            {prizes.map(p => (
              <span key={p.key} class={cx('s-lsum__prize', `is-${p.key}`)} data-prize={p.key}>
                <Icon name={p.icon} size={30} />
                <b class="t-num">+{formatNumber(p.amount)}</b>
                <small>{p.label}</small>
              </span>
            ))}
          </div>
        )}
        {note && <p class="s-lsum__note">{note}</p>}
      </section>

      <div class={cx('s-lsum__teacher', `tone-${npcTone(npc)}`)}>
        <TeacherPortrait npc={npc} name={npcName} size={64} />
        <p class="s-lsum__say">
          {npcName && <b>{npcName}</b>}
          <span>{closingLine(result.stars, name, exam)}</span>
        </p>
      </div>

      {data.missed.length > 0 && (
        <section class="s-lsum__review" aria-label={TEXT.review}>
          <h2 class="s-lsum__review-title"><Icon name="note" size={24} /> {TEXT.review}</h2>
          <ul class="s-lsum__list">
            {data.missed.map(m => {
              const ans = answerText(m.question, m.correct, promptLang);
              return (
                <li key={m.key} class="s-lsum__row">
                  {m.question.visual && <span class={cx('s-lsum__row-pic', `is-${m.question.visual.kind}`)}><Visual v={m.question.visual} size="sm" /></span>}
                  <span class="s-lsum__row-text">
                    <span class="s-lsum__row-q">{m.question.prompt}</span>
                    {ans && <span class="s-lsum__row-a"><Icon name="check" size={18} /> {ans}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
