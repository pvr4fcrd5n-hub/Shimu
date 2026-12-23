/** The panels of the giving screen: for whom, what, and the wrapping (Gift.tsx keeps the steps). */
import { useState } from 'preact/hooks';
import type { GiftRow, GiftTarget } from '../../../core/selectors';
import type { GiftWrap, ItemId } from '../../../core/types';
import { useApp, useThumb } from '../../app/context';
import { Button, Icon, IconButton, cx, formatNumber, uiSound } from '../../kit';
import { HeartShape } from '../boutique/wish';
import { ItemPic, Price } from '../shop/parts';
import { Emblem, GiftPic, Postcard, useInSight } from './shared';

// ───────────── for whom ─────────────

export function Who({ siblings, onPick }: { siblings: GiftTarget[]; onPick: (t: GiftTarget) => void }) {
  return <div class={cx('gf-who', siblings.length > 2 && 'is-many')}>{siblings.map((t, i) => <WhoCard key={t.card.id} t={t} i={i} onPick={() => onPick(t)} />)}</div>;
}
function WhoCard({ t, i, onPick }: { t: GiftTarget; i: number; onPick: () => void }) {
  const thumb = useThumb({ kind: 'avatar', avatar: t.card.avatar, outfit: t.card.outfit, pose: 'full', size: 240 });
  return (
    <button type="button" class={cx('gf-who__card', t.full && 'is-full')} disabled={t.full} style={{ animationDelay: `${i * 70}ms` }} onClick={onPick} data-to={t.card.id}
      aria-label={t.full ? `${t.card.name}: su puerta está llena de regalos` : `Para ${t.card.name}`}>
      <span class="gf-who__pic">{thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="hug" size={56} />}</span>
      <b class={cx(t.card.name.length > 9 && 'is-long')}>{t.card.name}</b>
      {t.full && <span class="gf-who__full">Tiene muchos regalos por abrir</span>}
    </button>
  );
}

// ───────────── what ─────────────

/** Why it cannot be given now: in a few words on its card, and whole on the button. */
export const whyShort = (r: GiftRow): string => (r.why === 'pearls' ? `${r.missing === 1 ? 'Te falta' : 'Te faltan'} ${formatNumber(r.missing)}` : r.why === 'level' ? `Nivel ${r.level}` : r.why === 'season' ? 'En su temporada' : r.owned ? 'Ya lo tiene' : 'Ya va en camino');
export const whyLong = (r: GiftRow): string => (r.why === 'pearls' ? `${whyShort(r)} ${r.missing === 1 ? 'perla' : 'perlas'}` : r.why === 'level' ? `Desde el nivel ${r.level}` : r.why === 'season' ? 'Llega en su temporada' : whyShort(r));

export function Shelf({ target, item, onPick }: { target: GiftTarget; item: ItemId | null; onPick: (r: GiftRow) => void }) {
  useInSight(item);
  return (
    <>
      <section class="gf-shelf is-wishes">
        <h3><i class="gf-heart"><HeartShape /></i>Lo que quiere</h3>
        {target.wishes.length ? <div class="gf-grid">{target.wishes.map((r, i) => <Thing key={r.item} r={r} i={i} on={r.item === item} onPick={() => onPick(r)} />)}</div>
          : <p class="gf-none">Todavía no ha pedido nada en el catálogo.</p>}
      </section>
      {target.today.length > 0 && (
        <section class="gf-shelf">
          <h3><Icon name="shop" size={26} />Hoy en las tiendas</h3>
          <div class="gf-grid">{target.today.map((r, i) => <Thing key={r.item} r={r} i={i + 3} on={r.item === item} onPick={() => onPick(r)} />)}</div>
        </section>
      )}
    </>
  );
}

function Thing({ r, i, on, onPick }: { r: GiftRow; i: number; on: boolean; onPick: () => void }) {
  return (
    <button type="button" class={cx('gf-thing', on && 'is-on', !r.canBuy && 'is-no', r.wish && 'is-wish')} style={{ animationDelay: `${Math.min(i, 9) * 40}ms` }} aria-pressed={on} onClick={onPick} data-item={r.item}
      aria-label={`${r.name}, ${r.price} perlas${r.canBuy ? '' : `. ${whyLong(r)}`}`}>
      <ItemPic item={r.item} size={74} tone={r.wish ? 'berry' : r.clothes ? 'sky' : 'honey'}>{r.wish && <i class="gf-heart"><HeartShape /></i>}</ItemPic>
      <span class="gf-thing__name" lang="es">{r.name}</span>
      <span class={cx('gf-thing__tag', !r.canBuy && 'is-no')}>{r.canBuy ? <Price value={r.price} size={20} /> : <>{r.why === 'level' && <Icon name="lock" size={18} />}{r.why === 'owned' && <Icon name="check" size={18} mono />}{whyShort(r)}</>}</span>
    </button>
  );
}

