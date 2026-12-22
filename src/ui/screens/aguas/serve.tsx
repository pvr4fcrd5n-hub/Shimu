/**
 * What is on the screen while a customer is served: the row of customers with their hearts, the order, the labels of
 * the four jars (held to pour) and the tray with ice, slices, straw and little umbrella. Nothing here knows the rules:
 * it shows and tells `Aguas.tsx`.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import type { Drink, FlavorId } from '../../../core/aguas';
import type { AvatarSpec, EquippedOutfit, Lang, NpcId } from '../../../core/types';
import { AGUA_FLAVORS, AGUA_UI } from '../../../data/aguas';
import { useApp, useThumb } from '../../app/context';
import { Button, Icon, IconButton, cx } from '../../kit';
import { DropArt, Heart, IceArt, Rich, SliceArt, StrawArt, TipArt, UmbrellaArt, deep, type HeartState } from './art';

/** Somebody who may come to the stand. */
export type Person = { id: string; name: string } & ({ npc: NpcId } | { look: AvatarSpec; outfit: EquippedOutfit });
export type Ref<T extends HTMLElement = HTMLDivElement> = { current: T | null };

export function Face({ who, size }: { who: Person; size?: 'sm' }) {
  const src = useThumb('npc' in who ? { kind: 'npc', npc: who.npc, size: 160 } : { kind: 'avatar', avatar: who.look, outfit: who.outfit, size: 160, pose: 'bust' });
  return <span class={cx('s-agua__face', size && `is-${size}`)}>{src && <img src={src} alt="" draggable={false} />}</span>;
}

/** Every customer of the game with their two hearts: the drink and the money. */
export function Strip({ hearts, at }: { hearts: readonly (readonly [HeartState, HeartState])[]; at: number }) {
  const won = hearts.flat().filter(h => h === 'won').length;
  return (
    <ol class="s-agua__strip" aria-label={`Cliente ${Math.min(at + 1, hearts.length)} de ${hearts.length}, ${won} corazones`}>
      {hearts.map((h, i) => <li key={i} class={cx(i === at && 'is-at', i < at && 'is-done')}><Heart state={h[0]} size={18} /><Heart state={h[1]} size={18} /></li>)}
    </ol>
  );
}

export const Awning = () => <span class="s-agua__awning" aria-hidden="true"><i /></span>;

export interface Bubble { text: string; tone: 'miss' | 'thanks' }
/** The order. It stays as it is while the glass is being filled; what the customer says about the glass goes under it. */
export function OrderCard({ who, text, lang, words, bubble, onSay, onSayBubble, onWords }: {
  who: Person; /** Null while they are still walking up. */ text: string | null; lang: Lang; words: { en: string; es: string }[] | null; bubble: Bubble | null; onSay(): void; onSayBubble(): void; /** The words are open: the card is taller. */ onWords(open: boolean): void;
}) {
  const app = useApp(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [text]);
  useEffect(() => onWords(open), [open]);
  return (
    <section class={cx('s-agua__order', open && 'is-words', !text && 'is-coming')} aria-label="Pedido">
      <Awning />
      <div class="s-agua__who">
        <Face who={who} />
        <h2>{who.name}{text && lang === 'en' && !open && <em lang="en">English</em>}</h2>
        {text && words && <button type="button" class="s-agua__help" aria-expanded={open} onClick={() => { app.audio.sfx(open ? 'close' : 'open'); setOpen(!open); }}>{open ? AGUA_UI.wordsOff : AGUA_UI.words}</button>}
        {text && <IconButton icon="speaker" label="Oír el pedido" tone="sky" sound={false} onClick={onSay} />}
      </div>
      {!text ? <p class="s-agua__wait"><i /><i /><i /><span>{AGUA_UI.coming}</span></p>
        : open && words ? (
          <ul class="s-agua__words">
            {words.map(w => <li key={w.en}><button type="button" onClick={() => app.say(w.en, 'en')}><b lang="en">{w.en}</b><span><Rich text={w.es} /></span></button></li>)}
          </ul>
        ) : <p class="s-agua__text" lang={lang}><Rich text={text} /></p>}
      {bubble && (
        <div key={bubble.text} class={cx('s-agua__bubble', `is-${bubble.tone}`)} role="status">
          {bubble.tone === 'thanks' && <Heart state="won" size={26} />}<p><Rich text={bubble.text} /></p>
          {bubble.tone === 'miss' && <IconButton icon="speaker" size="sm" label="Oír lo que dice" sound={false} onClick={onSayBubble} />}
        </div>
      )}
    </section>
  );
}

