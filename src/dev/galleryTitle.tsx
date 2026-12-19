/* The title screen's family-cloud states in the UI gallery (dev only), from made-up players (no
   app, no network): /ui-gallery.html?title=index lists them; ?title=<state> shows one, full size.
   Real pictures need the game (the gallery shows initials). Codes here are made up. */
import { useState } from 'preact/hooks';
import type { CloudError } from '@/core/cloud';
import type { ProfileCard } from '@/core/selectors';
import { CONFIG } from '@/core/config';
import { titleModel } from '@/ui/screens/title/model';
import { AwaySheet, InitialPic, TitleFlowFrame, TitleView } from '@/ui/screens/title/TitleView';
import { JoinWithCodeView } from '@/ui/cloud/JoinWithCode';
import { WhoPlaysHereView, type WhoPlayer } from '@/ui/cloud/WhoPlaysHere';
import '@/ui/screens/Title.css';

const MIN = 60_000, HOUR = 60 * MIN;
const NOW = Date.UTC(2026, 11, 18, 18, 0);

const card = (id: string, name: string, level: number, accent: string, here: boolean, seenAt: number | null = null): ProfileCard => ({
  id, name, level, here, seenAt, active: false, stage: 'peque', outfit: {},
  avatar: { species: 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent, eyes: 'dot' },
});
const LUNA = (here: boolean) => card('p_luna', 'Luna', 7, '#FF9CC0', here, here ? null : NOW - 4 * MIN);
const SOL = (here: boolean) => card('p_sol', 'Sol', 6, '#8FD3F4', here, here ? null : NOW - 2 * HOUR);
const MAR = (here: boolean) => card('p_mar', 'Mar', 11, '#FFD76A', here, here ? null : NOW - 26 * HOUR);
const BRISA = (here: boolean) => card('p_brisa', 'Brisa', 2, '#B7E39A', here, here ? null : NOW - 3 * 24 * HOUR);
const WHO: WhoPlayer[] = [LUNA(false), SOL(false), MAR(false)].map(p => ({ id: p.id, name: p.name, level: p.level, here: false, seenAt: p.seenAt }));

interface State {
  caption: string;
  players: ProfileCard[];
  linked: boolean;
  offered?: boolean;
  sheet?: { id: string; busy?: boolean; error?: CloudError; pin?: boolean; gone?: boolean };
  flow?: 'join' | 'join-error' | 'who';
}

export const TITLE_STATES: Record<string, State> = {
  'empty-off': { caption: 'Sin jugadores, sitio sin nube: como siempre (en la app se abre el creador directo)', players: [], linked: false, offered: false },
  'empty-offered': { caption: 'Sin jugadores, el sitio ofrece la nube: «Ya tenemos familia»', players: [], linked: false, offered: true },
  join: { caption: 'Ya tenemos familia → el código', players: [], linked: false, offered: true, flow: 'join' },
  'join-error': { caption: 'El código: no existe esa familia', players: [], linked: false, offered: true, flow: 'join-error' },
  who: { caption: '¿Quién juega aquí? (en el inicio, sin PIN todavía)', players: [LUNA(false), SOL(false), MAR(false)], linked: true, flow: 'who' },
  'players-off': { caption: 'Sin nube: como siempre', players: [LUNA(true), SOL(true), MAR(true)], linked: false },
  'one-here': { caption: 'Con familia: Luna juega aquí, Sol y Mar en otro dispositivo', players: [LUNA(true), SOL(false), MAR(false)], linked: true },
  'two-here': { caption: 'Con familia: dos juegan aquí, Mar en otro dispositivo', players: [LUNA(true), SOL(true), MAR(false)], linked: true },
  'four-mixed': { caption: 'Con familia: 2 aquí y 2 en otros dispositivos (familia llena)', players: [LUNA(true), SOL(true), MAR(false), BRISA(false)], linked: true },
  parents: { caption: 'Dispositivo de papás: nadie juega aquí', players: [LUNA(false), SOL(false), MAR(false)], linked: true },
  'parents-full': { caption: 'Dispositivo de papás con la familia llena (sin «Nuevo jugador»)', players: [LUNA(false), SOL(false), MAR(false), BRISA(false)], linked: true },
  'parents-empty': { caption: 'Con familia pero todavía sin jugadores', players: [], linked: true },
  sheet: { caption: 'Tocar a Sol: «Sol juega en otro dispositivo.» (con PIN)', players: [LUNA(true), SOL(false), MAR(false)], linked: true, sheet: { id: 'p_sol', pin: true } },
  'sheet-nopin': { caption: 'La hoja sin PIN en la familia', players: [LUNA(false), SOL(false), MAR(false)], linked: true, sheet: { id: 'p_mar' } },
  'sheet-busy': { caption: 'Traer aquí: en progreso', players: [LUNA(true), SOL(false), MAR(false)], linked: true, sheet: { id: 'p_sol', busy: true } },
  'sheet-gone': { caption: 'La hoja cuando la familia ya no está en la nube', players: [LUNA(true), SOL(false), MAR(false)], linked: true, sheet: { id: 'p_sol', pin: true, gone: true } },
  'parents-long': { caption: 'Dispositivo de papás con un nombre largo', players: [LUNA(false), card('p_val', 'María Guadalupe', 3, '#B7E39A', false, NOW - HOUR), MAR(false)], linked: true },
  'sheet-error': { caption: 'Traer aquí: sin conexión («Reintentar»)', players: [LUNA(true), SOL(false), MAR(false)], linked: true, sheet: { id: 'p_sol', error: 'offline' } },
};

