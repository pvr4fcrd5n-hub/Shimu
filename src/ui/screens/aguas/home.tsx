/** The first card of the drinks stand: Nana Coco's words, the ten levels, today's prize and three doors. And the last one. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { aguaPass, type AguasInfo, type AguasResult } from '../../../core/aguas';
import { AGUAS_HOST, AGUA_LEVELS, AGUA_SAY, AGUA_UI, pesos } from '../../../data/aguas';
import { useApp } from '../../app/context';
import { Button, Icon, IconButton, cx, prefersReducedMotion } from '../../kit';
import { DailyLine, Got, Host, Ribbon, oneOf } from '../cuarzo/parts';
import { GlassArt, Heart, JugArt, PiggyArt, Rich, TASTE } from './art';
import { Coin } from './money';
import { Awning, type Ref } from './serve';

export type ShopTab = 'stand' | 'glasses';
/** Something of the stand that the piggy bank can pay already. */
export const canBuy = (i: AguasInfo): boolean => i.stand.some(s => !s.owned && s.cost <= i.caja);

export function LevelCard({ innerRef, info, onSay, onPlay, onShop, onMix, onClose }: { innerRef: Ref; info: AguasInfo; onSay(t: string): void; onPlay(level: number): void; onShop(t: ShopTab): void; onMix(): void; onClose(): void }) {
  const { audio } = useApp(), { level, best, max, paidToday } = info.game, [at, setAt] = useState(level);
  const hello = useMemo(() => (info.served || info.sold ? oneOf(AGUA_SAY.hello) : AGUA_SAY.first), []), using = info.glasses.find(g => g.on)!.id;
  useEffect(() => onSay(hello), []);
  return (
    <div class="cz-card s-agua__card" ref={innerRef}>
      <Awning />
      <IconButton class="cz-x" icon="close" label="Volver a la isla" sound="close" onClick={onClose} />
      <Host npc={AGUAS_HOST} text={hello} />
      <div class="s-agua__levels" role="radiogroup" aria-label="Niveles">
        {Array.from({ length: max }, (_, i) => i + 1).map(n => (
          <button key={n} type="button" role="radio" aria-checked={n === at} aria-label={`Nivel ${n}${n > level ? ', cerrado' : n <= best ? ', ganado' : ''}`} disabled={n > level} class={cx(n === at && 'is-at', n <= best && 'is-won', n > level && 'is-locked')} onClick={() => { audio.sfx('tap'); setAt(n); }}>
            {n > level ? <Icon name="lock" size={22} /> : n}{n <= best && <i><Icon name="star" size={22} /></i>}
          </button>
        ))}
      </div>
      <p class="s-agua__about"><b>Nivel {at}</b>{AGUA_LEVELS[info.stage][at - 1]}</p>
      <Button size="lg" tone="coral" icon="glass" block onClick={() => onPlay(at)}>{AGUA_UI.open}</Button>
      <DailyLine paid={paidToday} daily={info.daily}>{!paidToday && <span class="s-agua__how1">al ganar un nivel</span>}</DailyLine>
      <div class="s-agua__doors">
        <button type="button" onClick={() => { audio.sfx('open'); onShop('stand'); }}><PiggyArt size={62} /><span>{AGUA_UI.stand}</span><b>{pesos(info.caja)}</b>{canBuy(info) && <em aria-label="Puedes comprar algo"><Icon name="sparkle" size={22} /></em>}</button>
        <button type="button" onClick={() => { audio.sfx('open'); onShop('glasses'); }}><GlassArt glass={using} drink={{ ...TASTE('uva', 'fresa', 'mango'), straw: true }} parts={3} size={42} /><span>{AGUA_UI.glasses}</span></button>
        <button type="button" onClick={() => { audio.sfx('open'); onMix(); }}><JugArt size={52} /><span>{AGUA_UI.mix}</span></button>
      </div>
    </div>
  );
}

export interface Missed { who: string; what: 'drink' | 'money'; right: string; en?: boolean }

