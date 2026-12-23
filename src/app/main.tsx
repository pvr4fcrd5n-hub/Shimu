/**
 * Boot: build the game (core), the 3D world, audio and the UI state, start the bridge and render the
 * UI over the canvas. URL flags: ?debug=1 (manual clock + stats), ?fresh=1 (ignore the stored save),
 * ?time=18.5 (fixed island hour), ?nosound=1, ?stub=1 (no 3D: UI work and tests), ?q=low|medium|high.
 */
import { render } from 'preact';
import '../ui/styles/index.css';
import { audio } from '../audio';
import { createGame, createManualClock, systemClock, type ManualClock } from '../core/game';
import { createLearning } from '../core/learning';
import { errorText } from '../core/selectors';
import { CATALOGS } from '../data';
import { createWorld } from '../engine/world';
import { createStubWorld } from '../engine/stub';
import type { WorldApi } from '../engine/api';
import { AppContext, type App } from '../ui/app/context';
import { createUi } from '../ui/app/uiState';
import { Root } from '../ui/app/Root';
import { loadScreens } from '../ui/screens';
import { setUiSoundHandler, toast } from '../ui/kit';
import { firstScreenOfNewDevice, onLateOffer } from '../ui/cloud/launch';
import { startBridge } from './bridge';
import { createCloudClient } from './cloud';
import { createContentLoader, createLessonDrafts, lessonsOnScreen, onLessonLeft } from './content';
import { installDebug } from './debug';
import { startOffline } from './offline';
import { deviceShelf, memoryShelf } from './photos';
import { showTabAway } from './TabAway';
import { tab, type TabStorage } from './tabOwner';

const params = new URLSearchParams(location.search);
const DETAIL_KEY = 'shimu-detail';
const flag = (k: string): boolean => params.has(k) && params.get(k) !== '0';

// only the newest tab of the game writes (src/app/tabOwner.ts)
const owner = tab();

function safeStorage(): TabStorage | null {
  try {
    const s = window.localStorage;
    const k = '__shimu_probe';
    s.setItem(k, '1'); s.removeItem(k);
    return owner.storage(s);
  } catch { return null; }
}

function hasWebGL(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch { return false; }
}

const debug = flag('debug');
const manual: ManualClock | null = debug ? createManualClock(Date.now()) : null;
if (manual) {
  // a manual clock that still runs in real time until a test moves it
  let last = performance.now();
  window.setInterval(() => { const now = performance.now(); manual.advance(now - last); last = now; }, 1000);
}

// ONE learning engine for the whole app: the content loader feeds it the packs (src/app/content.ts)
const learning = createLearning([]);

const game = createGame({
  storage: flag('fresh') ? null : safeStorage(),
  data: CATALOGS,
  clock: manual ?? systemClock,
  learning,
  scheduler: { set: (fn, ms) => window.setTimeout(fn, ms), clear: h => window.clearTimeout(h as number) },
});

const canvas = document.createElement('canvas');
canvas.id = 'world';
canvas.setAttribute('aria-hidden', 'true');
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none';
document.body.prepend(canvas);

const world: WorldApi = flag('stub') || !hasWebGL() ? createStubWorld() : createWorld({
  preserveDrawingBuffer: debug,
  // (how much detail this device moves smoothly: it belongs to the device, not to anybody's game)
  memory: debug ? undefined : { read: () => window.localStorage.getItem(DETAIL_KEY), write: text => window.localStorage.setItem(DETAIL_KEY, text) },
});
const q = params.get('q');
if (q === 'low' || q === 'medium' || q === 'high') world.setQuality(q);

const ui = createUi();
const settings = game.store.get().settings;
audio.init({ sfxVolume: settings.sfxVolume, musicVolume: settings.musicVolume, voice: settings.voice, voiceRate: settings.voiceRate });
if (flag('nosound')) audio.suspend();
setUiSoundHandler(name => audio.sfx(name));

// the family cloud (docs/FAMILY_CLOUD.md): an unlinked game never makes a request
const cloud = createCloudClient({
  game,
  fetch: owner.fetch((url, init) => window.fetch(url, init)),
  timers: { set: (fn, ms) => window.setTimeout(fn, ms), clear: h => window.clearTimeout(h as number) },
  online: () => navigator.onLine !== false,
  visible: () => document.visibilityState !== 'hidden',
});

