/** `window.__shimu`: the debug API used by automated playtests and by hand in the console. */
import * as selectors from '../core/selectors';
import type { ManualClock } from '../core/game';
import type { AvatarSpec, IslandId, Reward } from '../core/types';
import type { App } from '../ui/app/context';
import type { ScreenId, ScreenProps } from '../ui/app/uiState';

const LOOKS: AvatarSpec[] = [
  { species: 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' },
  { species: 'conejito', fur: '#F4F0FF', belly: '#FFFFFF', accent: '#8FD3F4', eyes: 'dot' },
];

export interface DebugApi {
  ready: boolean;
  app: App;
  actions: App['actions'];
  selectors: typeof selectors;
  store: App['game']['store'];
  world: App['world'];
  ui: { open(panel: string, props?: unknown): void; close(): void; home(): void; state(): unknown };
  dev: {
    /** Erase everything and create `profiles` players (default 1), past the intro. */
    newGame(opts?: { profiles?: number; names?: string[] }): void;
    give(reward: Reward): void;
    /** Freeze the clock at an ISO date-time, or move today to a decimal hour. */
    setTime(isoOrHour: string | number): void;
    advanceDays(n: number): void;
    teleport(x: number, z: number): void;
    finishQuest(id: string): void;
    /** Unlock every island that exists (gives stars) and fly to one. */
    fly(island: string): void;
  };
}

export function installDebug(app: App, clock: ManualClock | null): DebugApi {
  const { game, actions, world, ui } = app;
  const api: DebugApi = {
    ready: false,
    app, actions, selectors, store: game.store, world,
    ui: {
      open: (panel, props) => ui.open(panel as ScreenId, (props ?? {}) as ScreenProps[ScreenId]),
      close: () => ui.close(),
      home: () => ui.home(),
      state: () => ui.get(),
    },
    dev: {
      newGame(opts = {}) {
        actions.resetGame();
        const n = opts.profiles ?? 1;
        const names = opts.names ?? ['Luna', 'Sol'];
        const ids: string[] = [];
        for (let i = 0; i < n; i++) { const r = actions.createProfile({ name: names[i] ?? `Jugador ${i + 1}`, avatar: LOOKS[i % LOOKS.length] }); if (r.ok) ids.push(r.value); }
        actions.completeSetup();
        if (ids[0]) { actions.selectProfile(ids[0]); actions.setBeat('intro'); }
        ui.home();
      },
      give(reward) { actions.devGrant(reward); },
      setTime(v) {
        if (!clock) { console.warn('[shimu] setTime needs ?debug=1 (manual clock)'); return; }
        if (typeof v === 'number') { const d = new Date(clock.now()); d.setHours(Math.floor(v), Math.round((v % 1) * 60), 0, 0); clock.set(d.getTime()); }
        else clock.set(new Date(v).getTime());
        actions.tick();
      },
      advanceDays(n) {
        if (!clock) { console.warn('[shimu] advanceDays needs ?debug=1 (manual clock)'); return; }
        clock.advance(n * 86400000);
        actions.tick();
      },
      teleport(x, z) { world.teleport({ x, z }); },
      finishQuest(id) { actions.completeQuest(id); },
      fly(island) { actions.devGrant({ stars: 200 }); actions.travel(island as IslandId); },
    },
  };
  (window as unknown as { __shimu: DebugApi }).__shimu = api;
  return api;
}
