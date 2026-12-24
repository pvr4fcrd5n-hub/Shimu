/** The pieces of a chat in English: who speaks and what they say, the five little bubbles, and the ways to answer. */
import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { AvatarSpec, EquippedOutfit } from '../../../core/types';
import { LESSON_THINGS } from '../../../data/lessonThings';
import type { ChatAct, ChatLine, ChatTurn } from '../../../data/schema';
import { splitWords } from '../../../data/stories/read';
import { useThumb } from '../../app/context';
import { Icon, cx, type IconName, type Tone } from '../../kit';
import { TongueTab } from '../library/parts';
import { goodStart, nextWord, withName, type BuildTurn } from './deal';

/** Words of a line, the one that is being said in colour (`now` counts them as the voice does). */
function Said({ text, now }: { text: string; now: number }) {
  let n = 0;
  return <>{splitWords(text).map((w, i) => (w.word ? <span key={i} class={cx('s-chat__w', now === n++ && 'is-now')}>{w.t}</span> : w.t))}</>;
}

/** The friend's bubble. Touching it says the line again, in the language it shows. */
export function FriendSays({ box, name, tone, line, you, spanish, nudge, now, onSay, onTurn }: {
  box: RefObject<HTMLDivElement | null>; name: string; tone: Tone; line: ChatLine; you: string; spanish: boolean; nudge: boolean; now: number; onSay(): void; onTurn(): void;
}) {
  const text = withName(spanish ? line.es : line.en, you), long = text.length;
  return (
    <div class={cx('s-chat__bubble is-friend', `tone-${tone}`)} ref={box} onClick={onSay}>
      <i class="s-chat__tail" aria-hidden="true" />
      <div class="s-chat__head">
        <span class={cx('s-chat__name', name.length > 10 && 'is-long')}>{name}</span>
        <button type="button" class="s-chat__say" aria-label="Escuchar otra vez" onClick={e => { e.stopPropagation(); onSay(); }}><Icon name="speaker" size={28} /></button>
        <span class={cx('s-chat__tab', nudge && 'is-nudge')} onClick={e => e.stopPropagation()}><TongueTab on={spanish} onClick={onTurn} /></span>
      </div>
      <p class={cx('s-chat__text', long > 74 ? 'is-long' : long > 44 && 'is-mid', spanish && 'is-es')} key={`${line.en}${spanish}`} lang={spanish ? 'es' : 'en'}><Said text={text} now={now} /></p>
      <span class="u-sr-only" aria-live="polite"><span lang="en">{`${name}: ${withName(line.en, you)}`}</span></span>
    </div>
  );
}

/** What the player has just said, from their side. The Spanish is under it: now it gives nothing away. */
export function YouSay({ box, name, en, es, now }: { box: RefObject<HTMLDivElement | null>; name: string; en: string; es: string; now: number }) {
  return (
    <div class="s-chat__bubble is-you" ref={box}>
      <i class="s-chat__tail" aria-hidden="true" />
      <span class="s-chat__name">{name}</span>
      <p class={cx('s-chat__text', en.length > 40 && 'is-mid')} lang="en"><Said text={en} now={now} /></p>
      <p class="s-chat__es">{es}</p>
    </div>
  );
}

/** Five little speech bubbles: the ones that are over are full. */
export function Progress({ n, done }: { n: number; done: number }) {
  return (
    <div class="s-chat__prog" role="img" aria-label={`${done} de ${n}`}>
      {Array.from({ length: n }, (_, i) => (
        <svg key={i} viewBox="0 0 26 26" class={cx(i < done && 'is-done', i === done && 'is-now')} aria-hidden="true">
          <path d="M8 3h10a6 6 0 0 1 6 6v3.500a6 6 0 0 1-6 6h-5.200L7.600 23v-4.500A6 6 0 0 1 2 12.500V9a6 6 0 0 1 6-6Z" />
          {i < done && <path class="s-chat__tick" d="M8.300 11.200l3.300 3.200 6-6.400" />}
        </svg>
      ))}
    </div>
  );
}