export function ShelfFoot({ row, onWrap }: { row: GiftRow; onWrap: () => void }) {
  return row.canBuy
    ? <><span class="gf-cost"><Price value={row.price} size={30} /></span><Button variant="good" size="lg" icon="gift" block onClick={onWrap}>Envolver</Button></>
    : <p class="gf-why"><Icon name={row.why === 'pearls' ? 'pearl' : row.why === 'level' ? 'lock' : row.why === 'season' ? 'calendar' : 'check'} size={30} mono={row.why === 'owned'} /><span><b>{whyLong(row)}</b>{row.why === 'pearls' ? 'Cuesta ' : 'Escoge otra cosa'}{row.why === 'pearls' && <Price value={row.price} size={22} />}</span></p>;
}

// ───────────── the wrapping ─────────────

const TABS = [['paper', 'Papel'], ['ribbon', 'Listón'], ['bow', 'Moño'], ['card', 'Tarjeta']] as const;
export type WrapTab = (typeof TABS)[number][0];

export function Wrapping({ wrap, onWrap }: { wrap: GiftWrap; onWrap: (next: GiftWrap, tab: WrapTab) => void }) {
  const { data } = useApp().game;
  const [tab, setTab] = useState<WrapTab>('paper');
  const g = data.gifts!;
  useInSight(tab, wrap.card);
  const choose = (patch: Partial<GiftWrap>): void => onWrap({ ...wrap, ...patch }, tab);
  const cell = (part: 'paper' | 'ribbon' | 'bow', it: { id: string; name: string }, i: number) => (
    <button type="button" key={it.id} class={cx('gf-cell', wrap[part] === it.id && 'is-on')} style={{ animationDelay: `${i * 30}ms` }} aria-pressed={wrap[part] === it.id} aria-label={it.name} onClick={() => choose({ [part]: it.id })} data-pick={it.id}>
      <GiftPic part={part} look={{ ...wrap, [part]: it.id }} size={part === 'bow' ? 92 : 72} />
    </button>
  );
  return (
    <div class="gf-wrap">
      <div class="gf-tabs" role="tablist" aria-label="Qué quieres cambiar">
        {TABS.map(([id, label]) => (
          <button type="button" role="tab" key={id} aria-selected={tab === id} class={cx('gf-tab', tab === id && 'is-on')} onClick={() => { if (tab !== id) { uiSound('tap'); setTab(id); } }} data-tab={id}>
            {id === 'card' ? <span class="gf-pic gf-tab__card"><Emblem card={wrap.card} size={28} /></span> : <GiftPic part={id} look={wrap} size={42} />}
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div class={cx('gf-cells', `is-${tab}`)} role="tabpanel" aria-label={TABS.find(t => t[0] === tab)![1]} key={tab}>
        {tab === 'card' ? g.cards.map((text, i) => <Postcard key={i} card={i} text={text} on={wrap.card === i} onClick={() => choose({ card: i })} />)
          : (tab === 'paper' ? g.papers.filter(p => !p.parents) : tab === 'ribbon' ? g.ribbons : g.bows).map((it, i) => cell(tab, it, i))}
      </div>
    </div>
  );
}

export function WrapFoot({ price, onBack, onSend }: { price: number; onBack: () => void; onSend: () => void }) {
  return (
    <>
      <Button variant="secondary" size="lg" icon="back" onClick={onBack} class="gf-back">Atrás</Button>
      <Button variant="good" size="lg" block onClick={onSend} class="gf-send" data-send={price}>Enviar por {formatNumber(price)} {price === 1 ? 'perla' : 'perlas'}</Button>
    </>
  );
}

export const DiceButton = ({ onClick }: { onClick: () => void }) => <IconButton icon="dice" tone="honey" size="sm" label="¡Sorpréndeme!" sound={false} onClick={onClick} class="gf-dice" />;
