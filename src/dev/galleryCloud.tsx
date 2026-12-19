/* Family cloud screens in the UI gallery (dev only): every state of the parents' "Familia" page,
   the code box and "¿Quién juega aquí?", from made-up data (no app, no network).
   /ui-gallery.html?cloud=index lists them; /ui-gallery.html?cloud=<state> shows one, full size,
   framed like the Zona de papás. Codes here are made up. */
import { useState } from 'preact/hooks';
import type { CloudClientStatus, CloudError, CloudResult } from '@/core/cloud';
import { Panel, IconButton, Tabs } from '@/ui/kit';
import { FamilyView, type FamilyInitial, type FamilyPlayer, type ParkedCard } from '@/ui/screens/parent/FamilyPage';
import { JoinWithCodeView } from '@/ui/cloud/JoinWithCode';
import { WhoPlaysHereView, type WhoPlayer } from '@/ui/cloud/WhoPlaysHere';
import '@/ui/screens/Parent.css';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 18, 18, 0);
const FAKE = 'QWERTYPASD';

function st(over: Partial<CloudClientStatus> = {}, waiting = 0): CloudClientStatus {
  const linked = over.linked ?? false;
  return {
    available: true, linked, state: linked ? 'ok' : 'off', problem: null, lastSyncAt: linked ? NOW - 2 * MIN : null, lastTryAt: null, lastError: null,
    ...over,
    info: {
      linked, code: linked ? FAKE : '', codeText: linked ? 'QWERT-YPASD' : '', problem: over.problem ?? null,
      lastSyncAt: over.lastSyncAt ?? null, waiting, removing: 0, players: [],
    },
  };
}

const PLAYERS: FamilyPlayer[] = [
  { id: 'p_luna', name: 'Luna', level: 7, here: true, seenAt: null, waiting: 0 },
  { id: 'p_sol', name: 'Sol', level: 6, here: false, seenAt: NOW - 2 * HOUR, waiting: 2 },
  { id: 'p_mar', name: 'Mar', level: 11, here: false, seenAt: NOW - 26 * HOUR, waiting: 0 },
];
const PARENTS_DEVICE: FamilyPlayer[] = PLAYERS.map(p => ({ ...p, here: false, seenAt: p.seenAt ?? NOW - 5 * MIN }));
const PARKED: ParkedCard[] = [{ id: 'p_sol', name: 'Sol', at: NOW - 3 * HOUR, mine: { level: 6, stars: 41, lastDay: '2026-12-18' }, family: { level: 6, stars: 37, lastDay: '2026-12-17' } }];
const WHO: WhoPlayer[] = [
  { id: 'p_luna', name: 'Luna', level: 7, here: false, seenAt: NOW - 4 * MIN },
  { id: 'p_sol', name: 'Sol', level: 6, here: false, seenAt: NOW - 2 * HOUR },
  { id: 'p_mar', name: 'Mar', level: 11, here: false, seenAt: NOW - 26 * HOUR },
];

interface State {
  caption: string;
  status: CloudClientStatus;
  players?: FamilyPlayer[];
  parked?: ParkedCard[];
  initial?: FamilyInitial;
  join?: { value: string; error?: CloudError; localNames?: string[]; busy?: boolean };
  who?: { players: WhoPlayer[]; ask?: string; error?: CloudError; room?: boolean };
}

const linked = (over: Partial<CloudClientStatus> = {}) => st({ linked: true, ...over }, over.problem ? 0 : 2);

