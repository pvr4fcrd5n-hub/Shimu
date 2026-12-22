/**
 * Settings (`settings`, modal): sound and music volume, read-aloud (with a "Probar" button and the
 * voice speed), image quality and "Menos movimiento". Saved on this device (`updateSettings`).
 */
import type { DeviceSettings } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useSave } from '../app/context';
import { Button, Icon, Panel, Segmented, Slider, Toggle, type IconName } from '../kit';
import { VOICE_TRY } from '../spoken';
import './Settings.css';

type Quality = DeviceSettings['quality'];
const QUALITY: { value: Quality; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'low', label: 'Ligera' },
  { value: 'medium', label: 'Normal' },
  { value: 'high', label: 'Alta' },
];
type Speed = 'slow' | 'normal' | 'fast';
const SPEED: { value: Speed; label: string; rate: number }[] = [
  { value: 'slow', label: 'Despacio', rate: 0.8 },
  { value: 'normal', label: 'Normal', rate: 0.95 },
  { value: 'fast', label: 'Rápido', rate: 1.1 },
];
const speedOf = (rate: number): Speed => (rate < 0.88 ? 'slow' : rate > 1.03 ? 'fast' : 'normal');
const pct = (v: number): string => `${Math.round(v * 100)} %`;

function Group({ icon, title, children }: { icon: IconName; title: string; children: preact.ComponentChildren }) {
  return (
    <section class="st-group">
      <h3 class="st-group__title"><Icon name={icon} size={26} />{title}</h3>
      <div class="st-group__body">{children}</div>
    </section>
  );
}

function SettingsScreen({ close }: ScreenComponentProps<'settings'>) {
  const app = useApp();
  const s = useSave(save => save.settings);
  const set = (patch: Partial<DeviceSettings>): void => { app.ok(app.actions.updateSettings(patch)); };

  return (
    <Panel title="Ajustes" icon="settings" iconTone="lilac" onClose={close} class="st-panel"
      footer={<Button variant="primary" size="lg" icon="check" block onClick={close}>Listo</Button>}>
      <Group icon="speaker" title="Sonido">
        <Slider label="Efectos" value={s.sfxVolume} onChange={v => set({ sfxVolume: v })} iconMin="mute" iconMax="speaker" format={pct} />
        <Slider label="Música" value={s.musicVolume} onChange={v => set({ musicVolume: v })} iconMin="mute" iconMax="music" format={pct} />
      </Group>

      <Group icon="book" title="Voz">
        <Toggle label="Leer en voz alta" hint="Lumi lee las palabras en inglés y español" checked={s.voice} onChange={v => set({ voice: v })} />
        {s.voice && (
          <div class="st-voice">
            <Segmented label="Velocidad de la voz" options={SPEED.map(o => ({ value: o.value, label: o.label }))} value={speedOf(s.voiceRate)}
              onChange={v => set({ voiceRate: SPEED.find(o => o.value === v)!.rate })} block />
            <Button variant="secondary" icon="speaker" onClick={() => app.say(VOICE_TRY)} class="st-try">Probar</Button>
          </div>
        )}
      </Group>

      <Group icon="camera" title="Imagen">
        <Segmented label="Calidad de imagen" options={QUALITY} value={s.quality} onChange={v => set({ quality: v })} block />
        <p class="st-hint">{s.quality === 'auto' ? <>En <b>Auto</b>, el juego elige lo que este dispositivo mueve bien.</> : <>Si el juego va lento, elige <b>Auto</b> o <b>Ligera</b>.</>}</p>
        <Toggle label="Menos movimiento" hint="Menos brincos y animaciones" checked={s.reducedMotion} onChange={v => set({ reducedMotion: v })} />
      </Group>
    </Panel>
  );
}

defineScreen({ id: 'settings', layout: 'modal', component: SettingsScreen });
