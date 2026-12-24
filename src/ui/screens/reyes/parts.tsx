/** La Rosca de Reyes: what Nana Coco says, everybody's little portraits, the bubbles over their heads and the pattern. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { AvatarSpec, EquippedOutfit, NpcId } from '../../../core/types';
import { ROSCA_HOST, ROSCA_TOPS } from '../../../data/rosca';
import type { RoscaTop } from '../../../data/schema';
import type { RoscaTouch } from '../../../engine/api';
import { useApp, useThumb } from '../../app/context';
import { Icon, cx } from '../../kit';

export type PanelRef = { current: HTMLDivElement | null };
/** Somebody at the table. */
export type Person = { id: string; name: string } & ({ npc: NpcId } | { look: AvatarSpec; outfit: EquippedOutfit });
export const topOf = (id: RoscaTop) => ROSCA_TOPS.find(t => t.id === id)!;

export function Face({ who, class: cls }: { who: Person; class?: string }) {
  const src = useThumb('npc' in who ? { kind: 'npc', npc: who.npc, size: 160 } : { kind: 'avatar', avatar: who.look, outfit: who.outfit, size: 160, pose: 'bust' });
  return <span class={cx('s-reyes__face', cls)}>{src && <img src={src} alt="" draggable={false} />}</span>;
}
export function TopPic({ top, size = 160 }: { top: RoscaTop; size?: number }) {
  const src = useThumb({ kind: 'model', model: topOf(top).model, size });
  return <span class="s-reyes__toppic">{src && <img src={src} alt="" draggable={false} />}</span>;
}

/** Nana Coco at the top of the screen. The whole card can be touched to hear it again. */
export function Say({ text, art, soft, onSay }: { text: string; art?: ComponentChildren; /** Something went wrong, kindly. */ soft?: boolean; onSay(): void }) {
  const face = useThumb({ kind: 'npc', npc: ROSCA_HOST, size: 160 });
  return (
    <button type="button" class={cx('s-reyes__say', soft && 'is-soft', !!art && 'has-art')} aria-label={`Oír: ${text}`} onClick={onSay}>
      <span class="s-reyes__coco">{face && <img src={face} alt="" draggable={false} />}</span>
      <span class="s-reyes__words" key={text} aria-live="polite">{text}</span>
      {art && <span class="s-reyes__sayart" key={`a${text}`}>{art}</span>}
      <i class="s-reyes__hear" aria-hidden="true"><Icon name="speaker" size={20} /></i>
    </button>
  );
}

/** Everybody who is here, the player first: how many parts there must be. */
export function People({ list, n }: { list: readonly Person[]; n: number }) {
  return (
    <div class="s-reyes__people" role="img" aria-label={`Somos ${n}`} style={{ '--n': n, '--row': n > 4 ? Math.ceil(n / 2) : n }}>
      <b key={n}>{n}</b>
      <span>{list.slice(0, n).map((p, i) => <Face key={p.id} who={p} class={i === 0 ? 'is-me' : undefined} />)}</span>
    </div>
  );
}

/** Something written where the world says it is; placed every frame, straight on the page. */
export function Over({ what, of, class: cls, beside, children }: { what: RoscaTouch; of?: number; class?: string; /** Without room above it goes to a side. */ beside?: boolean; children: ComponentChildren }) {
  const { world, ui } = useApp(), box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let raf = 0;
    const place = (): void => {
      raf = requestAnimationFrame(place);
      const el = box.current; if (!el) return;
      const p = world.roscaAt(what, of), cover = ui.get().cover, W = innerWidth - (cover?.right ?? 0), H = innerHeight - (cover?.bottom ?? 0), w = el.offsetWidth, h = el.offsetHeight, top = (cover?.top ?? 0) + 6;
      // (somebody who cannot be seen speaks from the middle)
      const x = p?.x ?? W / 2, up = (p ? p.y - p.r : H * 0.42) - h - 12, under = up < top && !!p && p.y + p.r + 12 + h < H;
      // (on a lying phone there is no room over a doll, and under it is the face of whoever found it: beside them, then)
      const by = under && beside ? (W - 8 - w > x + p.r + 16 ? 'is-after' : x - p.r - 16 - w > 8 ? 'is-before' : '') : '';
      const left = by === 'is-after' ? x + p!.r + 16 : by === 'is-before' ? x - p!.r - 16 - w : Math.min(Math.max(8, x - w / 2), Math.max(8, W - w - 8)), y = by ? Math.min(Math.max(top, p!.y - h / 2), H - h - 6) : under ? p.y + p.r + 12 : Math.min(Math.max(top, up), H - h - 6);
      el.style.transform = `translate(${left.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.style.setProperty('--tip', `${Math.min(Math.max(20, x - left), w - 20).toFixed(1)}px`);
      el.classList.toggle('is-under', under && !by); el.classList.toggle('is-lost', !p); el.classList.toggle('is-after', by === 'is-after'); el.classList.toggle('is-before', by === 'is-before');
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [what.what, what.at, of, beside]);
  return <div class={cx('s-reyes__over', cls)} ref={box}>{children}</div>;
}

export function Bubble({ seat, who, text, found }: { seat: number; who: Person; /** Null: still chewing. */ text: string | null; found?: boolean }) {
  return (
    <Over what={{ what: 'seat', at: seat }} class="is-bubble" beside={found}>
      <div class={cx('s-reyes__bubble', found && 'is-found', !text && 'is-chewing')} key={text ?? 0} role="status">
        <Face who={who} />
        <p><b>{who.name}</b>{text ? <span>{text.replace(/ (muñequito|a mí)/g, '\u00a0$1')}</span> : <i class="s-reyes__dots" aria-hidden="true"><i /><i /><i /></i>}</p>
      </div>
    </Over>
  );
}

/** A little burst where the knife went through. */
export function Spark({ at, of, good }: { at: number; of: number; good: boolean }) {
  const { world } = useApp(), p = world.roscaAt({ what: 'mark', at }, of);
  if (!p) return null;
  return <div class={cx('s-reyes__spark', good ? 'is-good' : 'is-puff')} style={{ left: `${p.x}px`, top: `${p.y}px` }} aria-hidden="true">{Array.from({ length: good ? 9 : 5 }, (_, i) => <i key={i} style={{ '--a': `${i * (good ? 40 : 72) + 12}deg` }} />)}</div>;
}

/** The piece that repeats, as often as it fits. */
export function Pattern({ unit }: { unit: readonly RoscaTop[] }) {
  const times = unit.length <= 2 ? 3 : unit.length === 3 ? 2 : 1;
  return (
    <div class="s-reyes__pattern" role="img" aria-label="Tu patrón">
      <b>¡Patrón!</b>
      {Array.from({ length: times }, (_, i) => <span key={i} style={{ '--i': i }}>{unit.map((t, j) => <TopPic key={j} top={t} />)}</span>)}
      <em aria-hidden="true"><i /><i /><i /></em>
    </div>
  );
}

/** Portraits that will be needed, asked for before they are seen. */
export function useFaces(list: readonly Person[]): void {
  const { world } = useApp();
  useEffect(() => { for (const p of list) void world.renderThumb('npc' in p ? { kind: 'npc', npc: p.npc, size: 160 } : { kind: 'avatar', avatar: p.look, outfit: p.outfit, size: 160, pose: 'bust' }).catch(() => undefined); }, [list]);
}