/** What one does here, in a few words. */
export const Hint = ({ icon = 'hand', children }: { icon?: IconName; children: ComponentChildren }) => <p class="s-chat__hint"><Icon name={icon} size={26} /><span>{children}</span></p>;

/** The round button that goes on. */
export function Go({ first, again, onClick }: { first?: boolean; again?: boolean; onClick(): void }) {
  return (
    <button type="button" class={cx('s-chat__go', first && 'is-first')} onClick={onClick} aria-label={first ? undefined : again ? 'Contestar otra vez' : 'Seguir'}>
      {first ? <span>¡Vamos!</span> : null}<Icon name="next" size={first ? 30 : 42} mono />
    </button>
  );
}

const ACT_NAME: Record<ChatAct, string> = {
  jump: 'Saltar', turn: 'Dar una vuelta', dance: 'Bailar', sit: 'Sentarse', lie: 'Acostarse', sleep: 'Dormir', wave: 'Saludar con la mano', fly: 'Volar como avión', star: 'Hacer una estrella',
  heart: 'Hacer un corazón', hug: 'Darse un abrazo', hide: 'Taparse los ojos', hands_up: 'Manos arriba', think: 'Pensar',
};

export interface AnswerState { order: readonly number[]; out: readonly number[]; glow: boolean; locked: boolean; onPick(i: number): void }

const look = (s: AnswerState, i: number, ok?: true): string => cx(s.out.includes(i) && 'is-out', s.glow && ok && 'is-glow');

/** Two or three things to say. The speaker only reads them. */
export function SayOptions({ turn, you, s, hearing, onHear }: { turn: Extract<ChatTurn, { kind: 'say' }>; you: string; s: AnswerState; hearing: number | null; onHear(i: number): void }) {
  return (
    <div class="s-chat__says">
      {s.order.map((i, k) => {
        const o = turn.options[i]!, gone = s.out.includes(i), en = withName(o.en, you);
        return (
          <div class={cx('s-chat__option', look(s, i, o.ok))} style={{ '--k': k }} key={i} lang="en">
            <button type="button" class={cx('s-chat__hear', hearing === i && 'is-on')} onClick={() => onHear(i)} aria-label={`Escuchar: ${en}`} disabled={s.locked}><Icon name="speaker" size={26} /></button>
            <button type="button" class="s-chat__pick" onClick={() => s.onPick(i)} disabled={gone || s.locked}>{en}</button>
          </div>
        );
      })}
    </div>
  );
}

function Card({ src, label, k, cls, disabled, onClick }: { src: string | undefined; label: string; k: number; cls: string; disabled: boolean; onClick(): void }) {
  return (
    <button type="button" class={cx('s-chat__card', cls)} style={{ '--k': k }} onClick={onClick} disabled={disabled} aria-label={label}>
      <span>{src ? <img src={src} alt="" draggable={false} /> : <i class="s-chat__wait" />}</span>
    </button>
  );
}
function ThingCard({ thing, ...p }: { thing: Extract<ChatTurn, { kind: 'give' }>['options'][number]['thing']; k: number; cls: string; disabled: boolean; onClick(): void }) {
  const src = useThumb({ kind: 'thing', is: thing.is, n: thing.n, color: thing.color, size: 212 });
  return <Card src={src} label={[thing.n && thing.n > 1 ? thing.n : '', thing.color ?? '', LESSON_THINGS[thing.is]?.en ?? thing.is].filter(Boolean).join(' ')} {...p} />;
}
function ActCard({ act, avatar, outfit, ...p }: { act: ChatAct; avatar: AvatarSpec; outfit: EquippedOutfit; k: number; cls: string; disabled: boolean; onClick(): void }) {
  const src = useThumb({ kind: 'posing', avatar, outfit, pose: act, size: 212 });
  return <Card src={src} label={ACT_NAME[act]} {...p} />;
}