/** The pesos of the game drop into the piggy bank, and it counts them. */
function Bank({ pesos: n, caja, seen }: { pesos: number; caja: number; seen: boolean }) {
  const { audio } = useApp(), still = seen || !n || prefersReducedMotion(), before = still ? caja : caja - n, [shown, setShown] = useState(before), [hop, setHop] = useState(0);
  useEffect(() => {
    if (still) return;
    const steps = Math.min(9, Math.max(4, Math.round(n / 8))), t = Array.from({ length: steps }, (_, i) => window.setTimeout(() => { setShown(i === steps - 1 ? caja : Math.round(before + (n * (i + 1)) / steps)); setHop(i + 1); audio.agua('coin', 0.3 + (0.6 * (i + 1)) / steps); }, 900 + i * 170));
    return () => { for (const x of t) window.clearTimeout(x); };
  }, []);
  return (
    <div class="s-agua__gain">
      <span class="s-agua__drop"><PiggyArt key={hop} size={92} hop={hop > 0} />{hop > 0 && <i key={`c${hop}`}><Coin value={([5, 10, 2, 1] as const)[hop % 4]!} scale={0.7} /></i>}</span>
      <p><b>{pesos(shown)}</b><span>{AGUA_UI.saved}</span><em>+{pesos(n)}</em></p>
    </div>
  );
}

export function EndCard({ innerRef, info, res, clients, hearts, missed, seen, onSay, onAgain, onShop, onLeave }: {
  innerRef: Ref; info: AguasInfo; res: AguasResult; clients: number; hearts: number; missed: readonly Missed[]; /** Back from the shop: nothing is counted or said again. */ seen: boolean; onSay(t: string): void; onAgain(): void; onShop(): void; onLeave(): void;
}) {
  const line = useMemo(() => oneOf(res.won ? AGUA_SAY.praise : AGUA_SAY.kind), []), next = res.game?.levelUp && res.game.next !== res.game.level ? res.game.next : null, full = clients * 2;
  useEffect(() => { if (seen) return; const t = window.setTimeout(() => onSay(line), 900); return () => window.clearTimeout(t); }, []);
  return (
    <div class="cz-card cz-end s-agua__end" ref={innerRef}>
      <Ribbon tone={res.won ? 'gold' : 'sky'}>{res.won ? AGUA_UI.closed : AGUA_UI.good}</Ribbon>
      <div class="s-agua__hearts" role="img" aria-label={`${hearts} de ${full} corazones`}>
        <span>{Array.from({ length: full }, (_, i) => <i key={i} style={{ '--i': i }}><Heart state={i < hearts ? 'won' : 'lost'} size={30} /></i>)}</span>
        <b>{hearts}<small> de {full}</small></b>
      </div>
      <Bank pesos={res.pesos} caja={info.caja} seen={seen} />
      <Host small npc={AGUAS_HOST} text={line} />
      {!res.won && <p class="cz-note">{AGUA_UI.need(aguaPass(clients))}</p>}
      {!!missed.length && <ul class="s-agua__missed">{missed.map((m, i) => <li key={i}>{m.what === 'drink' ? <GlassArt drink={TASTE('mango', 'fresa')} parts={3} size={24} /> : <Coin value={10} scale={0.5} />}<span>{m.who}</span><b><Rich text={m.right} /></b></li>)}</ul>}
      {res.game && (next || !!Object.keys(res.game.reward).length) && (
        <div class="s-agua__won">
          <Got reward={res.game.reward} />
          {next && <p class="s-agua__new"><Icon name="unlock" size={24} /><span>Nivel {next}: <b>{AGUA_LEVELS[info.stage][next - 1]}</b></span></p>}
        </div>
      )}
      <div class="cz-actions">
        <Button size="lg" tone="coral" icon={next ? 'next' : 'refresh'} block onClick={onAgain}>{next ? 'Siguiente nivel' : 'Otra vez'}</Button>
        <div>
          <Button size="md" tone="honey" icon="shop" block class={cx(canBuy(info) && 'is-new')} onClick={onShop}>{AGUA_UI.stand}</Button>
          <Button size="md" variant="secondary" icon="home" block onClick={onLeave}>Salir</Button>
        </div>
      </div>
    </div>
  );
}