function GalleryJoin({ error }: { error?: CloudError }) {
  const [value, setValue] = useState(error ? 'QWERTYPASD' : '');
  return <JoinWithCodeView value={value} onChange={setValue} onSubmit={() => {}} onCancel={() => {}} error={error ?? null} localNames={[]} />;
}

export function TitleGallery({ state }: { state: string }) {
  const s = TITLE_STATES[state];
  if (!s) {
    return (
      <main class="g-page">
        <h2><span class="u-washi tone-lilac g-h">Inicio: nube de familia</span></h2>
        <ul class="g-cloud-list">
          {Object.entries(TITLE_STATES).map(([k, v]) => <li key={k}><a href={`?title=${k}`}>{k}</a> · {v.caption}</li>)}
        </ul>
      </main>
    );
  }
  const model = titleModel(s.players, { linked: s.linked, offered: !!s.offered, maxPlayers: CONFIG.limits.maxProfiles });
  const away = s.sheet ? s.players.find(p => p.id === s.sheet!.id) ?? null : null;
  return (
    <div class="g-title-frame" data-state={state}>
      <p class="g-title-cap" data-caption>{s.caption}</p>
      <TitleView model={model} canGoBack={false} Pic={InitialPic} onBack={() => {}} onPick={() => {}} onPickAway={() => {}} onNew={() => {}} onJoin={() => {}} onParent={() => {}} />
      <AwaySheet p={away} now={NOW} busy={!!s.sheet?.busy} error={s.sheet?.error ?? null} pin={!!s.sheet?.pin} gone={!!s.sheet?.gone} onParent={() => {}} Pic={InitialPic} onBring={() => {}} onClose={() => {}} />
      {(s.flow === 'join' || s.flow === 'join-error') && (
        <TitleFlowFrame onClose={() => {}}><GalleryJoin error={s.flow === 'join-error' ? 'not_found' : undefined} /></TitleFlowFrame>
      )}
      {s.flow === 'who' && (
        <TitleFlowFrame onClose={() => {}} closeLabel="Cerrar">
          <WhoPlaysHereView players={WHO} now={NOW} onNewPlayer={() => {}} onBring={async () => ({ ok: true, value: undefined })} onDone={() => {}} />
        </TitleFlowFrame>
      )}
    </div>
  );
}

export const TITLE_GALLERY_CSS = `
.g-title-frame { position: fixed; inset: 0; display: flex; flex-direction: column; }
.g-title-frame > .t-screen { flex: 1; min-height: 0; }
.g-title-cap { position: absolute; top: 0; left: 0; right: 0; margin: 0; padding: 2px 8px; font-size: 12px; background: rgb(255 255 255 / .75); z-index: 5; pointer-events: none; }
.g-title-frame .t-screen button { pointer-events: auto; }
`;
