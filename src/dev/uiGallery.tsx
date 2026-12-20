/* Shimu UI gallery (dev only): every kit component and icon in realistic states,
   over a pastel backdrop that fakes the 3D world. Sections: #buttons #panels
   #icons #quest #dialog #forms #items #hud-mock (#hud-talk). */
import { render, type ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '@/ui/styles/index.css';
import '@/ui/screens/Lesson.css';
import { Visual } from '@/ui/screens/lesson/visuals';
import {
  ActionButton,
  AvatarFrame,
  Badge,
  Button,
  Card,
  Chip,
  Coachmark,
  ConfirmDialog,
  Dock,
  EmptyState,
  FxHost,
  Hearts,
  HudLayer,
  Icon,
  IconButton,
  ICON_NAMES,
  ItemTile,
  LevelChip,
  NavButton,
  Panel,
  PinPad,
  ProgressBar,
  QuestCard,
  Ring,
  Segmented,
  Select,
  Sheet,
  Slider,
  SpeechBubble,
  Spinner,
  Stepper,
  Tabs,
  TextField,
  Toggle,
  ToastHost,
  confetti,
  rewardBurst,
  setUiSoundHandler,
  toast,
  type IconName,
} from '@/ui/kit';

import { CLOUD_GALLERY_CSS, CloudGallery } from './galleryCloud';
import { TITLE_GALLERY_CSS, TitleGallery } from './galleryTitle';

setUiSoundHandler((n) => {
  (window as unknown as { __sounds?: string[] }).__sounds?.push(n);
});

const GALLERY_CSS = `
.g-world { position: fixed; inset: 0; z-index: -1; overflow: hidden;
  background: linear-gradient(180deg, #bfe6f8 0%, #d9f0fb 38%, #fde9ef 54%, #a8ddf5 56%, #6fd3d8 74%, #57c3cc 100%); }
.g-world::before { content: ''; position: absolute; left: -10%; right: -10%; top: 60%; height: 34%;
  background: radial-gradient(60% 55% at 50% 45%, #b6ecc4 0 46%, #7fd494 47% 62%, #f6d9a0 63% 72%, #ffe9b8 73% 78%, transparent 79%); }
.g-cloud { position: absolute; height: 34px; border-radius: 40px; background: #fdfbff; opacity: .9; box-shadow: 30px -14px 0 4px #fdfbff, 62px 0 0 0 #fdfbff; }
.g-page { position: relative; max-width: 1180px; margin: 0 auto; padding: calc(var(--edge-t) + 76px) var(--edge-r) 120px var(--edge-l); }
.g-nav { position: absolute; top: 0; left: 0; right: 0; z-index: 15; display: flex; gap: 8px; overflow-x: auto; padding: calc(var(--edge-t)) var(--edge-r) 10px var(--edge-l); }
.g-nav a { flex: none; padding: 8px 14px; border-radius: 999px; background: var(--c-cream); box-shadow: var(--shadow-hud); font-family: var(--font-display); font-weight: 600; font-size: 15px; min-height: 40px; display: inline-flex; align-items: center; }
.g-sec { scroll-margin-top: 14px; margin-bottom: 72px; }
.g-sec > h2 { margin: 0 0 18px; }
.g-h { display: inline-block; font-size: var(--fs-xl); }
.g-row { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 14px; margin-bottom: 22px; }
.g-grid2 { display: grid; gap: 20px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); align-items: start; }
.g-cap { font-family: var(--font-display); font-weight: 600; font-size: 15px; color: var(--ink); background: rgb(255 246 228 / .85); padding: 3px 12px; border-radius: 999px; display: inline-block; margin: 0 0 10px; box-shadow: var(--hud-outline); }
.g-icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 8px; }
.g-icon { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 4px 8px; border-radius: 18px; background: var(--c-cream); box-shadow: inset 0 2px 0 #fffdf7, 0 3px 0 var(--c-paper-lip); }
.g-icon span { font-family: var(--font-display); font-size: 12px; color: var(--ink-soft); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.g-items { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 18px 10px; justify-items: center; }
.g-stack { display: flex; flex-direction: column; gap: 16px; }
.g-panelbox { height: 560px; display: flex; }
.g-frame { position: relative; height: 100vh; height: 100dvh; width: 100vw; margin-left: calc(50% - 50vw); overflow: hidden; }
.g-frame + .g-frame { margin-top: 24px; }
.g-frameworld { position: absolute; inset: 0; background: linear-gradient(180deg, #a8ddf5 0%, #cfeefb 30%, #ffe9d6 44%, #8fdde0 46%, #6fd3d8 62%, #3fafc0 100%); }
.g-island { position: absolute; left: 50%; top: 56%; width: 150%; max-width: 1400px; aspect-ratio: 2.1; translate: -50% -50%;
  background: radial-gradient(50% 50% at 50% 50%, #b6ecc4 0 52%, #9fe3b0 60%, #7fd494 66%, #f6d9a0 67% 76%, #ffe9b8 77% 80%, rgb(255 255 255 / .6) 81%, transparent 84%); }
.g-tree { position: absolute; width: 64px; height: 64px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #a6e6b4, #7fd494 55%, #4fae7b); }
.g-tree::after { content: ''; position: absolute; left: 50%; top: 88%; width: 12px; height: 22px; translate: -50% 0; border-radius: 6px; background: #c08a63; z-index: -1; }
.g-house { position: absolute; width: 120px; height: 86px; border-radius: 20px; background: #fff6e4; box-shadow: inset 0 -8px 0 #f7ebdc, 0 8px 0 rgb(104 80 156 / .2); }
.g-house::before { content: ''; position: absolute; left: -14px; right: -14px; top: -46px; height: 60px; border-radius: 30px 30px 12px 12px; background: #ff9e8a; box-shadow: inset 0 -8px 0 #e2705c; }
.g-house::after { content: ''; position: absolute; left: 44px; bottom: 0; width: 32px; height: 46px; border-radius: 16px 16px 4px 4px; background: #ffc9a3; }
.g-critter { position: absolute; width: 54px; height: 60px; }
.g-critter i { position: absolute; left: 0; right: 0; top: 0; height: 40px; border-radius: 50%; background: #ffc9a3; box-shadow: inset 0 -5px 0 rgb(0 0 0 / .05); z-index: 1; }
.g-critter b { position: absolute; left: 12px; right: 12px; bottom: 0; height: 26px; border-radius: 50% 50% 40% 40%; background: #ff9cc0; }
.g-critter i::before, .g-critter i::after { content: ''; position: absolute; top: 20px; width: 6px; height: 8px; border-radius: 50%; background: #4a3b5c; }
.g-critter i::before { left: 14px; } .g-critter i::after { right: 14px; }
.g-shadow { position: absolute; width: 60px; height: 14px; border-radius: 50%; background: rgb(104 80 156 / .22); }
.g-dialog-demo { position: relative; padding-top: 24px; }
@media (max-width: 699.98px) { .g-panelbox { height: 640px; } }
`;

function World() {
  return (
    <div class="g-world" aria-hidden="true">
      <span class="g-cloud" style={{ left: '8%', top: '9%', width: '90px' }} />
      <span class="g-cloud" style={{ left: '62%', top: '18%', width: '120px' }} />
      <span class="g-cloud" style={{ left: '30%', top: '33%', width: '70px' }} />
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ComponentChildren }) {
  return (
    <section id={id} class="g-sec">
      <h2>
        <span class="u-washi tone-lilac g-h">{title}</span>
      </h2>
      {children}
    </section>
  );
}

function Cap({ children }: { children: ComponentChildren }) {
  return <p class="g-cap">{children}</p>;
}

const NAV: Array<[IconName, string]> = [
  ['explore', 'Explorar'],
  ['quests', 'Misiones'],
  ['boxes', 'Cajas'],
  ['bag', 'Mochila'],
  ['outfits', 'Ropa'],
  ['fly', 'Volar'],
];

/* ── Buttons, chips, progress ──────────────────────────────────────────────── */
function ButtonsSection() {
  const [busy, setBusy] = useState(false);
  const [pearls, setPearls] = useState(128);
  const [nav, setNav] = useState('explore');
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => setBusy(false), 1600);
    return () => clearTimeout(t);
  }, [busy]);
  return (
    <Section id="buttons" title="Botones y fichas">
      <Cap>Variantes</Cap>
      <div class="g-row">
        <Button variant="primary" icon="play">
          ¡Vamos!
        </Button>
        <Button variant="secondary">Ahora no</Button>
        <Button variant="good" icon="check">
          ¡Ya lo hice!
        </Button>
        <Button variant="warn" icon="trash">
          Borrar
        </Button>
        <Button variant="ghost">Hoy no</Button>
      </div>
      <Cap>Tamaños, iconos, estados</Cap>
      <div class="g-row">
        <Button size="lg" icon="gift">
          Abrir cajita
        </Button>
        <Button size="md" iconRight="next" variant="secondary">
          Siguiente
        </Button>
        <Button size="sm" tone="sky" icon="speaker">
          Escuchar
        </Button>
        <Button size="sm" tone="honey" icon="star">
          Faro
        </Button>
        <Button disabled icon="lock">
          Bloqueado
        </Button>
        <Button busy={busy} onClick={() => setBusy(true)} variant="good" id="busy-btn">
          Guardar
        </Button>
      </div>
      <Cap>Botones redondos</Cap>
      <div class="g-row">
        <IconButton icon="close" label="Cerrar" size="sm" />
        <IconButton icon="settings" label="Opciones" hud />
        <IconButton icon="mail" label="Buzón" count={3} hud />
        <IconButton icon="calendar" label="Calendario" dot tone="sky" />
        <IconButton icon="camera" label="Foto" size="lg" tone="lilac" />
        <IconButton icon="speaker" label="Escuchar" tone="honey" />
        <ActionButton icon="hand" label="Hablar" pulse />
        <ActionButton icon="sparkle" label="Recoger" tone="leaf" />
      </div>
      <Cap>Fichas (toca la perla para sumar)</Cap>
      <div class="g-row">
        <Chip icon="pearl" value={pearls} label="Perlas" hud fxTarget="pearl-demo" onClick={() => setPearls((p) => p + 14)} />
        <Chip icon="star" value={36} label="Estrellas" hud />
        <Chip icon="streak" value="5 días" label="Racha" />
        <Chip icon="freeze" value={2} label="Comodines" size="sm" />
        <Chip icon="heart" value={12} label="Amistad" size="lg" />
        <LevelChip level={7} progress={0.62} hud />
      </div>
      <div class="g-row">
        <Badge count={4} />
        <Badge count={120} />
        <Badge variant="dot" />
        <Badge variant="new" />
        <Spinner />
        <Spinner showLabel label="Cargando la isla…" />
      </div>
      <Cap>Progreso</Cap>
      <div class="g-grid2" style={{ marginBottom: '22px' }}>
        <Card>
          <div class="g-stack">
            <ProgressBar value={3} max={5} label="Tareas de hoy" valueText tone="leaf" />
            <ProgressBar value={62} max={100} size="sm" tone="lilac" ariaLabel="Experiencia" />
            <ProgressBar
              value={58}
              max={100}
              size="lg"
              tone="honey"
              label="Faro de Estrellas"
              valueText="58 de 100"
              milestones={[
                { at: 20, icon: 'boxMedium', label: 'Caja' },
                { at: 50, icon: 'shirt', label: 'Ropa del equipo' },
                { at: 100, icon: 'boxBig', label: 'Cajota' },
              ]}
            />
          </div>
        </Card>
        <Card>
          <div class="g-row" style={{ marginBottom: 0, justifyContent: 'space-around' }}>
            <Ring value={3} max={5} ariaLabel="Tareas">
              3/5
            </Ring>
            <Ring value={0.8} tone="lilac" size={88} ariaLabel="Experiencia">
              <Icon name="xp" size={36} />
            </Ring>
            <Ring value={0.35} tone="honey" size={64} thickness={8} ariaLabel="Faro">
              <Icon name="star" size={28} />
            </Ring>
          </div>
        </Card>
      </div>
      <Cap>Menú de abajo</Cap>
      <Dock>
        {NAV.map(([id, label]) => (
          <NavButton key={id} icon={id} label={label} selected={nav === id} onClick={() => setNav(id)} count={id === 'quests' ? 2 : undefined} dot={id === 'boxes'} />
        ))}
      </Dock>
    </Section>
  );
}