export const CLOUD_STATES: Record<string, State> = {
  'not-offered': { caption: 'El sitio no ofrece la nube: la pestaña «Familia» no existe (esta página solo se ve si se abre a la fuerza)', status: st({ available: false }) },
  checking: { caption: 'Preguntando al sitio (un solo ping)', status: st({ available: null }) },
  intro: { caption: 'Sin familia: qué hace la nube y dos botones', status: st() },
  'create-confirm': { caption: 'Crear: confirmación', status: st(), initial: { ask: { k: 'create' } } },
  creating: { caption: 'Crear: en progreso', status: st(), initial: { ask: { k: 'create' }, busy: 'create' } },
  'create-failed': { caption: 'Crear: sin conexión', status: st(), initial: { failure: { at: 'intro', flow: 'create', error: 'offline' } } },
  'join-empty': { caption: 'Unirme: vacío', status: st(), initial: { step: 'join' }, join: { value: '' } },
  'join-partial': { caption: 'Unirme: a medias', status: st(), initial: { step: 'join' }, join: { value: 'QWERTY' } },
  'join-complete': { caption: 'Unirme: completo («Unirme» activo)', status: st(), initial: { step: 'join' }, join: { value: FAKE } },
  'join-wrong': { caption: 'Unirme: letras que no existen en un código', status: st(), initial: { step: 'join' }, join: { value: 'QWERTYPAS0' } },
  'join-refused': { caption: 'Unirme: no existe esa familia', status: st(), initial: { step: 'join' }, join: { value: FAKE, error: 'not_found' } },
  'join-full': { caption: 'Unirme: no caben más jugadores', status: st(), initial: { step: 'join' }, join: { value: FAKE, error: 'limit_reached', localNames: ['Luna', 'Sol'] } },
  'join-players': { caption: 'Unirme en un dispositivo con jugadores: qué pasa con ellos', status: st(), initial: { step: 'join' }, join: { value: 'QWE', localNames: ['Luna', 'Sol'] } },
  'join-busy': { caption: 'Unirme: en progreso', status: st(), initial: { step: 'join' }, join: { value: FAKE, busy: true } },
  who: { caption: '¿Quién juega aquí? (después de unirse)', status: linked(), initial: { step: 'who' }, who: { players: WHO, room: true } },
  'who-confirm': { caption: '¿Quién juega aquí?: confirmar «Traer aquí»', status: linked(), initial: { step: 'who' }, who: { players: WHO, ask: 'p_sol', room: true } },
  'who-error': { caption: '¿Quién juega aquí?: no se pudo traer', status: linked(), initial: { step: 'who' }, who: { players: WHO, error: 'offline', room: true } },
  'who-someone': { caption: '¿Quién juega aquí?: alguien ya juega aquí («Listo»)', status: linked(), initial: { step: 'who' }, who: { players: [{ ...WHO[0], here: true }, WHO[1], WHO[2], { id: 'p_x', name: 'Brisa', level: 2, here: false, seenAt: null }], room: false } },
  'linked-ok': { caption: 'Con familia: al día', status: linked(), players: PLAYERS },
  'linked-copied': { caption: 'Código copiado', status: linked(), players: PLAYERS, initial: { copied: true } },
  'linked-syncing': { caption: 'Sincronizando', status: linked({ state: 'syncing' }), players: PLAYERS, initial: { busy: 'sync' } },
  'linked-synced': { caption: 'Sincronizar ahora: resultado', status: linked(), players: PLAYERS, initial: { syncNote: 'Listo: llegaron cambios.' } },
  'linked-sync-failed': { caption: 'Sincronizar ahora: falló', status: linked({ state: 'offline', lastError: 'offline' }), players: PLAYERS, initial: { failure: { at: 'sync', flow: 'sync', error: 'offline' } } },
  offline: { caption: 'Sin conexión', status: linked({ state: 'offline', lastError: 'offline' }), players: PLAYERS },
  'error-rate': { caption: 'El servidor pide esperar', status: linked({ state: 'error', lastError: 'rate_limited' }), players: PLAYERS },
  update: { caption: 'Hay que actualizar Shimu', status: linked({ problem: 'update' }), players: PLAYERS },
  gone: { caption: 'La familia ya no está en la nube', status: linked({ state: 'error', problem: 'gone' }), players: PLAYERS },
  'gone-parents': { caption: 'La familia ya no está en la nube (dispositivo de papás)', status: linked({ state: 'error', problem: 'gone' }), players: PARENTS_DEVICE },
  'gone-reupload': { caption: 'Subir la familia otra vez: confirmación', status: linked({ state: 'error', problem: 'gone' }), players: PLAYERS, initial: { ask: { k: 'reupload' } } },
  'bring-confirm': { caption: 'Traer aquí: confirmación', status: linked(), players: PLAYERS, initial: { ask: { k: 'bring', id: 'p_sol' } } },
  'bring-busy': { caption: 'Traer aquí: en progreso', status: linked(), players: PLAYERS, initial: { ask: { k: 'bring', id: 'p_sol' }, busy: 'bring:p_sol' } },
  'bring-failed': { caption: 'Traer aquí: falló (Reintentar)', status: linked(), players: PLAYERS, initial: { failure: { at: 'player:p_sol', flow: 'bringHere', error: 'offline' } } },
  parents: { caption: 'Dispositivo de papás: nadie juega aquí', status: linked(), players: PARENTS_DEVICE },
  parked: { caption: 'Con avance guardado', status: linked(), players: PLAYERS, parked: PARKED },
  'parked-use': { caption: 'Usar este avance: confirmación', status: linked(), players: PLAYERS, parked: PARKED, initial: { ask: { k: 'use', id: 'p_sol' } } },
  'parked-drop': { caption: 'Descartar: confirmación', status: linked(), players: PLAYERS, parked: PARKED, initial: { ask: { k: 'drop', id: 'p_sol' } } },
  more: { caption: 'Más opciones (abiertas)', status: linked(), players: PLAYERS, initial: { more: true } },
  unlink: { caption: 'Desconectar: confirmación', status: linked(), players: PLAYERS, initial: { more: true, ask: { k: 'unlink' } } },
  'unlink-parked': { caption: 'Desconectar con avance guardado', status: linked(), players: PLAYERS, parked: PARKED, initial: { more: true, ask: { k: 'unlink' } } },
  delete1: { caption: 'Borrar la familia: primera confirmación', status: linked(), players: PLAYERS, initial: { more: true, ask: { k: 'delete1' } } },
  delete2: { caption: 'Borrar la familia: segunda confirmación', status: linked(), players: PLAYERS, initial: { more: true, ask: { k: 'delete2' } } },
  'delete-failed': { caption: 'Borrar la familia: falló', status: linked(), players: PLAYERS, initial: { more: true, failure: { at: 'more', flow: 'deleteFamily', error: 'offline' } } },
};

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const okLater = async <T,>(v: T): Promise<CloudResult<T>> => { await wait(900); return { ok: true, value: v }; };