// ───────────────────────────── the labels of the jars ─────────────────────────────

/**
 * A label for each jar, where the world says it stands: held, its water runs. They are placed every frame, straight on
 * the page (nothing is drawn again), and they rest while the customer talks or pays.
 */
export function JarTags({ jars, lang, on, full }: { jars: readonly FlavorId[]; lang: Lang; /** They may be touched. */ on: boolean; /** Changes each time somebody pours into a full glass. */ full: number }) {
  const { world, ui } = useApp();
  const root = useRef<HTMLDivElement>(null), note = useRef<HTMLParagraphElement>(null), held = useRef<number | null>(null), [down, setDown] = useState(-1);
  const wide = useRef(0);
  useLayoutEffect(() => { wide.current = 0; }, [lang, jars.join()]); // (other names: they are fitted again)
  useLayoutEffect(() => {
    let raf = 0;
    const place = (): void => {
      raf = requestAnimationFrame(place);
      const box = root.current, at = world.jarTags();
      if (!box) return;
      box.classList.toggle('is-in', !!at && at.length > 0);
      if (!at?.length) return;
      // evenly spaced over the jars: farther apart when the jars are too close for their names, closer where the picture is narrow
      const cover = ui.get().cover, right = innerWidth - (cover?.right ?? 0), xs = at.map(a => a.x), x0 = Math.min(...xs), x1 = Math.max(...xs);
      const gap = Math.min(Math.max((x1 - x0) / 3, 94), 132, (right - 12) / 4), w = Math.max(60, Math.round(Math.min(gap - 5, 118)));
      const names = [...box.children].slice(0, at.length) as HTMLElement[], tall = names[0]!.offsetHeight;
      if (w !== wide.current) {
        wide.current = w; box.style.setProperty('--tw', `${w}px`);
        for (const el of names) { const b = el.querySelector('b')!; b.classList.toggle('is-two', w < 74 && b.textContent!.includes(' ')); b.style.fontSize = ''; const need = b.scrollWidth, has = b.clientWidth; if (need > has) b.style.fontSize = `${((parseFloat(getComputedStyle(b).fontSize) * has) / need).toFixed(1)}px`; }
      }
      const first = Math.max(7 + w / 2, Math.min((x0 + x1) / 2 - gap * 1.5, right - 7 - w / 2 - gap * 3)), y = Math.min(Math.max(at[0]!.y, (cover?.top ?? 0) + tall / 2 + 4), innerHeight - (cover?.bottom ?? 0) - tall / 2 - 5);
      names.forEach((el, i) => { el.style.transform = `translate(${(first + gap * i - w / 2).toFixed(1)}px, ${(y - tall / 2).toFixed(1)}px)`; });
      if (note.current) note.current.style.transform = `translate(${(first + gap * 1.5).toFixed(1)}px, ${(y + tall / 2 + 22).toFixed(1)}px)`;
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, []);
  const shut = (): void => { if (held.current === null) return; held.current = null; setDown(-1); world.spotGame('aguas', { op: 'close' }); };
  const open = (i: number, id: number): void => { if (!on || held.current !== null) return; held.current = id; setDown(i); world.spotGame('aguas', { op: 'open', n: i }); };
  useEffect(() => { if (!on) shut(); }, [on]);
  useEffect(() => {
    const hide = (): void => { if (document.hidden) shut(); };
    window.addEventListener('blur', shut); document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('blur', shut); document.removeEventListener('visibilitychange', hide); shut(); };
  }, []);
  return (
    <div class={cx('s-agua__jars', !on && 'is-rest')} ref={root}>
      {jars.map((f, i) => {
        const c = AGUA_FLAVORS[f], name = c[lang];
        return (
          <button key={f} type="button" lang={lang} disabled={!on} class={cx(down === i && 'is-down', name.length > 8 ? 'is-long' : name.length > 6 && 'is-mid')} style={{ '--w': c.color, '--wl': c.light, '--wd': deep(c.color, 0.34) }} aria-label={`Servir ${name}`}
            onPointerDown={e => { if (e.button) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a synthetic touch */ } open(i, e.pointerId); }}
            onPointerUp={e => { if (held.current === e.pointerId) shut(); }} onPointerCancel={e => { if (held.current === e.pointerId) shut(); }} onLostPointerCapture={e => { if (held.current === e.pointerId) shut(); }}
            onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); open(i, -9); } }} onKeyUp={e => { if (e.key === 'Enter' || e.key === ' ') shut(); }} onContextMenu={e => e.preventDefault()}>
            <span class="s-agua__juice" aria-hidden="true"><svg viewBox="0 0 120 12" preserveAspectRatio="none"><path d="M0 7Q15 0 30 6T60 6T90 6T120 6V12H0Z" /></svg></span><i aria-hidden="true" /><b>{name}</b>
          </button>
        );
      })}
      <p class="s-agua__full" ref={note} role="status">{full > 0 && on && <span key={full}>{AGUA_UI.full}</span>}</p>
    </div>
  );
}

