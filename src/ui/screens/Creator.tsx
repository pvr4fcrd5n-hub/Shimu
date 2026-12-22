/**
 * Creator (`creator`, bare, world creator): each twin makes their animal. The preview avatar
 * stands in the 3D studio (framed above the panel on phones, left of it on tablets; drag to turn
 * it). Steps: Animalito → Colores (pelito, pancita, detalles, ojitos) → Nombre → ¡Listo!
 * With `props.profile` it changes that player's look (`relookProfile`) and skips the name.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { drawnOutfit } from '../../core/dye';
import type { AvatarSpec, SpeciesId } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useSave } from '../app/context';
import { Button, Icon, IconButton, Panel, TextField, confetti, cx, uiSound, type TabItem } from '../kit';
import { Lumi } from '../hud/Lumi';
import { ACCENT, BELLY, FUR, randomLook, speciesLook, speciesName } from './creator/looks';
import { EyesPicker, SpeciesPicker, Swatches } from './creator/Pickers';
import './Creator.css';

type Step = 'species' | 'colors' | 'name';
type ColorPart = 'fur' | 'belly' | 'accent' | 'eyes';
const NAME_MAX = 12;

/** Panel size, shared by the layout (CSS) and the 3D framing (insets). */
const portrait = (w: number, h: number): boolean => w < h * 0.9;
const panelH = (h: number): number => Math.round(Math.min(h * 0.56, 520));
const panelW = (w: number): number => Math.round(Math.min(480, Math.max(380, w * 0.4)));

const COLOR_TABS: { value: ColorPart; label: string }[] = [
  { value: 'fur', label: 'Pelito' },
  { value: 'belly', label: 'Pancita' },
  { value: 'accent', label: 'Detalles' },
  { value: 'eyes', label: 'Ojitos' },
];