function GalleryJoin({ join }: { join: NonNullable<State['join']> }) {
  const [value, setValue] = useState(join.value);
  const [error, setError] = useState(join.error ?? null);
  return (
    <JoinWithCodeView value={value} onChange={v => { setValue(v); setError(null); }} onSubmit={() => {}} onCancel={() => {}}
      busy={join.busy} error={error} localNames={join.localNames ?? []} />
  );
}

export function CloudGallery({ state }: { state: string }) {
  if (state === 'index' || !CLOUD_STATES[state]) {
    return (
      <main class="g-page">
        <h2><span class="u-washi tone-lilac g-h">Nube de familia</span></h2>
        <ul class="g-cloud-list">
          {Object.entries(CLOUD_STATES).map(([k, s]) => <li key={k}><a href={`?cloud=${k}`}>{k}</a> · {s.caption}</li>)}
        </ul>
      </main>
    );
  }
  const s = CLOUD_STATES[state];
  return (
    <div class="g-cloud-frame" data-state={state}>
      <Panel title="Zona de papás" icon="parent" iconTone="honey" onClose={() => {}} class="s-parent"
        headerExtra={<IconButton icon="lock" label="Cerrar con llave" size="sm" />}
        tabs={<Tabs class="s-parent__tabs" label="Secciones" tone="honey" value="family" onChange={() => {}} idBase="g-parent"
          items={[{ id: 'players', label: 'Jugadores', icon: 'hug' }, { id: 'family', label: 'Familia', icon: 'cloud' }, { id: 'options', label: 'Opciones', icon: 'settings' }]} />}>
        <p class="g-cap" data-caption>{s.caption}</p>
        <div class="s-parent__page">
          <FamilyView
            status={s.status}
            now={NOW}
            players={s.players ?? []}
            parked={s.parked ?? []}
            initial={s.initial}
            act={{
              create: () => okLater({}),
              syncNow: () => okLater({ rounds: 1, changed: false }),
              bringHere: () => okLater(undefined),
              useParked: () => okLater(undefined),
              dropParked: () => okLater(undefined),
              unlink: () => okLater(undefined),
              deleteFamily: () => okLater(undefined),
              copy: async () => true,
            }}
            renderJoin={() => (s.join ? <GalleryJoin join={s.join} /> : null)}
            renderWho={() => (s.who ? (
              <WhoPlaysHereView players={s.who.players} now={NOW} initialAsk={s.who.ask}
                initialError={s.who.error ? { id: 'p_sol', error: s.who.error } : undefined}
                onNewPlayer={s.who.room ? () => {} : undefined}
                onBring={async () => { await wait(900); return { ok: false, error: 'offline' }; }}
                onDone={() => {}} />
            ) : null)}
          />
        </div>
      </Panel>
    </div>
  );
}

export const CLOUD_GALLERY_CSS = `
.g-cloud-frame { height: 100vh; height: 100dvh; display: flex; }
.g-cloud-frame > .k-panel { flex: 1; }
.g-cloud-list { font-size: 17px; line-height: 1.7; background: var(--c-cream); padding: 16px 16px 16px 36px; border-radius: 20px; }
`;