/* ── Panels, cards, sheets, toasts ─────────────────────────────────────────── */
function PanelsSection() {
  const [tab, setTab] = useState<'hoy' | 'aventuras' | 'estudio'>('hoy');
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [seg, setSeg] = useState<'todo' | 'ropa' | 'cosas'>('todo');
  return (
    <Section id="panels" title="Paneles y tarjetas">
      <div class="g-grid2">
        <div class="g-panelbox">
          <Panel
            title="Mi día"
            icon="quests"
            onClose={() => toast({ text: 'Panel cerrado', icon: 'check' })}
            headerExtra={<Chip icon="star" value={9} label="Estrellas de hoy" size="sm" />}
            tabs={
              <Tabs
                label="Secciones"
                value={tab}
                onChange={setTab}
                items={[
                  { id: 'hoy', label: 'Tareas de hoy', icon: 'hogar', count: 3 },
                  { id: 'aventuras', label: 'Aventuras', icon: 'map' },
                  { id: 'estudio', label: 'Estudio', icon: 'estudio', dot: true },
                ]}
              />
            }
            footer={
              <Button variant="secondary" size="sm" icon="calendar">
                Ver mañana
              </Button>
            }
          >
            <div class="g-stack">
              <ProgressBar value={2} max={4} label="¡Vas muy bien!" valueText="2 de 4" tone="leaf" />
              <QuestCard icon="bed" tone="lilac" title="Tender la cama" subtitle="En la mañana" rewards={[{ icon: 'pearl', amount: 8 }, { icon: 'star', amount: 1 }, { icon: 'xp', amount: 10 }]} onPrimary={() => {}} onSecondary={() => {}} />
              <QuestCard icon="lectura" tone="berry" title="Leer 20 minutos" subtitle="En la tarde" rewards={[{ icon: 'pearl', amount: 14 }, { icon: 'star', amount: 2 }]} status="pending" />
              <QuestCard icon="tooth" tone="sky" title="Lavarme los dientes" status="done" rewards={[{ icon: 'pearl', amount: 8 }]} />
            </div>
          </Panel>
        </div>
        <div class="g-stack">
          <Card>
            <h3 class="t-heading">Tarjeta de papel</h3>
            <p class="t-body t-soft">Crema con un borde lila suave. Para leer, Andika de 17 px o más.</p>
          </Card>
          <Card stitched tone="honey" padding="lg">
            <div class="u-row u-gap-3">
              <Icon name="mail" size={44} />
              <div>
                <h3 class="t-heading">¡Tienes una carta!</h3>
                <p class="t-body t-soft">Mimi la dejó en tu buzón.</p>
              </div>
            </div>
          </Card>
          <Card padding="none">
            <EmptyState
              icon="shell"
              title="Tu álbum está vacío"
              text="Busca conchas en la playa y aparecerán aquí."
              action={
                <Button size="sm" icon="explore">
                  Explorar
                </Button>
              }
            />
          </Card>
          <Card>
            <Segmented
              label="Filtro"
              block
              value={seg}
              onChange={setSeg}
              options={[
                { value: 'todo', label: 'Todo' },
                { value: 'ropa', label: 'Ropa', icon: 'shirt' },
                { value: 'cosas', label: 'Cosas', icon: 'shell' },
              ]}
            />
          </Card>
          <div class="g-row">
            <Button icon="info" tone="sky" onClick={() => setSheet(true)} id="open-sheet">
              Abrir hoja
            </Button>
            <Button icon="trash" variant="warn" onClick={() => setConfirm(true)} id="open-confirm">
              ¿Borrar?
            </Button>
            <Button variant="secondary" icon="sparkle" onClick={() => toast({ text: '¡Bien hecho! Ganaste 14 perlas', icon: 'pearl', tone: 'berry' })} id="open-toast">
              Aviso
            </Button>
          </div>
        </div>
      </div>
      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Cajita de bienvenida"
        icon="boxSmall"
        iconTone="leaf"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSheet(false)}>
              Luego
            </Button>
            <Button icon="gift" onClick={() => setSheet(false)}>
              ¡Abrir!
            </Button>
          </>
        }
      >
        <p class="t-body">Adentro hay una prenda sorpresa y unas perlas. ¿La abrimos ahora?</p>
        <div class="g-row" style={{ marginTop: '16px', justifyContent: 'center' }}>
          <ItemTile label="Sombrero de sol" showLabel rarity={2} thumb={<Icon name="hat" />} isNew />
          <ItemTile label="Perlas" showLabel rarity={1} thumb={<Icon name="pearl" />} count={12} />
        </div>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        title="¿Borrar esta tarea?"
        message="Se quita de la lista de mañana. Las estrellas que ya ganaste se quedan."
        icon="trash"
        iconTone="coral"
        confirmLabel="Sí, borrar"
        confirmVariant="warn"
        onConfirm={() => setConfirm(false)}
        onCancel={() => setConfirm(false)}
      />
    </Section>
  );
}

