/**
 * Premios: real-life treats the kids buy with pearls. On top, the ones bought and waiting to be
 * handed over (`premiosToDeliver` → `deliverCoupon`); below, the Premios on offer: turn each on or
 * off, edit, delete, create (`addCoupon`, `updateCoupon`, `deleteCoupon`).
 */
import { useEffect, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { premiosToDeliver } from '../../../core/selectors';
import type { CouponDef } from '../../../core/types';
import { useApp, useSave } from '../../app/context';
import { Button, ConfirmDialog, EmptyState, Icon, Sheet, Stepper, TextField, Toggle, confetti, cx, formatNumber, uiSound, type IconName } from '../../kit';
import { COUPON_ICONS, ChildAvatar, Choices, Section, icon, notify, type PageIntent } from './common';
import { playsElsewhere } from '../../cloud/elsewhere';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const when = (ms: number): string => { const d = new Date(ms); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const limitText = (n: number): string => (n === 0 ? 'Sin límite' : n === 1 ? '1 vez por semana' : `${n} veces por semana`);

export function PremiosPage({ intent }: { intent: PageIntent }) {
  const app = useApp();
  const toGive = useSave(save => premiosToDeliver(save));
  const coupons = useSave(save => Object.values(save.family.coupons));
  const [edit, setEdit] = useState<{ open: boolean; c: CouponDef | null }>({ open: false, c: null });
  // from Inicio: "Nuevo premio" opens the form at once
  useEffect(() => { if (intent.newPremio) setEdit({ open: true, c: null }); }, [intent.key]);

  const on = coupons.filter(c => c.active).sort((a, b) => a.price - b.price);
  const off = coupons.filter(c => !c.active).sort((a, b) => a.price - b.price);

  const deliver = (pid: string, id: string, name: string, title: string): void => {
    const away = playsElsewhere(app.game.store.get(), pid);
    if (app.ok(app.actions.deliverCoupon(pid, id)) === null) return;
    confetti({ count: 40 });
    notify({ text: away ? `¡Entregado! «${title}» para ${name}. En su juego se marca cuando su dispositivo se conecte.` : `¡Entregado! «${title}» para ${name}`, icon: 'gift', tone: 'leaf' });
  };
  const setActive = (c: CouponDef, v: boolean): void => {
    if (app.ok(app.actions.updateCoupon(c.id, { active: v })) === null) return;
    notify(v ? { text: `Ya lo ven en la isla: «${c.title}»`, icon: 'eye', tone: 'leaf' } : { text: `Escondido: «${c.title}»`, icon: 'pause', tone: 'sky' });
  };

  return (
    <div class="s-parent__stack">
      {toGive.length > 0 && (
        <Section title="Por entregar" icon="gift" tone="berry" extra={<span class="s-parent__pill">{toGive.length}</span>}>
          <ul class="s-parent__deliver">
            {toGive.map(x => (
              <li key={x.coupon.id} class="s-parent__deliver-row">
                <ChildAvatar pid={x.profileId} size={52} />
                <div class="s-parent__deliver-text">
                  <b>{x.coupon.title}</b>
                  <span>{x.profileName} · lo compró el {when(x.coupon.boughtAt)}</span>
                </div>
                <Button variant="good" size="sm" icon="check" onClick={() => deliver(x.profileId, x.coupon.id, x.profileName, x.coupon.title)}>Entregado</Button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div class="s-parent__bar-actions">
        <Button variant="primary" size="md" icon="plus" onClick={() => setEdit({ open: true, c: null })}>Nuevo premio</Button>
      </div>

      {coupons.length === 0 ? (
        <EmptyState icon="coupon" title="Aún no hay premios" text="Un premio es algo de la vida real que pueden comprar con sus perlas: elegir la película, una salida al parque…" />
      ) : (
        <>
          <Section title="Los ven en la isla" icon="eye" tone="leaf" extra={<span class="s-parent__pill">{on.length}</span>}>
            {on.length === 0
              ? <p class="s-parent__muted">Ninguno está encendido. Enciende uno de abajo para que puedan comprarlo con Nana Coco.</p>
              : <ul class="s-parent__coupons">{on.map(c => <CouponRow key={c.id} c={c} onEdit={() => setEdit({ open: true, c })} onActive={v => setActive(c, v)} />)}</ul>}
          </Section>
          {off.length > 0 && (
            <Section title="Apagados" icon="pause" tone="paper" extra={<span class="s-parent__pill">{off.length}</span>}>
              <p class="s-parent__muted">No salen en la isla hasta que los enciendas.</p>
              <ul class="s-parent__coupons">{off.map(c => <CouponRow key={c.id} c={c} onEdit={() => setEdit({ open: true, c })} onActive={v => setActive(c, v)} />)}</ul>
            </Section>
          )}
        </>
      )}
      <CouponEditor open={edit.open} c={edit.c} onClose={() => setEdit(e => ({ ...e, open: false }))} />
    </div>
  );
}

function CouponRow({ c, onEdit, onActive }: { c: CouponDef; onEdit: () => void; onActive: (v: boolean) => void }) {
  return (
    <li class={cx('s-parent__coupon', !c.active && 'is-off')}>
      <button type="button" class="s-parent__task-main" onClick={onEdit} aria-label={`Editar ${c.title}`}>
        <span class={cx('s-parent__task-medal', c.active ? 'tone-lilac' : 'tone-paper')} aria-hidden="true"><Icon name={icon(c.icon, 'gift')} size={34} /></span>
        <span class="s-parent__task-text">
          <span class="s-parent__task-title">{c.title}</span>
          <span class="s-parent__task-meta">
            <span class="s-parent__price"><Icon name="pearl" size={22} />{formatNumber(c.price)}</span>
            <span class="s-parent__tag"><Icon name="calendar" size={18} />{limitText(c.weeklyLimit)}</span>
          </span>
        </span>
      </button>
      <Toggle class="s-parent__coupon-toggle" label={c.active ? 'Encendido' : 'Apagado'} checked={c.active} onChange={onActive} />
    </li>
  );
}

const PRICE_PRESETS = [50, 100, 150, 200, 300, 500];

function CouponEditor({ open, c, onClose }: { open: boolean; c: CouponDef | null; onClose: () => void }) {
  const app = useApp();
  const [title, setTitle] = useState('');
  const [ic, setIc] = useState<IconName>('gift');
  const [price, setPrice] = useState(150);
  const [limit, setLimit] = useState<number>(CONFIG.couponWeeklyLimit);
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(c?.title ?? '');
    setIc(icon(c?.icon, 'gift'));
    setPrice(c?.price ?? 150);
    setLimit(c?.weeklyLimit ?? CONFIG.couponWeeklyLimit);
    setActive(c?.active ?? true);
    setError('');
  }, [open, c?.id]);

  const save = (): void => {
    const t = title.trim();
    if (!t) { setError('Escribe cuál es el premio'); uiSound('error'); return; }
    const input = { title: t, icon: ic, price, weeklyLimit: limit, active };
    const r = c ? app.ok(app.actions.updateCoupon(c.id, input)) : app.ok(app.actions.addCoupon(input));
    if (!r) return;
    uiSound('success');
    notify({ text: c ? 'Premio guardado' : `¡Nuevo premio! «${r.title}»`, icon: 'coupon', tone: 'leaf' });
    onClose();
  };
  const remove = (): void => {
    setAsking(false);
    if (!c || app.ok(app.actions.deleteCoupon(c.id)) === null) return;
    notify({ text: 'Premio borrado', icon: 'trash', tone: 'coral' });
    onClose();
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title={c ? 'Editar premio' : 'Nuevo premio'} icon="coupon" iconTone="lilac" size="lg" class="s-parent-editor"
        footer={
          <div class="s-parent-editor__foot">
            {c && <Button variant="ghost" size="md" icon="trash" onClick={() => setAsking(true)} class="s-parent__danger-ghost">Borrar</Button>}
            <Button variant="primary" size="lg" icon="check" onClick={save} class="s-parent-editor__save">Guardar</Button>
          </div>
        }>
        <div class="s-parent-editor__form">
          <div class="s-parent-editor__title-row">
            <span class="s-parent-editor__preview is-lilac" aria-hidden="true"><Icon name={ic} size={44} /></span>
            <TextField label="¿Qué premio es?" value={title} placeholder="Ej. Elegir la película" maxLength={CONFIG.limits.taskTitleMax}
              error={error || undefined} hint={error ? undefined : 'Algo de la vida real que les guste'} autoFocus={!c}
              onInput={v => { setTitle(v); if (error) setError(''); }} onEnter={save} />
          </div>
          <div class="s-parent__choices">
            <Choices<number>
              label="¿Cuántas perlas cuesta?"
              value={price}
              onChange={setPrice}
              size="sm"
              options={PRICE_PRESETS.map(p => ({ value: p, label: formatNumber(p), icon: 'pearl' as IconName }))}
            />
            <Stepper label="O ajústalo" value={price} onChange={setPrice} min={10} max={5000} step={10} format={n => `${formatNumber(n)} perlas`} />
            <span class="k-field__hint">Como referencia: un día con todas sus tareas da unas 100 a 150 perlas.</span>
          </div>
          <Stepper label="¿Cuántas veces por semana?" value={limit} onChange={setLimit} min={0} max={7} format={n => (n === 0 ? 'Sin límite' : `${n} por semana`)} />
          <div class="s-parent__choices">
            <span class="k-field__label">Dibujo</span>
            <div class="s-parent-editor__icons" role="radiogroup" aria-label="Dibujo del premio">
              {COUPON_ICONS.map(x => (
                <button key={x} type="button" role="radio" aria-checked={ic === x} aria-label={x}
                  class={cx('s-parent-editor__icon', ic === x && 'is-on')} onClick={() => { uiSound('tap'); setIc(x); }}>
                  <Icon name={x} size={32} />
                </button>
              ))}
            </div>
          </div>
          <Toggle icon="eye" label="Lo ven en la isla" hint={active ? 'Pueden comprarlo con Nana Coco' : 'Guardado, pero escondido'} checked={active} onChange={setActive} />
        </div>
      </Sheet>
      <ConfirmDialog open={asking} title="¿Borrar este premio?" message={<>«{c?.title}» deja de salir en la isla. Los que ya compraron siguen por entregar.</>}
        icon="trash" iconTone="coral" confirmLabel="Borrar" confirmVariant="warn" confirmIcon="trash" onConfirm={remove} onCancel={() => setAsking(false)} />
    </>
  );
}

