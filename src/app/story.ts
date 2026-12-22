/**
 * "El secreto del Faro" on the islands (docs/GAME_DESIGN.md): the bridge's part of the story.
 *   save  → world   what the story has on this island (`setStory`), its marker
 *   world → rules   reaching a place, standing still, picking its things up, following Bruma
 *   UI              the scene of a goal just reached begins by itself once nothing else is on screen
 */
import { CONFIG } from '../core/config';
import { storyAt, thingsLeft, type StoryReach } from '../core/campaign';
import { campaignNow, faroLine, type StoryNow } from '../core/selectors';
import type { IslandDef } from '../data/islandDef';
import type { InteractTarget, MarkerKind, StoryShow } from '../engine/api';
import type { Profile } from '../core/types';
import type { App } from '../ui/app/context';
import { STORY_QUIET, type StoryUi } from '../ui/app/uiState';
import { placeOn, sceneFits, scenePlaced, stepKey, wayTo } from '../ui/screens/story/go';
import { secretHud } from '../ui/hud/secrets/state';
import { toast } from '../ui/kit';

/** How often the player's place is looked at (ms). */
const WATCH_MS = 200;

export interface StoryBridge {
  /** After any change of the save or the island (`layout` null = no island on screen). */
  sync(p: Profile | null, layout: IslandDef | null): void;
  /** The marker over what comes next. */
  mark(add: (target: InteractTarget, kind: MarkerKind) => void): void;
  /** The player used something: true = the story took it. */
  use(target: InteractTarget): boolean;
  dispose(): void;
}

