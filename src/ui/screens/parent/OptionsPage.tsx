/**
 * Opciones: family options (`setOptions`: approval default, passes per day, day start hour, quiet
 * hours), change the PIN (`setPin`, typed twice), and a shortcut to the device Ajustes (sound).
 */
import { useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import type { FamilyOptions } from '../../../core/types';
import { useApp, useSave } from '../../app/context';
import { Button, PinPad, Sheet, Stepper, Toggle } from '../../kit';
import { Section, notify } from './common';
import { NaturalRow } from './NaturalRow';
import { PictureRow } from './PictureRow';
import { VoicesRow } from './VoicesRow';
import { tooEasy } from './Gate';

/** "9:00 p. m." */
export function hourText(h: number): string {
  const hh = ((h % 24) + 24) % 24;
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:00 ${hh < 12 ? 'a. m.' : 'p. m.'}`;
}
const hourOf = (hm: string): number => { const h = Number(hm.split(':')[0]); return Number.isFinite(h) ? h : 0; };
const hm = (h: number): string => `${String(h).padStart(2, '0')}:00`;

export function OptionsPage() {
  const app = useApp();
  const o = useSave(save => save.family.options);
  const [pinOpen, setPinOpen] = useState(false);
  const set = (patch: Partial<FamilyOptions>): void => { app.ok(app.actions.setOptions(patch)); };
  const q = o.quietHours;

  return (
    <div class="s-parent__stack">
      <Section title="Tareas" icon="quests" tone="leaf">
        <Toggle
          icon="check"
          label="Las tareas nuevas necesitan tu OK"
          hint={o.approvalDefault ? 'Ganan su premio cuando las apruebes' : 'Ganan su premio al tocar «¡Ya lo hice!»'}
          checked={o.approvalDefault}
          onChange={v => set({ approvalDefault: v })}
        />
        <Stepper
          label="Pases «Hoy no» por día"
          value={o.dailyPasses}
          min={CONFIG.passes.min}
          max={CONFIG.passes.max}
          onChange={v => set({ dailyPasses: v })}
          format={n => (n === 0 ? 'Ninguno' : n === 1 ? '1 pase' : `${n} pases`)}
        />
        <p class="s-parent__muted">Con un pase pueden saltarse una tarea sin perder su racha.</p>
      </Section>

      <Section title="Mis metas" icon="flag" tone="lilac">
        <Toggle
          icon="flag"
          label="Las metas propias necesitan tu OK"
          hint={o.selfTasksNeedApproval ? 'Esperan hasta que contestes: no se aprueban solas' : 'Ganan su premio al tocar «¡Ya lo hice!»'}
          checked={o.selfTasksNeedApproval}
          onChange={v => set({ selfTasksNeedApproval: v })}
        />
        <p class="s-parent__muted">Son las metas que ponen los jugadores en modo Grande. El cambio vale también para las que ya tienen.</p>
      </Section>

      <Section title="El día" icon="sun" tone="honey">
        <Stepper
          label="El día nuevo empieza a las"
          value={o.dayStartHour}
          min={0}
          max={CONFIG.limits.dayStartHourMax}
          onChange={v => set({ dayStartHour: v })}
          format={hourText}
        />
        <p class="s-parent__muted">Si se desvelan, lo que hagan antes de esa hora cuenta para el día anterior.</p>
      </Section>

      <Section title="Hora de descansar" icon="moon" tone="lilac">
        <Toggle
          icon="sleep"
          label="Horas sin jugar"
          hint={q.enabled ? `De ${hourText(hourOf(q.from))} a ${hourText(hourOf(q.to))} el juego les invita a descansar` : 'Apagado: pueden jugar a cualquier hora'}
          checked={q.enabled}
          onChange={v => set({ quietHours: { ...q, enabled: v } })}
        />
        {q.enabled && (
          <div class="s-parent__two">
            <Stepper label="Desde" value={hourOf(q.from)} min={0} max={23} onChange={v => set({ quietHours: { ...q, from: hm(v) } })} format={hourText} />
            <Stepper label="Hasta" value={hourOf(q.to)} min={0} max={23} onChange={v => set({ quietHours: { ...q, to: hm(v) } })} format={hourText} />
          </div>
        )}
      </Section>

      <Section title="PIN y sonido" icon="lock" tone="sky">
        <div class="s-parent__two">
          <Button variant="secondary" size="md" icon="key" onClick={() => setPinOpen(true)}>Cambiar PIN</Button>
          <Button variant="secondary" size="md" icon="speaker" onClick={() => app.ui.open('settings', {})}>Sonido y voz</Button>
        </div>
      </Section>

      <VoicesRow />
      <NaturalRow />
      <PictureRow />

      <ChangePin open={pinOpen} onClose={() => setPinOpen(false)} />
    </div>
  );
}

function ChangePin({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const [step, setStep] = useState<'new' | 'repeat'>('new');
  const [first, setFirst] = useState('');
  const close = (): void => { setStep('new'); setFirst(''); onClose(); };
  return (
    <Sheet open={open} onClose={close} title="Cambiar PIN" icon="key" iconTone="sky" size="sm" class="s-parent-pinsheet">
      {step === 'new' ? (
        <PinPad key="new" title="PIN nuevo" hint="Elige 4 números" onComplete={pin => {
          if (tooEasy(pin)) return false;
          setFirst(pin);
          setTimeout(() => setStep('repeat'), 260);
          return true;
        }} errorText="Muy fácil de adivinar. Prueba otro." />
      ) : (
        <PinPad key="repeat" title="Repítelo" hint="Escríbelo otra vez" errorText="No son iguales. Escríbelo otra vez."
          forgotLabel="Elegir otro PIN" onForgot={() => { setFirst(''); setStep('new'); }}
          onComplete={pin => {
            if (pin !== first) return false;
            if (app.ok(app.actions.setPin(pin)) === null) return false;
            notify({ text: 'PIN cambiado', icon: 'key', tone: 'leaf' });
            setTimeout(close, 400);
            return true;
          }} />
      )}
    </Sheet>
  );
}
