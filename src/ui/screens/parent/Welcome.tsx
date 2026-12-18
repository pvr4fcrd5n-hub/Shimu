/**
 * First visit (after the PIN is created): three short steps. 1 what Shimu is, 2 the "Vacaciones"
 * routine in one tap (`addRoutine`), 3 done (`completeSetup`, which also prepares the suggested
 * Premios, turned off).
 */
import { useState } from 'preact/hooks';
import { useApp, useSave } from '../../app/context';
import { Button, Icon, confetti, cx, type IconName, type Tone } from '../../kit';
import { Lumi } from '../../hud/Lumi';
import { icon, TIMES, notify } from './common';

const STEPS = ['what', 'routine', 'done'] as const;
type WStep = typeof STEPS[number];

const POINTS: { icon: IconName; tone: Tone; title: string; text: string }[] = [
  { icon: 'quests', tone: 'leaf', title: 'Su día real es la aventura', text: 'Tú pones tareas de verdad. Al hacerlas, ganan Perlas y Estrellas en la isla.' },
  { icon: 'check', tone: 'sky', title: 'Tú decides', text: 'Puedes aprobar cada tarea antes de que cuente, o confiar en su palabra.' },
  { icon: 'heart', tone: 'berry', title: 'Tranquilo y seguro', text: 'Sin anuncios, sin compras y sin chat. Todo se queda en este aparato.' },
];

export function Welcome({ onDone }: { onDone: () => void }) {
  const app = useApp();
  const [step, setStep] = useState<WStep>('what');
  const at = STEPS.indexOf(step);
  const routine = app.game.data.routines.find(r => r.id === 'vacaciones');
  const taskCount = useSave(save => Object.keys(save.family.tasks).length);
  const kids = useSave(save => save.order.length);
  const [added, setAdded] = useState<number | null>(null);

  const add = (): void => {
    const n = app.ok(app.actions.addRoutine('vacaciones'));
    if (n === null) return;
    setAdded(n);
    confetti({ count: 60 });
    notify({ text: n ? `¡Listo! ${n} tareas para cada día` : 'Ya tenías estas tareas', icon: 'check', tone: 'leaf' });
    setTimeout(() => setStep('done'), 700);
  };

  const finish = (): void => {
    if (app.ok(app.actions.completeSetup()) === null) return;
    confetti({ count: 90 });
    onDone();
  };

  return (
    <div class="s-parent-welcome">
      <div class="s-parent-welcome__dots" aria-label={`Paso ${at + 1} de 3`} role="img">
        {STEPS.map((s, i) => <span key={s} class={cx(i === at && 'is-on', i < at && 'is-done')} />)}
      </div>

      {step === 'what' && (
        <div class="s-parent-welcome__page" key="what">
          <div class="s-parent-welcome__hero">
            <Lumi mood="cheer" size={96} />
            <div>
              <h2 class="s-parent-welcome__title">Así funciona Shimu</h2>
              <p class="s-parent-welcome__sub">Un minuto y queda listo.</p>
            </div>
          </div>
          <ul class="s-parent-welcome__points">
            {POINTS.map(p => (
              <li key={p.title}>
                <span class={cx('s-parent-welcome__pmedal', `tone-${p.tone}`)} aria-hidden="true"><Icon name={p.icon} size={32} /></span>
                <span><b>{p.title}</b><span>{p.text}</span></span>
              </li>
            ))}
          </ul>
          <div class="s-parent-welcome__actions">
            <Button variant="primary" size="lg" iconRight="next" block onClick={() => setStep('routine')}>Siguiente</Button>
          </div>
        </div>
      )}

      {step === 'routine' && routine && (
        <div class="s-parent-welcome__page" key="routine">
          <div class="s-parent-welcome__hero">
            <Lumi mood="happy" size={88} />
            <div>
              <h2 class="s-parent-welcome__title">Sus primeras tareas</h2>
              <p class="s-parent-welcome__sub">Empieza con la rutina de vacaciones. Luego puedes cambiarla.</p>
            </div>
          </div>
          <div class="s-parent-welcome__routine">
            <div class="s-parent-welcome__rhead">
              <span class="s-parent-welcome__pmedal tone-sky" aria-hidden="true"><Icon name="sun" size={32} /></span>
              <span><b>{routine.name}</b><span>Todos los días · {kids > 1 ? 'para todos' : 'para tu peque'}</span></span>
            </div>
            <ul class="s-parent-welcome__tasks">
              {routine.tasks.map((t, i) => {
                const tod = TIMES.find(x => x.value === (t.timeOfDay ?? 'any'));
                return (
                  <li key={i}>
                    <Icon name={icon(t.icon)} size={30} />
                    <span>{t.title}</span>
                    {tod && <span class={cx('s-parent__tod', `tone-${tod.tone}`)}><Icon name={tod.icon} size={18} />{tod.label}</span>}
                  </li>
                );
              })}
            </ul>
          </div>
          <div class="s-parent-welcome__actions">
            <Button variant="good" size="lg" icon={added !== null ? 'check' : 'plus'} block disabled={added !== null} onClick={add}>
              {added !== null ? '¡Agregada!' : 'Agregar Vacaciones'}
            </Button>
            <Button variant="ghost" size="md" onClick={() => setStep('done')}>
              {taskCount > 0 ? 'Seguir' : 'Lo hago después'}
            </Button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div class="s-parent-welcome__page" key="done">
          <div class="s-parent-welcome__hero is-center">
            <Lumi mood="cheer" size={110} glow />
            <h2 class="s-parent-welcome__title">¡Todo listo!</h2>
            <p class="s-parent-welcome__sub">
              {taskCount > 0 ? `Hoy ya verán ${taskCount === 1 ? 'su tarea' : `sus ${taskCount} tareas`} en «Mi día».` : 'Cuando quieras, agrega tareas en «Tareas».'}
            </p>
          </div>
          <ul class="s-parent-welcome__points is-tips">
            <li><span class="s-parent-welcome__pmedal tone-honey" aria-hidden="true"><Icon name="parent" size={30} /></span><span><b>Para volver</b><span>Toca «Zona de papás» en el menú del personaje o en la pantalla de inicio.</span></span></li>
            <li><span class="s-parent-welcome__pmedal tone-lilac" aria-hidden="true"><Icon name="coupon" size={30} /></span><span><b>Premios</b><span>Te dejamos ideas de premios, apagadas. Enciende las que quieras ofrecer.</span></span></li>
            <li><span class="s-parent-welcome__pmedal tone-leaf" aria-hidden="true"><Icon name="save" size={30} /></span><span><b>Respaldo</b><span>Guarda el código de respaldo de vez en cuando.</span></span></li>
          </ul>
          <div class="s-parent-welcome__actions">
            <Button variant="primary" size="lg" icon="check" block onClick={finish}>Empezar</Button>
          </div>
        </div>
      )}
    </div>
  );
}