export function startStory(app: App): StoryBridge {
  const { game, world, ui, audio, actions } = app;
  let now: StoryNow | null = null, p: Profile | null = null, isl: IslandDef | null = null;
  let shown = '', who: string | null = null, step: string | null = null, have = 0, lineSeq = 1;
  /** Scenes that already began by themselves: one the player left waits until they come back to it. */
  const begun = new Set<string>();
  let land = '', telling = false, calmFor = 0, last = { x: 0, z: 0 }, lineTimer = 0;
  const off: (() => void)[] = [];

  const set = (patch: Partial<StoryUi>): void => ui.set({ story: { ...(ui.get().story ?? STORY_QUIET), ...patch } });
  const key = (): string => (now && p ? `${p.id}|${stepKey(now)}` : '');
  const open = (): boolean => now?.state === 'going';
  const here = (): boolean => open() && !!isl && now!.island === isl.id;
  const place = () => (here() && now!.place ? placeOn(isl!, now!.place) : null);

  function line(who: NonNullable<StoryUi['line']>['who'], text: string | undefined): void {
    if (!text) return;
    set({ line: { key: lineSeq++, who, text } });
    app.say(text, 'es', { who });
    window.clearTimeout(lineTimer);
    lineTimer = window.setTimeout(() => set({ line: null }), CONFIG.campaign.lineMs);
  }
  const meanwhile = (i: number): void => line('lumi', p ? storyAt(game.data, p)?.step?.meanwhile?.[i] : undefined);

  function sync(profile: Profile | null, layout: IslandDef | null): void {
    const save = game.store.get();
    p = profile; isl = layout;
    now = p ? campaignNow(save, game.env(), p.id) : null;

    const k = open() ? key() : null;
    if (k !== step) {
      // a step that begins while playing shows its way; one found on opening the game waits for "¡Vamos!"
      set({ still: null, way: k && now && who === p?.id ? stepKey(now) : null, hop: 0 });
      step = k; have = now?.have ?? 0;
    } else if (now && now.have > have) {
      have = now.have;
      if (!now.scene) meanwhile(have - 1);
      else if (now.goal === 'decorate') toast({ text: '¡Quedó de maravilla! Sal a la isla y mira qué pasa.', icon: 'sofa', tone: 'peach', id: 'story-door', duration: 4200 });
    }

    who = p?.id ?? null;
    if ((isl?.id ?? '') !== land) { land = isl?.id ?? ''; set({ hop: 0 }); } // Bruma is back at the first point

    if (!world.island()) return;
    const goal = p && open() ? storyAt(game.data, p)?.step?.goal : undefined;
    const at = place(), s = here() ? storyAt(game.data, p!)!.step! : null;
    const show: StoryShow | null = now && isl ? {
      lamp: now.lamp, over: now.lit, hidden: now.hidden, along: now.along,
      haunts: here() ? now.haunts : null, sees: !!p && Object.values(p.outfit).includes(CONFIG.campaign.specs),
      waits: s?.shows && at ? { who: s.shows, at: at.at } : null,
      things: s && goal?.type === 'find' ? thingsLeft(game.data, p!).map(i => ({ id: i, model: goal.model, label: goal.one, at: goal.at[i]! })) : [],
      // (a scene still to be seen: she waits at the last point)
      flees: s && goal?.type === 'follow' ? { id: key(), at: now.scene ? goal.at.slice(-1) : goal.at } : null,
      trail: open() && (!now.scene || scenePlaced(now)) && !now.door && ui.get().story?.way === stepKey(now) ? (here() ? wayTo(app, now, isl) : isl.spots.find(q => q.service === 'balloon')) ?? null : null,
    } : null;
    if (show?.trail) show.trail = { x: show.trail.x, z: show.trail.z };
    const sKey = JSON.stringify([world.island(), show]);
    if (sKey !== shown) { shown = sKey; world.setStory(show); }
  }

  function mark(add: (target: InteractTarget, kind: MarkerKind) => void): void {
    if (!open() || !isl) return;
    if (!here()) {
      const b = isl.spots.find(q => q.service === 'balloon');
      if (b && (!now!.scene || scenePlaced(now!)) && !now!.door) add({ kind: 'spot', id: b.id, service: b.service }, 'story');
      return;
    }
    const at = place();
    if (at?.target && now!.goal !== 'find' && (!now!.scene || begun.has(key()) || scenePlaced(now!))) add(at.target, 'story');
  }

  /** The goal is reached: its scene follows at once (it is what the player asked for). */
  function reach(what: StoryReach): boolean {
    if (!actions.storyReach(what).ok) return false;
    play();
    return true;
  }
  const play = (): void => ui.open('scene', {});
  // (whoever opens it: the fishing screen and "¡A ver qué pasa!" do too; only as it opens, for the step ends before it closes)
  off.push(ui.subscribe(s => {
    const on = s.stack.some(e => e.id === 'scene' && !(e.props as { opening?: boolean }).opening);
    if (on && !telling) begun.add(key());
    telling = on;
  }));

  function use(target: InteractTarget): boolean {
    if (!now || !p) return false;
    if (target.kind === 'story' && target.id === 'bruma' && now.lit) {
      const l = faroLine(game.data, p, game.env().day);
      audio.sfx('heart');
      if (l) line(l.who, l.say);
      return true;
    }
    if (!here()) return false;
    const at = place()?.target;
    const mine = target.kind === 'story' || (!!at && at.kind === target.kind && at.id === target.id);
    if (!mine) return false;
    if (now.scene) { play(); return true; }
    const g = now.goal;
    if (g === 'meet' || g === 'home') return target.kind !== 'story' && reach(g);
    if (g === 'follow') return target.kind === 'story' && reach(g);
    if (g !== 'go') return false; // its own screen opens, and the scene follows when it closes
    if (!reach(g)) return false;
    if (target.kind === 'spot') actions.visitSpot(target.id);
    return true;
  }

  off.push(world.on('storyPick', ({ id }) => {
    const r = actions.storyPick(id);
    if (r.ok) audio.sfx('collect');
  }));
  off.push(world.on('storyHop', ({ left }) => {
    audio.sfx('giggle', { gain: 0.6, pitch: 1.2 });
    const goal = p ? storyAt(game.data, p)?.step?.goal : undefined;
    if (goal?.type !== 'follow') return;
    set({ hop: goal.at.length - 1 - left });
    sync(p, isl); // the drops lead to where she is now
    meanwhile(goal.at.length - 2 - left);
  }));

  /** Nothing over the island: no screen, curtain or celebration of this player, and no little secret going on. */
  const calm = (): boolean => {
    const s = ui.get(), h = secretHud.get();
    return !h.scene && !h.cards.length && !s.stack.length && s.curtain === null && s.worldReady && !document.hidden && !s.moments.some(m => m.event.profile === p?.id);
  };

  function watch(): void {
    if (!open() || !p || !calm()) { calmFor = 0; return; }
    calmFor += WATCH_MS;
    const g = now!.goal;
    if (now!.scene) {
      if (g !== 'meet' && !begun.has(key()) && calmFor >= CONFIG.campaign.sceneAfterMs && isl && sceneFits(app, now!, isl)) play();
      return;
    }
    const me = world.playerPos(), moved = Math.hypot(me.x - last.x, me.z - last.z);
    last = me;
    const at = place();
    if (!at) { if (ui.get().story?.still != null) set({ still: null }); return; }
    const d = Math.hypot(me.x - at.at.x, me.z - at.at.z);
    if (g === 'home' || (g === 'go' && at.target?.kind === 'spot' && at.target.service === 'none')) {
      if (d <= Math.max(at.r, CONFIG.campaign.reach)) reach(g);
      return;
    }
    if (g !== 'still') return;
    const goal = storyAt(game.data, p)!.step!.goal, was = ui.get().story?.still ?? null;
    if (goal.type !== 'still' || (d > CONFIG.campaign.stillReach && !was)) { if (was !== null) set({ still: null }); return; }
    const quiet = d <= CONFIG.campaign.stillReach && moved < 0.02 && !ui.get().moving;
    if (was === null && quiet) meanwhile(0);
    const k = Math.min(1, Math.max(0, (was ?? 0) + (WATCH_MS / 1000 / goal.seconds) * (quiet ? 1 : -CONFIG.campaign.stillEase)));
    if (k >= 1) { set({ still: null }); audio.sfx('magic'); reach('still'); return; }
    if (k !== was) set({ still: k });
  }
  const timer = window.setInterval(watch, WATCH_MS);

  return {
    sync, mark, use,
    dispose(): void { window.clearInterval(timer); window.clearTimeout(lineTimer); for (const f of off) f(); },
  };
}
