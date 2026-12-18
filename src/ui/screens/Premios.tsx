/**
 * Premios (`premios`, full): real-life treats the parents offer, bought with pearls (confirm first),
 * and "Mis premios" waiting for the parents to deliver them. Hosted by Nana Coco.
 */
import { useRef, useState } from 'preact/hooks';
import { premios } from '../../core/selectors';
import type { CouponView } from '../../core/shop';
import type { CouponInstance } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { AvatarFrame, Button, Chip, ConfirmDialog, EmptyState, Icon, Panel, Tabs, confetti, cx, formatNumber, uiSound } from '../kit';
import { centerOf, iconOr } from './quests/shared';
import './Premios.css';

type TabId = 'offers' | 'mine';

function PremiosScreen({ close }: ScreenComponentProps<'premios'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const info = useSave((s, env) => (pid ? premios(s, env, pid) : null), [pid]);
  const icons = useSave(s => s.family.coupons);
  const coco = useThumb({ kind: 'npc', npc: 'coco', size: 160 });
  const [tab, setTab] = useState<TabId>('offers');
  const [asking, setAsking] = useState<CouponView | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const fromRef = useRef<{ x: number; y: number } | undefined>(undefined);

  if (!info || !profile) return null;
  const pearls = profile.wallet.pearls;
  const waiting = info.mine.filter(c => c.status === 'pending');
  const enjoyed = info.mine.filter(c => c.status === 'delivered').slice(0, 6);

  const buy = (): void => {
    const c = asking;
    setAsking(null);
    if (!c) return;
    const inst = app.ok(app.actions.buyCoupon(c.id));
    if (!inst) return;
    confetti({ origin: fromRef.current, count: 90 });
    setFresh(inst.id);
    setTab('mine');
  };

  return (
    <Panel
      title="Premios"
      icon="coupon"
      iconTone="peach"
      onClose={close}
      class="s-prem"
      headerExtra={<Chip icon="pearl" value={pearls} label="Perlas" size="sm" fxTarget="pearl" />}
      tabs={
        <Tabs
          items={[
            { id: 'offers', label: 'Para cambiar', icon: 'gift' },
            { id: 'mine', label: 'Mis premios', icon: 'coupon', count: waiting.length || undefined },
          ]}
          value={tab}
          onChange={setTab}
          label="Premios"
          tone="peach"
          idBase="s-prem"
        />
      }
    >
      <div class="s-prem__coco">
        <AvatarFrame src={coco} label="Nana Coco" size={68} tone="peach" />
        <p class="s-prem__say">
          <b>Nana Coco</b>
          {tab === 'offers'
            ? 'Cambia tus perlas por premios de verdad, corazón.'
            : fresh && waiting.some(c => c.id === fresh) ? '¡Es tuyo! Enséñaselo a tus papás.'
            : waiting.length ? 'Tus papás te los dan cuando puedan. ¡Ten paciencia!' : 'Aquí guardo los premios que cambies.'}
        </p>
      </div>
      <div role="tabpanel" id={`s-prem-panel-${tab}`} aria-labelledby={`s-prem-tab-${tab}`}>
        {tab === 'offers' ? (
          info.offers.length ? (
            <div class="s-prem__grid">
              {info.offers.map((c, i) => (
                <Offer key={c.id} c={c} pearls={pearls} index={i} onAsk={(from) => { fromRef.current = from; setAsking(c); }} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="coupon"
              title="Aún no hay premios"
              text="Tus papás pueden ponerlos en la Zona de papás. Mientras, ¡junta perlas!"
              action={<Button variant="secondary" icon="parent" onClick={() => app.ui.open('parent', { page: 'premios' })}>Zona de papás</Button>}
              class="s-prem__empty"
            />
          )
        ) : waiting.length || enjoyed.length ? (
          <div class="s-prem__mine">
            {waiting.length > 0 && (
              <section>
                <h3 class="s-prem__h"><Icon name="gift" size={26} />Para disfrutar</h3>
                <div class="s-prem__grid">
                  {waiting.map((c, i) => <Mine key={c.id} c={c} icon={icons[c.couponId]?.icon} index={i} fresh={c.id === fresh} />)}
                </div>
              </section>
            )}
            {enjoyed.length > 0 && (
              <section>
                <h3 class="s-prem__h"><Icon name="heart" size={26} />Ya los disfrutaste</h3>
                <div class="s-prem__grid">
                  {enjoyed.map((c, i) => <Mine key={c.id} c={c} icon={icons[c.couponId]?.icon} index={i} />)}
                </div>
              </section>
            )}
          </div>
        ) : (
          <EmptyState
            icon="gift"
            title="Aún no tienes premios"
            text="Cuando cambies tus perlas por un premio, aparece aquí."
            action={<Button variant="secondary" icon="gift" onClick={() => setTab('offers')}>Ver premios</Button>}
            class="s-prem__empty"
          />
        )}
      </div>
      <ConfirmDialog
        open={!!asking}
        title={asking ? `¿Cambiar por “${asking.title}”?` : ''}
        icon={iconOr(asking?.icon, 'coupon')}
        iconTone="peach"
        message={asking ? (
          <span class="s-prem__confirm">
            Cuesta <b><Icon name="pearl" size={24} />{formatNumber(asking.price)}</b>. Te quedan <b><Icon name="pearl" size={24} />{formatNumber(pearls - asking.price)}</b>.
          </span>
        ) : null}
        confirmLabel="¡Sí, lo quiero!"
        confirmIcon="check"
        confirmVariant="good"
        cancelLabel="Ahora no"
        onConfirm={buy}
        onCancel={() => setAsking(null)}
      />
    </Panel>
  );
}

function Offer({ c, pearls, index, onAsk }: { c: CouponView; pearls: number; index: number; onAsk: (from?: { x: number; y: number }) => void }) {
  const ref = useRef<HTMLElement>(null);
  const limited = c.weeklyLimit > 0 && c.boughtThisWeek >= c.weeklyLimit;
  const short = Math.max(0, c.price - pearls);
  const [nope, setNope] = useState(0);
  const tap = (): void => {
    if (c.canBuy) { onAsk(centerOf(ref.current?.querySelector('.s-prem__buy'))); return; }
    uiSound('error');
    setNope(n => n + 1);
  };
  return (
    <article ref={ref} class={cx('s-prem__ticket', limited && 'is-limited', !limited && short > 0 && 'is-short')} style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }} aria-label={c.title}>
      <div class="s-prem__paper">
      <div class="s-prem__art" aria-hidden="true"><Icon name={iconOr(c.icon, 'gift')} size={60} /></div>
      <div class="s-prem__body">
        <h3 class="s-prem__title">{c.title}</h3>
        <p class="s-prem__price"><Icon name="pearl" size={28} /><b>{formatNumber(c.price)}</b></p>
        {c.weeklyLimit > 0 && (
          <p class="s-prem__week">
            {Array.from({ length: c.weeklyLimit }, (_, i) => <i key={i} class={cx(i < c.boughtThisWeek && 'is-used')} />)}
            {limited ? 'Ya los cambiaste esta semana' : c.weeklyLimit - c.boughtThisWeek === 1 ? 'Queda 1 esta semana' : `Quedan ${c.weeklyLimit - c.boughtThisWeek} esta semana`}
          </p>
        )}
        <div class={cx('s-prem__act', nope > 0 && 'is-nope')} key={nope}>
          {limited ? (
            <span class="s-prem__note"><Icon name="calendar" size={22} />Otra vez la próxima semana</span>
          ) : short > 0 ? (
            <Button variant="secondary" size="md" icon="lock" onClick={tap} sound={false} class="s-prem__buy is-locked" block>
              Te faltan {formatNumber(short)}
            </Button>
          ) : (
            <Button variant="primary" size="md" icon="coupon" onClick={tap} class="s-prem__buy" block>Cambiar</Button>
          )}
        </div>
      </div>
      </div>
    </article>
  );
}

function Mine({ c, icon, index, fresh }: { c: CouponInstance; icon?: string; index: number; fresh?: boolean }) {
  const done = c.status === 'delivered';
  return (
    <article class={cx('s-prem__ticket is-mine', done && 'is-delivered', fresh && 'is-fresh')} style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }} aria-label={c.title}>
      <div class="s-prem__paper">
      <div class="s-prem__art" aria-hidden="true"><Icon name={iconOr(icon, 'gift')} size={60} /></div>
      <div class="s-prem__body">
        <h3 class="s-prem__title">{c.title}</h3>
        <span class={cx('s-prem__stamp', done ? 'is-done' : 'is-wait')}>
          <Icon name={done ? 'check' : 'clock'} size={20} mono={done} />
          {done ? '¡Disfrutado!' : 'Esperando a papás'}
        </span>
      </div>
      </div>
    </article>
  );
}

defineScreen({ id: 'premios', layout: 'full', component: PremiosScreen });