/** Drag anywhere in the free area to turn the animal. */
function TurnStage() {
  const app = useApp();
  const last = useRef<number | null>(null);
  const [used, setUsed] = useState(false);
  return (
    <div
      class="c-stage"
      onPointerDown={e => { last.current = e.clientX; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
      onPointerMove={e => {
        if (last.current === null) return;
        const dx = e.clientX - last.current;
        last.current = e.clientX;
        if (dx) { app.world.turn(dx); if (!used) setUsed(true); }
      }}
      onPointerUp={() => { last.current = null; }}
      onPointerCancel={() => { last.current = null; }}
    >
      {!used && (
        <span class="c-stage__hint" aria-hidden="true">
          <Icon name="back" size={20} mono />
          Desliza para girar
          <Icon name="next" size={20} mono />
        </span>
      )}
    </div>
  );
}

function CreatorScreen({ props, close }: ScreenComponentProps<'creator'>) {
  const app = useApp();
  const editing = useSave(save => (props.profile ? save.profiles[props.profile] ?? null : null), [props.profile]);
  const count = useSave(save => save.order.length);
  // the very first creator cannot be closed, unless the title waits under it ("Ya tenemos familia")
  const canClose = !!props.profile || count > 0 || app.ui.get().stack.some(e => e.id === 'title');

  const [look, setLook] = useState<AvatarSpec>(() => editing?.avatar ?? speciesLook('gatito', 'dot'));
  const [custom, setCustom] = useState(!!editing);
  const [step, setStep] = useState<Step>('species');
  const [part, setPart] = useState<ColorPart>('fur');
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);

  // the 3D studio shows every change at once
  useEffect(() => { app.world.setPreview(look, editing ? drawnOutfit(editing, editing.outfit) : undefined); }, [look]);

  const steps: Step[] = editing ? ['species', 'colors'] : ['species', 'colors', 'name'];
  const at = steps.indexOf(step);
  const last = at === steps.length - 1;
  const tabs: TabItem<Step>[] = [
    { id: 'species', label: 'Animalito', icon: 'paw' },
    { id: 'colors', label: 'Colores', icon: 'paint' },
    ...(editing ? [] : [{ id: 'name' as Step, label: 'Nombre', icon: 'pencil' as const }]),
  ];

  const pickSpecies = (id: SpeciesId): void => setLook(l => (custom ? { ...l, species: id } : speciesLook(id, l.eyes)));
  const paint = (patch: Partial<AvatarSpec>): void => { setCustom(true); setLook(l => ({ ...l, ...patch })); };
  const surprise = (): void => { uiSound('success'); setCustom(true); setLook(l => randomLook(step === 'species' ? undefined : l.species)); };

  const finish = (): void => {
    if (busy) return;
    if (editing && props.profile) {
      if (!app.ok(app.actions.relookProfile(props.profile, look))) return;
      uiSound('success');
      confetti({ count: 50 });
      close();
      return;
    }
    const clean = name.trim();
    if (!clean) {
      setStep('name');
      setNameError('Escribe tu nombre para seguir');
      setShake(n => n + 1);
      uiSound('error');
      return;
    }
    setBusy(true);
    const id = app.ok(app.actions.createProfile({ name: clean, avatar: look }));
    if (!id) { setBusy(false); return; }
    app.actions.selectProfile(id);
    uiSound('success');
    confetti({ count: 90 });
    app.ui.home();
  };

  const next = (): void => { if (last) finish(); else setStep(steps[at + 1]); };
  const back = (): void => { if (at > 0) setStep(steps[at - 1]); };

  // editing shows a close button too: keep the titles short so they stay on one or two lines
  const title = step === 'species' ? (editing ? 'Tu animalito' : '¿Qué animalito eres?')
    : step === 'colors' ? (editing ? 'Tus colores' : 'Elige tus colores') : '¿Cómo te llamas?';
  const trimmed = name.trim();

  return (
    <div class="c-screen">
      <TurnStage />
      <div class="c-badge" aria-hidden="true">
        <Lumi size={46} mood={step === 'name' && trimmed ? 'cheer' : 'happy'} />
        <span class="c-badge__text">
          {step === 'name' && trimmed ? `¡Hola, ${trimmed}!` : editing ? '¡Nuevo look!' : `¡Un ${speciesName(look.species).toLowerCase()}!`}
        </span>
      </div>
      <IconButton icon="dice" label="¡Sorpréndeme!" tone="honey" hud class="c-dice" onClick={surprise} />

      <div class="c-dock">
        <Panel
          title={title}
          icon={step === 'species' ? 'paw' : step === 'colors' ? 'paint' : 'pencil'}
          iconTone={step === 'species' ? 'peach' : step === 'colors' ? 'berry' : 'sky'}
          onClose={canClose ? close : undefined}
          closeLabel="Salir sin guardar"
          enter={false}
          headerExtra={
            <span class="c-steps" role="img" aria-label={`Paso ${at + 1} de ${steps.length}`}>
              {tabs.map((t, i) => <span key={t.id} class={cx('c-steps__dot', i === at && 'is-on', i < at && 'is-done')} />)}
            </span>
          }
          footer={
            <div class="c-foot">
              {at > 0 ? <Button variant="secondary" icon="back" onClick={back}>Atrás</Button> : <span />}
              <Button variant={last ? 'good' : 'primary'} size="lg" iconRight={last ? undefined : 'next'} icon={last ? 'check' : undefined}
                busy={busy} onClick={next} sound={last ? false : 'tap'} class="c-next">
                {last ? (editing ? 'Guardar' : '¡Listo!') : 'Siguiente'}
              </Button>
            </div>
          }
          class="c-panel"
        >
          {step === 'species' && <SpeciesPicker look={look} custom={custom} onPick={pickSpecies} />}
          {step === 'colors' && (
            <div class="c-colors">
              <div class="c-parts" role="tablist" aria-label="Qué pintar">
                {COLOR_TABS.map(t => (
                  <button key={t.value} type="button" role="tab" aria-selected={part === t.value} class={cx('c-part', part === t.value && 'is-on')}
                    onClick={() => { if (part !== t.value) { uiSound('tap'); setPart(t.value); } }}>
                    {t.value === 'eyes'
                      ? <span class="c-part__eye" aria-hidden="true"><Icon name="eye" size={26} /></span>
                      : <span class="c-part__dot" style={{ '--sw': look[t.value] } as Record<string, string>} aria-hidden="true" />}
                    <span class="c-part__label">{t.label}</span>
                  </button>
                ))}
              </div>
              {part === 'fur' && <Swatches list={FUR} value={look.fur} onPick={hex => paint({ fur: hex })} label="Pelito" />}
              {part === 'belly' && <Swatches list={BELLY} value={look.belly} onPick={hex => paint({ belly: hex })} label="Pancita" />}
              {part === 'accent' && <Swatches list={ACCENT} value={look.accent} onPick={hex => paint({ accent: hex })} label="Detalles" />}
              {part === 'eyes' && <EyesPicker value={look.eyes} onPick={eyes => setLook(l => ({ ...l, eyes }))} />}
            </div>
          )}
          {step === 'name' && (
            <div class={cx('c-name', shake > 0 && 'is-shake')} key={shake}>
              <TextField label="Tu nombre" value={name} maxLength={NAME_MAX} showCount autoFocus icon="pencil"
                placeholder="Escribe aquí" error={nameError}
                onInput={v => { setName(v.replace(/\s+/g, ' ').slice(0, NAME_MAX)); if (nameError) setNameError(undefined); }}
                onEnter={finish} />
              <p class="c-name__tip">Así te van a llamar tus amigos de la isla.</p>
              <div class={cx('c-plate', !trimmed && 'is-empty')} style={{ '--acc': look.accent, '--fur': look.fur } as Record<string, string>} aria-hidden="true">
                <span class="c-plate__tape" />
                <span class="c-plate__name">{trimmed || '¿…?'}</span>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

defineScreen({
  id: 'creator',
  layout: 'bare',
  world: 'creator',
  insets: (w, h) => (portrait(w, h) ? { bottom: panelH(h) + 12, top: 64 } : { right: panelW(w) + 24 }),
  component: CreatorScreen,
});