// study content and the parents' remote feed (relative paths; every failure is quiet)
const contentStorage = safeStorage();
const content = createContentLoader({
  game, learning,
  fetch: (url, init) => window.fetch(url, init),
  storage: contentStorage,
  now: () => Date.now(),
  timers: { set: (fn, ms) => window.setTimeout(fn, ms), clear: h => window.clearTimeout(h as number) },
  // the lesson on screen is never taken away by a content load (docs/LEARNING.md)...
  inUse: () => lessonsOnScreen(ui.get().stack),
});
// ...and when it closes unfinished, a lesson kept only for that reason goes at once
onLessonLeft(ui, () => content.offer());
const drafts = createLessonDrafts({ storage: contentStorage, now: () => game.clock.now(), today: () => game.env().day });

const app: App = {
  game, actions: game.actions, world, audio, ui, learning, cloud, content, drafts, photos: flag('fresh') ? memoryShelf() : deviceShelf(),
  ok(result) {
    if (result.ok) return (result.value === undefined ? true : result.value) as never;
    audio.sfx('error');
    toast({ text: errorText(result.error), icon: 'info', id: 'err-' + result.error });
    return null;
  },
  say(text, lang = 'es', opts) { if (game.store.get().settings.voice) audio.say(text, lang, opts); },
};

// keep audio in step with the settings
let lastSettings = settings, quality = settings.quality;
game.store.subscribe(s => {
  if (s.settings === lastSettings) return;
  lastSettings = s.settings;
  audio.setSettings({ sfxVolume: s.settings.sfxVolume, musicVolume: s.settings.musicVolume, voice: s.settings.voice, voiceRate: s.settings.voiceRate });
  if (s.settings.quality !== quality) world.setQuality(quality = s.settings.quality);
});

// the game was opened in a newer tab: this one goes quiet and says so (nothing is written from here on)
owner.onAway(() => {
  try {
    audio.setSettings({ sfxVolume: 0, musicVolume: 0, voice: false, voiceRate: game.store.get().settings.voiceRate });
    audio.suspend();
    world.setMode('paused');
  } catch { /* the card matters more */ }
  showTabAway(() => location.reload());
});

window.addEventListener('online', () => cloud.wake('online'));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void cloud.hidden();
  else { cloud.wake('visible'); content.wake(); }
});
window.addEventListener('pagehide', () => { void cloud.hidden(); });
cloud.start();
void content.start();

const dbg = installDebug(app, manual, cloud);
const time = params.get('time');
startBridge(app, canvas, time !== null && time !== '' && !Number.isNaN(Number(time)) ? { fixedHour: Number(time) } : {});

// first screen: who is playing? A device without players opens the creator, unless the site offers
// the family cloud (one ping, src/ui/cloud/launch.ts): then the title offers "Ya tenemos familia".
const save = game.store.get();
const firstScreen: Promise<void> = save.activeProfile ? Promise.resolve()
  : save.order.length || save.cloud ? Promise.resolve(ui.open('title', {}))
  : firstScreenOfNewDevice(app).then(id => {
    if (ui.get().stack.length || game.store.get().activeProfile) return;
    ui.open(id, {});
    if (id === 'creator') onLateOffer(app, () => { if (ui.top()?.id === 'creator' && ui.get().stack.length === 1) ui.replace('title', {}); });
  });

const root = document.getElementById('app')!;
void Promise.all([loadScreens(), firstScreen]).then(() => {
  render(<AppContext.Provider value={app}><Root /></AppContext.Provider>, root);
  // the first-paint splash from index.html fades out once the real UI is up
  const boot = document.getElementById('boot');
  if (boot) { boot.classList.add('is-gone'); window.setTimeout(() => boot.remove(), 600); }
  // the list of recorded lines (docs/VOICES.md) is asked for once the first screen is painted
  window.setTimeout(() => audio.clips.start(), 400);
});

// installable + works without a connection after the first visit (production builds only)
if (import.meta.env.PROD && !debug) startOffline();

const markReady = (): void => { dbg.ready = true; (window as unknown as { __ready: boolean }).__ready = true; };
const offReady = world.on('ready', () => { offReady(); markReady(); });
window.setTimeout(markReady, 12000);