/* ── Icons ─────────────────────────────────────────────────────────────────── */
function IconsSection() {
  return (
    <Section id="icons" title="Iconos">
      <div class="g-row">
        <Card padding="sm">
          <div class="u-row u-gap-4 u-wrap">
            <Icon name="pearl" size={64} title="Perla" />
            <Icon name="star" size={64} title="Estrella" />
            <Icon name="heart" size={64} title="Corazón" />
            <Icon name="pearl" size={32} />
            <Icon name="star" size={32} />
            <Icon name="heart" size={32} />
            <Icon name="pearl" size={20} />
            <Icon name="star" size={20} />
            <Icon name="heart" size={20} />
          </div>
        </Card>
        <Card padding="sm">
          <div class="u-row u-gap-3">
            <Icon name="home" size={32} mono />
            <Icon name="settings" size={32} mono />
            <Icon name="mail" size={32} mono />
            <Icon name="no-existe" size={32} />
            <span class="t-caption t-soft">mono · nombre desconocido</span>
          </div>
        </Card>
      </div>
      <div class="g-icons">
        {ICON_NAMES.map((n) => (
          <div class="g-icon" key={n}>
            <Icon name={n} size={40} />
            <span>{n}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ── Quests, rewards ───────────────────────────────────────────────────────── */
function QuestSection() {
  const [pearls, setPearls] = useState(240);
  const [stars, setStars] = useState(18);
  const [busy, setBusy] = useState(false);
  const celebrate = (from: Element | null) => {
    if (!from) return;
    rewardBurst({ from, to: 'pearl-q', icon: 'pearl', amount: 14, onArrive: () => setPearls((p) => p + 14) });
    setTimeout(() => rewardBurst({ from, to: 'star-q', icon: 'star', amount: 2, onArrive: () => setStars((s) => s + 2) }), 240);
  };
  return (
    <Section id="quest" title="Misiones y premios">
      <div class="g-row">
        <Chip icon="pearl" value={pearls} label="Perlas" hud fxTarget="pearl-q" />
        <Chip icon="star" value={stars} label="Estrellas" hud fxTarget="star-q" />
        <Button size="sm" tone="honey" icon="sparkle" onClick={() => confetti()} id="fire-confetti">
          Confeti
        </Button>
      </div>
      <div class="g-grid2">
        <div class="g-stack">
          <QuestCard
            icon="broom"
            tone="leaf"
            title="Recoger mi cuarto"
            subtitle="En la tarde · grande"
            rewards={[
              { icon: 'pearl', amount: 14, label: 'perlas' },
              { icon: 'star', amount: 2, label: 'estrellas' },
              { icon: 'xp', amount: 18, label: 'experiencia' },
            ]}
            busy={busy}
            onPrimary={() => {
              setBusy(true);
              setTimeout(() => {
                setBusy(false);
                celebrate(document.querySelector('#quest .k-quest__primary'));
              }, 500);
            }}
            onSecondary={() => toast({ text: 'Está bien, hoy no.', icon: 'moon' })}
          />
          <QuestCard icon="lectura" tone="berry" title="Leer 20 minutos" subtitle="Lo revisan papá o mamá" status="pending" rewards={[{ icon: 'pearl', amount: 14 }, { icon: 'star', amount: 2 }]} />
        </div>
        <div class="g-stack">
          <QuestCard icon="tooth" tone="sky" title="Lavarme los dientes" subtitle="En la noche" status="done" rewards={[{ icon: 'pearl', amount: 8 }, { icon: 'star', amount: 1 }]} />
          <QuestCard icon="plate" tone="peach" title="Ayudar a poner la mesa" status="passed" rewards={[{ icon: 'pearl', amount: 8 }]} />
          <QuestCard icon="shell" tone="sky" title="Encuentra 3 conchas en la playa" subtitle="Aventura · con Capitán Brisa" progress={{ value: 2, max: 3 }} rewards={[{ icon: 'pearl', amount: 10 }, { icon: 'xp', amount: 12 }]} />
        </div>
      </div>
      <div style={{ height: '22px' }} />
      <Cap>Siguiente misión (versión compacta del HUD)</Cap>
      <div style={{ maxWidth: '640px' }}>
        <QuestCard compact icon="bed" tone="lilac" title="Tender la cama" rewards={[{ icon: 'pearl', amount: 8 }, { icon: 'star', amount: 1 }]} onPrimary={() => celebrate(document.querySelector('.g-sec .k-quest--compact .k-quest__primary'))} onSecondary={() => {}} />
      </div>
    </Section>
  );
}

/* ── Dialogue ──────────────────────────────────────────────────────────────── */
function DialogSection() {
  const lines = ['¡Hola! Soy Tula. Cuido los libros de la isla.', '¿Me ayudas a encontrar un libro azul? Creo que se cayó cerca de la playa.'];
  const [i, setI] = useState(0);
  const [coach, setCoach] = useState(false);
  return (
    <Section id="dialog" title="Diálogos">
      <div class="g-stack g-dialog-demo">
        <SpeechBubble name="Tula" tone="leaf" text={lines[i]} onNext={() => setI((i + 1) % lines.length)} onSpeak={() => toast({ text: 'Leyendo en voz alta…', icon: 'speaker' })} />
        <div style={{ height: '26px' }} />
        <SpeechBubble
          name="Miss Robin"
          tone="coral"
          avatar={
            <AvatarFrame size={72} tone="coral" label="Miss Robin">
              <Icon name="sun" />
            </AvatarFrame>
          }
          text="Hello! ¿Quieres practicar palabras en inglés conmigo?"
          speed={9999}
          choices={[
            { value: 'yes', label: '¡Sí, vamos!', icon: 'play' },
            { value: 'later', label: 'Más tarde' },
          ]}
          onChoice={(v) => toast(v === 'yes' ? 'Great! ¡Empezamos!' : 'See you later!')}
        />
        <div class="g-row" style={{ marginTop: '12px' }}>
          <Button tone="honey" icon="hint" onClick={() => setCoach(true)} id="open-coach">
            Mostrar consejo
          </Button>
          <IconButton icon="mail" label="Buzón" count={1} hud id="coach-target" />
        </div>
      </div>
      <Coachmark open={coach} target="#coach-target" title="¡Llegó una carta!" text="Toca el buzón para leerla. Puede traer un regalo." onClose={() => setCoach(false)} />
    </Section>
  );
}

/* ── Forms ─────────────────────────────────────────────────────────────────── */
function FormsSection() {
  const [music, setMusic] = useState(true);
  const [approval, setApproval] = useState(false);
  const [passes, setPasses] = useState(1);
  const [vol, setVol] = useState(0.8);
  const [title, setTitle] = useState('Regar las plantas');
  const [note, setNote] = useState('');
  const [cat, setCat] = useState<string | null>('hogar');
  const [time, setTime] = useState<'manana' | 'tarde' | 'noche'>('tarde');
  return (
    <Section id="forms" title="Formularios">
      <div class="g-grid2">
        <Card padding="lg">
          <div class="g-stack">
            <TextField label="Nombre de la tarea" value={title} onInput={setTitle} icon="edit" maxLength={40} showCount hint="Corto y claro: “Tender la cama”." />
            <TextField label="Nota para papás" value={note} onInput={setNote} placeholder="Escribe aquí…" error={note.length === 0 ? 'Falta escribir algo.' : undefined} />
            <Select
              label="Categoría"
              value={cat}
              onChange={setCat}
              options={[
                { value: 'hogar', label: 'Hogar', icon: 'hogar', hint: 'Cuarto, mesa, plantas' },
                { value: 'estudio', label: 'Estudio', icon: 'estudio' },
                { value: 'lectura', label: 'Lectura', icon: 'lectura' },
                { value: 'cuerpo', label: 'Cuerpo y salud', icon: 'cuerpo' },
                { value: 'familia', label: 'Familia', icon: 'familia' },
                { value: 'creatividad', label: 'Creatividad', icon: 'creatividad' },
              ]}
            />
            <div class="k-field">
              <span class="k-field__label">¿Cuándo?</span>
              <Segmented
                label="¿Cuándo?"
                block
                value={time}
                onChange={setTime}
                options={[
                  { value: 'manana', label: 'Mañana', icon: 'sun' },
                  { value: 'tarde', label: 'Tarde', icon: 'cloud' },
                  { value: 'noche', label: 'Noche', icon: 'moon' },
                ]}
              />
            </div>
          </div>
        </Card>
        <Card padding="lg">
          <div class="g-stack">
            <Toggle checked={music} onChange={setMusic} label="Música" icon="music" />
            <Toggle checked={approval} onChange={setApproval} label="Papás revisan" hint="Las tareas esperan un “sí” antes de dar premio." icon="parent" />
            <Slider label="Volumen de efectos" value={vol} onChange={setVol} iconMin="mute" iconMax="speaker" format={(v) => `${Math.round(v * 100)} %`} />
            <Stepper label="“Hoy no” por día" value={passes} onChange={setPasses} min={0} max={3} />
          </div>
        </Card>
        <Card padding="lg">
          <PinPad onComplete={(pin) => pin === '1234'} onForgot={() => toast('Resuelve una multiplicación para cambiarlo.')} hint="Escribe el PIN (prueba 1234)" />
        </Card>
      </div>
    </Section>
  );
}

/* ── Items ─────────────────────────────────────────────────────────────────── */
/** The pictures a study pack can ask for (docs/CONTENT_FORMAT.md §4), at the sizes the lesson uses. */
function LessonVisualsSection() {
  return (
    <Section id="lesson-visuals" title="Dibujos de lección">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', alignItems: 'flex-end' }}>
        <Visual v={{ kind: 'column', op: 'add', a: 47, b: 38 }} />
        <Visual v={{ kind: 'column', op: 'add', a: 47, b: 38, solved: true }} />
        <Visual v={{ kind: 'column', op: 'add', a: 156, b: 278, solved: true }} />
        <Visual v={{ kind: 'column', op: 'sub', a: 52, b: 27 }} />
        <Visual v={{ kind: 'column', op: 'sub', a: 52, b: 27, solved: true }} />
        <Visual v={{ kind: 'column', op: 'sub', a: 503, b: 247, solved: true }} />
        <Visual v={{ kind: 'column', op: 'add', a: 1250, b: 875, solved: true }} size="md" />
        <Visual v={{ kind: 'column', op: 'sub', a: 640, b: 318 }} size="md" />
        <Visual v={{ kind: 'column', op: 'add', a: 47, b: 38 }} size="sm" />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', alignItems: 'flex-end', marginTop: '18px' }}>
        <Visual v={{ kind: 'dots', rows: 3, cols: 4 }} />
        <Visual v={{ kind: 'fraction', shape: 'circle', parts: 4, filled: 3 }} />
        <Visual v={{ kind: 'clock', h: 3, m: 30 }} />
        <Visual v={{ kind: 'numberline', min: 0, max: 20, step: 2, mark: 14 }} />
        <Visual v={{ kind: 'text', value: '45, 47, 49, ___' }} />
      </div>
    </Section>
  );
}

function ItemsSection() {
  const [sel, setSel] = useState('hat');
  const items: Array<{ id: string; icon: IconName; label: string; rarity: 1 | 2 | 3 | 4; count?: number; isNew?: boolean; locked?: boolean; owned?: boolean; price?: number }> = [
    { id: 'shirt', icon: 'shirt', label: 'Playera estrella', rarity: 1, owned: true },
    { id: 'hat', icon: 'hat', label: 'Sombrero de sol', rarity: 2, isNew: true },
    { id: 'crown', icon: 'crown', label: 'Corona de Reyes', rarity: 4 },
    { id: 'shell', icon: 'shell', label: 'Concha rosa', rarity: 1, count: 6 },
    { id: 'fish', icon: 'fish', label: 'Pez azul', rarity: 3, count: 2 },
    { id: 'flower', icon: 'flower', label: 'Flor de coral', rarity: 2 },
    { id: 'medal', icon: 'medal', label: 'Medalla dorada', rarity: 3, locked: true },
    { id: 'sofa', icon: 'sofa', label: 'Sillón nube con nombre muy largo', rarity: 2, price: 120 },
    { id: 'dress', icon: 'outfits', label: 'Vestido de fiesta', rarity: 3, price: 220 },
    { id: 'apple', icon: 'apple', label: 'Manzana', rarity: 1, count: 12 },
  ];
  return (
    <Section id="items" title="Objetos y amigos">
      <Card padding="lg">
        <div class="g-items">
          {items.map((it) => (
            <ItemTile key={it.id} label={it.label} showLabel thumb={<Icon name={it.icon} />} rarity={it.rarity} count={it.count} isNew={it.isNew} locked={it.locked} owned={it.owned} price={it.price} selected={sel === it.id} onClick={() => setSel(it.id)} />
          ))}
        </div>
      </Card>
      <div style={{ height: '20px' }} />
      <div class="g-grid2">
        <Card>
          <div class="g-row" style={{ marginBottom: 0 }}>
            <AvatarFrame size={88} tone="leaf" level={4} label="Tula">
              <Icon name="book" />
            </AvatarFrame>
            <AvatarFrame size={72} tone="coral" label="Miss Robin">
              <Icon name="sun" />
            </AvatarFrame>
            <AvatarFrame size={56} tone="sky" level={12} hud>
              <Icon name="pet" />
            </AvatarFrame>
          </div>
        </Card>
        <Card>
          <div class="g-stack">
            <div class="u-row u-between">
              <span class="t-heading">Tula</span>
              <Hearts value={3.5} label="Amistad con Tula" />
            </div>
            <div class="u-row u-between">
              <span class="t-heading">Castor</span>
              <Hearts value={1} label="Amistad con Castor" />
            </div>
            <div class="u-row u-between">
              <span class="t-heading">Nana Coco</span>
              <Hearts value={5} label="Amistad con Nana Coco" size={30} />
            </div>
          </div>
        </Card>
      </div>
    </Section>
  );
}

/* ── HUD mock ──────────────────────────────────────────────────────────────── */
function FakeIsland({ npc }: { npc?: boolean }) {
  return (
    <div class="g-frameworld" aria-hidden="true">
      <span class="g-cloud" style={{ left: '10%', top: '16%', width: '90px' }} />
      <span class="g-cloud" style={{ left: '70%', top: '24%', width: '110px' }} />
      <div class="g-island" />
      <span class="g-house" style={{ left: 'calc(50% + 40px)', top: '44%' }} />
      <span class="g-tree" style={{ left: 'calc(50% - 150px)', top: '42%' }} />
      <span class="g-tree" style={{ left: 'calc(50% - 90px)', top: '50%', width: '48px', height: '48px' }} />
      <span class="g-tree" style={{ left: 'calc(50% + 190px)', top: '52%' }} />
      <span class="g-shadow" style={{ left: 'calc(50% - 30px)', top: 'calc(58% + 52px)' }} />
      <span class="g-critter" style={{ left: 'calc(50% - 27px)', top: '58%' }}>
        <i />
        <b />
      </span>
      {npc && (
        <>
          <span class="g-shadow" style={{ left: 'calc(50% + 50px)', top: 'calc(56% + 52px)' }} />
          <span class="g-critter" style={{ left: 'calc(50% + 53px)', top: '56%' }}>
            <i style={{ background: '#e9c7a8' }} />
            <b style={{ background: '#c99a74' }} />
          </span>
        </>
      )}
    </div>
  );
}

function HudMock() {
  const [nav, setNav] = useState('explore');
  const [pearls, setPearls] = useState(1250);
  const [stars, setStars] = useState(36);
  return (
    <section id="hud-mock" class="g-sec" style={{ marginBottom: 0, scrollMarginTop: 0 }}>
      <div class="g-frame">
        <FakeIsland />
        <HudLayer
          topLeft={
            <>
              <LevelChip level={7} progress={0.62} hud />
              <Chip icon="pearl" value={pearls} label="Perlas" hud fxTarget="pearl" />
              <Chip icon="star" value={stars} label="Estrellas" hud fxTarget="star" />
            </>
          }
          topRight={
            <>
              <IconButton icon="mail" label="Buzón" count={2} hud />
              <IconButton icon="settings" label="Opciones" hud />
            </>
          }
          action={<ActionButton icon="hand" label="Hablar" />}
          bottomCard={
            <QuestCard
              compact
              icon="bed"
              tone="lilac"
              title="Tender la cama"
              rewards={[{ icon: 'pearl', amount: 8 }, { icon: 'star', amount: 1 }]}
              onPrimary={() => {
                const from = document.querySelector('#hud-mock .k-quest__primary');
                if (from) {
                  rewardBurst({ from, to: 'pearl', icon: 'pearl', amount: 8, onArrive: () => setPearls((p) => p + 8) });
                  rewardBurst({ from, to: 'star', icon: 'star', amount: 1, onArrive: () => setStars((s) => s + 1) });
                }
              }}
              onSecondary={() => {}}
            />
          }
          dock={
            <Dock>
              {NAV.map(([id, label]) => (
                <NavButton key={id} icon={id} label={label} selected={nav === id} onClick={() => setNav(id)} count={id === 'quests' ? 3 : undefined} dot={id === 'boxes'} />
              ))}
            </Dock>
          }
        />
      </div>
      <div class="g-frame" id="hud-talk" style={{ scrollMarginTop: 0 }}>
        <FakeIsland npc />
        <HudLayer
          topLeft={
            <>
              <Chip icon="pearl" value={pearls} label="Perlas" hud />
              <Chip icon="star" value={stars} label="Estrellas" hud />
            </>
          }
          topRight={<IconButton icon="close" label="Salir de la plática" hud />}
          dock={
            <SpeechBubble
              name="Castor"
              tone="peach"
              text="¡Qué bueno verte! Estoy construyendo un muelle nuevo. ¿Me traes 3 tablitas del bosque?"
              speed={9999}
              onSpeak={() => {}}
              choices={[
                { value: 'si', label: '¡Claro que sí!', icon: 'check', variant: 'good' },
                { value: 'luego', label: 'Ahora no' },
              ]}
            />
          }
        />
      </div>
    </section>
  );
}

function App() {
  useEffect(() => {
    let alive = true;
    const go = () => {
      if (!alive) return;
      const id = location.hash.slice(1);
      if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
      (window as unknown as { __ready: boolean }).__ready = true;
    };
    (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(() => requestAnimationFrame(go)));
    return () => {
      alive = false;
    };
  }, []);
  return (
    <>
      <style>{GALLERY_CSS}</style>
      <World />
      <nav class="g-nav u-no-scrollbar" aria-label="Secciones">
        {['buttons', 'panels', 'icons', 'quest', 'dialog', 'forms', 'items', 'hud-mock', 'hud-talk'].map((s) => (
          <a key={s} href={`#${s}`}>
            #{s}
          </a>
        ))}
        <a href="?cloud=index">nube de familia</a>
      </nav>
      <main class="g-page">
        <ButtonsSection />
        <PanelsSection />
        <IconsSection />
        <QuestSection />
        <DialogSection />
        <FormsSection />
        <ItemsSection />
        <LessonVisualsSection />
        <HudMock />
      </main>
      <ToastHost />
      <FxHost />
    </>
  );
}

// ?cloud=index (or a state): the family cloud screens, one state per page (src/dev/galleryCloud.tsx)
const cloudState = new URLSearchParams(location.search).get('cloud');
function CloudApp({ state }: { state: string }) {
  useEffect(() => {
    (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      (window as unknown as { __ready: boolean }).__ready = true;
    })));
  }, []);
  return (
    <>
      <style>{GALLERY_CSS + CLOUD_GALLERY_CSS}</style>
      <World />
      <CloudGallery state={state} />
      <ToastHost />
    </>
  );
}
// ?title=index (or a state): the title screen's family-cloud cases (src/dev/galleryTitle.tsx)
const titleState = new URLSearchParams(location.search).get('title');
function TitleApp({ state }: { state: string }) {
  useEffect(() => {
    (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      (window as unknown as { __ready: boolean }).__ready = true;
    })));
  }, []);
  return (
    <>
      <style>{GALLERY_CSS + CLOUD_GALLERY_CSS + TITLE_GALLERY_CSS}</style>
      <World />
      <TitleGallery state={state} />
      <ToastHost />
    </>
  );
}
render(titleState ? <TitleApp state={titleState} /> : cloudState ? <CloudApp state={cloudState} /> : <App />, document.getElementById('ui-gallery')!);