/** Three things to give, or three movements to do: pictures without words. */
export function CardOptions({ turn, s, avatar, outfit }: { turn: Extract<ChatTurn, { kind: 'give' | 'do' }>; s: AnswerState; avatar: AvatarSpec; outfit: EquippedOutfit }) {
  const at = (i: number, k: number, ok: true | undefined) => ({ k, cls: cx(turn.kind === 'do' && 'is-do', look(s, i, ok)), disabled: s.locked || s.out.includes(i), onClick: () => s.onPick(i) });
  return (
    <div class={cx('s-chat__cards', turn.options.length === 2 && 'is-two')}>
      {turn.kind === 'give'
        ? s.order.map((i, k) => <ThingCard key={i} thing={turn.options[i]!.thing} {...at(i, k, turn.options[i]!.ok)} />)
        : s.order.map((i, k) => <ActCard key={i} act={turn.options[i]!.act} avatar={avatar} outfit={outfit} {...at(i, k, turn.options[i]!.ok)} />)}
    </div>
  );
}

const CHECK_MS = 260, SHAKE_MS = 620;

/** The answer in pieces: a word that is touched goes to the line, and touched there it comes back. `onDone` with the words as they were put. */
export function Build({ turn, order, you, help, onWord, onDone, onMiss }: {
  turn: BuildTurn; order: readonly number[]; you: string; help: boolean; onWord(word: string): void; onDone(words: string[]): void; onMiss(): void;
}) {
  const [put, draw] = useState<number[]>([]), line = useRef<number[]>([]), [bad, setBad] = useState(-1), busy = useRef(false), timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // (two quick fingers: what is already on the line is known before it is drawn)
  const setPut = (list: number[]): void => { line.current = list; draw(list); };
  const words = (list: readonly number[]): string[] => list.map(i => turn.words[i]!);
  const check = (all: number[]): void => {
    const good = goodStart(turn, words(all));
    if (good === all.length) { onDone(words(all)); return; }
    setBad(good); onMiss();
    timer.current = window.setTimeout(() => { setBad(-1); setPut(all.slice(0, good)); busy.current = false; }, SHAKE_MS);
  };
  const add = (i: number): void => {
    if (busy.current || line.current.includes(i)) return;
    const all = [...line.current, i];
    setPut(all); onWord(withName(turn.words[i]!, you));
    if (all.length === turn.words.length) { busy.current = true; timer.current = window.setTimeout(() => check(all), CHECK_MS); }
  };
  const back = (i: number): void => { if (!busy.current) setPut(line.current.filter(j => j !== i)); };
  const next = help ? nextWord(turn, words(put)) : null, glow = next === null ? -1 : order.find(i => !put.includes(i) && turn.words[i] === next) ?? -1;
  return (
    <div class="s-chat__build" lang="en">
      <div class="s-chat__line" role="group" aria-label="Tu respuesta">
        {put.map((i, k) => <button type="button" key={i} class={cx('s-chat__tile is-put', bad >= 0 && k >= bad && 'is-bad')} onClick={() => back(i)} aria-label={`${withName(turn.words[i]!, you)}: quitar`}>{withName(turn.words[i]!, you)}</button>)}
        {put.length < turn.words.length && <i class="s-chat__here" aria-hidden="true" />}
        <b class="s-chat__end" aria-hidden="true">{turn.end}</b>
      </div>
      <div class="s-chat__pool" role="group" aria-label="Palabras">
        {order.map((i, k) => <button type="button" key={i} class={cx('s-chat__tile', put.includes(i) && 'is-gone', glow === i && 'is-glow')} style={{ '--k': k }} disabled={put.includes(i)} onClick={() => add(i)}>{withName(turn.words[i]!, you)}</button>)}
      </div>
    </div>
  );
}

export const Answers = ({ children }: { children: ComponentChildren }) => <div class="s-chat__answers">{children}</div>;