// ───────────────────────────── the tray ─────────────────────────────

function Count({ art, name, value, max, onChange }: { art: ComponentChildren; name: string; value: number; max: number; onChange(n: number): void }) {
  return (
    <div class="s-agua__count" role="group" aria-label={`${name}: ${value}`}>
      <button type="button" aria-label={`Quitar ${name}`} disabled={value <= 0} onClick={() => onChange(value - 1)}><Icon name="minus" size={26} /></button>
      <span key={value} class={cx(!value && 'is-none')}>{art}<b>{value}</b></span>
      <button type="button" aria-label={`Poner ${name}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Icon name="plus" size={26} /></button>
    </div>
  );
}

export interface TrayOf { ice: boolean; slices: boolean; extras: boolean }
/** What can go into the glass besides water, only what this level may ask for, and the two buttons. `children`: the row of the inventing table. */
export function Tray({ innerRef, has, drink, on, ready, empty, pulse, tip, done, onPut, onEmpty, onDone, children }: {
  innerRef?: Ref; has: TrayOf; drink: Drink; /** The glass may be touched. */ on: boolean; ready: boolean; /** There is something to pour out. */ empty: boolean; pulse: boolean; tip?: string | null; done: string;
  onPut(d: Drink): void; onEmpty(): void; onDone(): void; children?: ComponentChildren;
}) {
  const { audio } = useApp(), put = (p: Partial<Drink>): void => { audio.sfx('tap', { gain: 0.5 }); onPut({ ...drink, ...p }); };
  const C = CONFIG.aguas;
  return (
    <div class={cx('s-agua__tray', !on && 'is-rest')} ref={innerRef} aria-label="Bandeja" role="group">
      {tip && <p class="s-agua__tip"><Icon name="hand" size={26} />{tip}</p>}
      {children}
      {(has.ice || has.slices) && (
        <div class="s-agua__counts">
          {has.ice && <Count art={<IceArt size={38} />} name="hielo" value={drink.ice} max={C.ice} onChange={ice => put({ ice })} />}
          {has.slices && <Count art={<SliceArt size={38} />} name="rodaja" value={drink.slices} max={C.slices} onChange={slices => put({ slices })} />}
        </div>
      )}
      <div class="s-agua__row">
        {has.extras && <button type="button" class={cx('s-agua__switch', drink.straw && 'is-on')} aria-pressed={drink.straw} aria-label="Popote" onClick={() => put({ straw: !drink.straw })}><StrawArt size={44} />{drink.straw && <i><Icon name="check" size={18} /></i>}</button>}
        {has.extras && <button type="button" class={cx('s-agua__switch', drink.umbrella && 'is-on')} aria-pressed={drink.umbrella} aria-label="Sombrillita" onClick={() => put({ umbrella: !drink.umbrella })}><UmbrellaArt size={44} />{drink.umbrella && <i><Icon name="check" size={18} /></i>}</button>}
        <button type="button" class={cx('s-agua__empty', pulse && 'is-pulse')} disabled={!empty} onClick={onEmpty}><TipArt size={34} /><span>{AGUA_UI.empty}</span></button>
        <Button size="lg" class="s-agua__done" icon="check" disabled={!ready} sound={false} onClick={onDone}>{done}</Button>
      </div>
    </div>
  );
}
