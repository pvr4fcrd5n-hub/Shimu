/**
 * A WorldApi with no 3D: lets the UI run (and be screenshot-tested) without WebGL.
 * Thumbnails are simple coloured SVG placeholders. Use `fire` to simulate engine events in tests.
 */
import type { Vec2 } from '../core/types';
import type { AguaCue, AguaMoment, AguaSound, BeeCue, BowlCue, GiftLook, GiftMoment, GrapeCue, GrapeMoment, GrapeSound, InteractTarget, RaceCue, RaceShow, RoomScene, RoscaCue, RoscaMoment, RoscaSound, RoscaTouch, ThumbRequest, WorldApi, WorldEvents, WorldMode } from './api';
import { canPlace, firstFreeSpot } from '../core/room';
import { CATALOGS } from '../data';
import { giftPaper, giftRibbon } from '../data/gifts';

type Handlers = { [K in keyof WorldEvents]?: Set<(p: WorldEvents[K]) => void> };

export interface StubWorld extends WorldApi {
  fire<K extends keyof WorldEvents>(ev: K, payload: WorldEvents[K]): void;
  log: string[];
}

function hashHue(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
}

function placeholder(label: string, size: number): string {
  const hue = hashHue(label);
  const text = label.replace(/[^a-zA-Z0-9]/g, ' ').trim().split(/\s+/).map(w => w[0] ?? '').join('').slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">` +
    `<rect width="100" height="100" rx="24" fill="hsl(${hue} 70% 86%)"/>` +
    `<circle cx="50" cy="46" r="26" fill="hsl(${hue} 60% 72%)"/>` +
    `<text x="50" y="56" font-family="sans-serif" font-size="24" font-weight="700" text-anchor="middle" fill="hsl(${hue} 40% 30%)">${text}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** A roll, a spool, a bow or a present in their real colours: enough to judge a screen by. */
function giftPicture(part: 'paper' | 'ribbon' | 'bow' | 'present', look: GiftLook, size: number): string {
  const [a, b, c] = giftPaper(look.paper).colors, r = giftRibbon(look.ribbon).color, stroke = 'stroke="#4b3069" stroke-opacity=".35" stroke-width="2"';
  const pattern = `<defs><pattern id="p" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="${a}"/><circle cx="4" cy="4" r="3" fill="${b}"/><circle cx="12" cy="12" r="3" fill="${c ?? b}"/></pattern></defs>`;
  const bow = (x: number, y: number, k: number): string => `<g transform="translate(${x} ${y}) scale(${k})" fill="${r}" ${stroke}>${look.bow === 'mono' ? '<path d="M0 0C-12-22-34-20-32 0s20 18 32 0C12-22 34-20 32 0S12 18 0 0Z"/><circle r="8"/>' : look.bow === 'rosa' ? '<circle r="26"/><circle r="18"/><circle r="10"/>' : '<path d="M0 0C-30-6-34 20-22 30M0 0C30-6 34 20 22 30M0 0C-8-30 20-34 24-20M0 0C6-26-26-34-26-16" fill="none" stroke="'.concat(r, '" stroke-opacity="1" stroke-width="8" stroke-linecap="round"/><circle r="9"/>')}</g>`;
  const body = part === 'paper' ? `<g transform="rotate(-38 50 50)"><rect x="6" y="32" width="88" height="36" rx="10" fill="url(#p)" ${stroke}/><ellipse cx="91" cy="50" rx="7" ry="18" fill="#fff6e4" ${stroke}/></g>`
    : part === 'ribbon' ? `<rect x="24" y="26" width="52" height="48" fill="${r}" ${stroke}/><ellipse cx="50" cy="26" rx="34" ry="11" fill="#fff6e4" ${stroke}/><ellipse cx="50" cy="76" rx="34" ry="11" fill="#fff6e4" ${stroke}/>`
    : part === 'bow' ? bow(50, 50, 1.3)
    : `<rect x="16" y="42" width="68" height="50" rx="8" fill="url(#p)" ${stroke}/><rect x="42" y="42" width="16" height="50" fill="${r}"/><rect x="11" y="32" width="78" height="17" rx="7" fill="url(#p)" ${stroke}/><rect x="42" y="32" width="16" height="17" fill="${r}"/>${bow(50, 26, 0.7)}`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${pattern}${body}</svg>`);
}

export function createStubWorld(): StubWorld {
  const handlers: Handlers = {};
  const log: string[] = [];
  let mode: WorldMode = 'explore';
  let island: string | null = null;
  let pos: Vec2 = { x: 0, z: 0 };
  // room: the same rules as the 3D room, so the decorating UI can be tested without WebGL
  let room: RoomScene | null = null;
  let selected: string | null = null;
  const select = (uid: string | null) => {
    if (uid === selected) return;
    selected = uid;
    const p = uid ? room?.room.placed.find(q => q.uid === uid) : undefined;
    fire('roomSelect', p ? { uid: p.uid, item: p.item } : null);
  };
  const note = (s: string) => { log.push(s); if (log.length > 200) log.shift(); };
  const fire = <K extends keyof WorldEvents>(ev: K, payload: WorldEvents[K]) => {
    handlers[ev]?.forEach(fn => fn(payload));
  };
  // a pretend race: the count, then every question with its bubbles a moment later, bolts, laps and the end
  let show: RaceShow | null = null, raceT = 0, lane = 1, bolts = 0, held = false;
  const stopRace = (): void => { window.clearInterval(raceT); raceT = 0; held = false; };
  const startRace = (r: RaceShow): void => {
    stopRace(); lane = 1; bolts = 0;
    const TICK = 100, plan: [number, () => void][] = [];
    let at = 700, right = 0, picked = 0, me = 0;
    for (const n of [3, 2, 1, 0] as const) { plan.push([at, () => { fire('raceCount', { n }); fire('raceSound', n ? 'count' : 'go'); }]); at += 700; }
    plan.push([at, () => fire('racePlace', { place: 3 })]);
    r.gates.forEach((g, gate) => {
      plan.push([at + 200, () => { for (let i = 0; i < 2; i++) { picked++; if (bolts < 10) fire('racePick', { n: ++bolts, full: bolts >= 10 }); fire('raceSound', bolts >= 10 ? 'full' : 'bolt'); } }]);
      plan.push([at + 600, () => fire('raceAsk', { gate, secs: 0.9 })]);
      plan.push([at + 1500, () => { const ok = lane === g.right; if (ok) right++; fire('raceGate', { gate, lane: lane as 0 | 1 | 2, ok }); fire('raceSound', ok ? 'right' : 'wrong'); }]);
      at += 2900;
      const lap = Math.floor(((gate + 1) / r.gates.length) * r.laps) + 1;
      if (lap <= r.laps && lap > Math.floor((gate / r.gates.length) * r.laps) + 1) plan.push([at, () => { fire('raceLap', { lap }); fire('raceSound', 'lap'); }]);
      if (gate === 1 || gate === 4) plan.push([at, () => { fire('racePlace', { place: gate === 1 ? 2 : 1 }); fire('raceSound', 'pass'); }]);
    });
    const end = at;
    plan.push([end, () => fire('raceSound', 'finish')]);
    plan.push([end + 1200, () => { stopRace(); const place = right >= 5 ? 1 : 3, order: ('me' | string)[] = r.rivals.map(x => x.npc); order.splice(place - 1, 0, 'me'); fire('raceDone', { place, right, asked: r.gates.length, bolts: picked, secs: Math.round(end / 1000), order }); }]);
    let t = 0;
    raceT = window.setInterval(() => {
      if (held) return;
      t += TICK;
      while (plan.length && raceT && plan[0]![0] <= t) plan.shift()![1]();
      if (raceT && t % 200 === 0) { me = Math.min(1, Math.max(0, (t - 2800) / (end - 2800))); fire('raceAt', { me, rivals: r.rivals.map((_, i) => Math.min(1, me * (1.03 - i * 0.04))) }); }
    }, TICK);
  };
  const raceCue = (cue: RaceCue): void => {
    if (cue.op === 'go' || cue.op === 'skip') { if (show && !raceT) startRace(show); }
    else if (cue.op === 'lane') lane = Math.min(2, Math.max(0, lane + cue.by));
    else if (cue.op === 'hold') held = cue.on;
    else if (cue.op === 'turbo' && bolts >= 10) { bolts = 0; fire('racePick', { n: 0, full: false }); fire('raceSound', 'turbo'); }
  };
  // a pretend alley: a set of ten, then what still stands; how many fall comes from a short list, always the same
  let pins: number[] = [], rolls = 0;
  const FIRST = [7, 10, 4, 8, 6, 9, 5, 3], SECOND = [2, 9, 1, 3, 0, 4];
  const bowlCue = (cue: BowlCue): void => {
    if (cue.op === 'set') pins = Array.from({ length: 10 }, (_, i) => i).filter(i => cue.up?.[i] ?? true);
    if (cue.op !== 'roll') return;
    const list = pins.length === 10 ? FIRST : SECOND, n = Math.min(pins.length, list[rolls % list.length]!), from = (rolls * 3) % Math.max(1, pins.length - n + 1);
    const fell = pins.slice(from, from + n);
    rolls++; pins = pins.filter(i => !fell.includes(i));
    fire('bowlSound', { what: 'curl', hard: 1 });
    window.setTimeout(() => fell.forEach(() => fire('bowlSound', { what: 'pin', hard: 0.7 })), 600);
    window.setTimeout(() => { fire('bowlSound', { what: 'stop', hard: 1 }); fire('bowlRolled', { fell, up: pins.length }); }, 900);
  };
  // a pretend drinks stand: an open tap gives a mark every 260 ms, people come, drink and go at once
  const agua = { parts: 2, marks: 0, jar: -1, got: 0, line: 0, hold: true, timer: 0 };
  const aguaHeard = (what: AguaSound, hard = 0.5): void => fire('aguaSound', { what, hard });
  const aguaClose = (): void => { window.clearInterval(agua.timer); if (agua.jar >= 0) { aguaHeard('close'); fire('aguaPour', { jar: agua.jar, marks: agua.got }); } agua.jar = -1; };
  const aguaCue = (c: AguaCue): void => {
    const later = (ms: number, what: AguaMoment): void => { window.setTimeout(() => fire('aguaAt', what), ms); };
    if (c.op === 'set') { aguaClose(); agua.line = c.guests.length; agua.marks = 0; }
    else if (c.op === 'come') { if (agua.line > 0) { agua.line--; later(200, 'here'); } }
    else if (c.op === 'glass') { aguaClose(); agua.parts = c.parts; agua.marks = 0; }
    else if (c.op === 'hold') { agua.hold = c.on; if (!c.on) aguaClose(); }
    else if (c.op === 'open' && agua.hold && agua.jar < 0) {
      if (agua.marks >= agua.parts) { aguaHeard('full'); fire('aguaFull', undefined); return; }
      agua.jar = c.n; agua.got = 1; agua.marks++; aguaHeard('open', agua.marks / agua.parts);
      agua.timer = window.setInterval(() => { if (agua.marks >= agua.parts) { aguaClose(); return; } agua.marks++; agua.got++; aguaHeard('mark', agua.marks / agua.parts); }, 260);
    } else if (c.op === 'close') aguaClose();
    else if (c.op === 'empty') { aguaClose(); agua.marks = 0; aguaHeard('pour'); later(220, 'clean'); }
    else if (c.op === 'serve') { aguaHeard(c.ok ? 'gulp' : 'no'); later(320, c.ok ? 'drunk' : 'back'); }
    else if (c.op === 'pay') aguaHeard('coin');
    else if (c.op === 'leave') later(200, 'gone');
    else if (c.op === 'idle') aguaClose();
  };
  // a pretend party: a bell for each grape, a short show, and a rocket for each touch of the sky
  const uvas = { lit: 0, sky: false };
  const uvasHeard = (what: GrapeSound, at = 0, hard = 0.6): void => fire('uvasSound', { what, at, hard });
  const rocket = (at: number): void => { uvasHeard('launch', at); window.setTimeout(() => uvasHeard('burst', at, 0.8), 700); };
  const uvasCue = (c: GrapeCue): void => {
    const later = (ms: number, what: GrapeMoment): void => { window.setTimeout(() => fire('uvasAt', what), ms); };
    if (c.op === 'idle') { uvas.lit = c.awake ? 12 : 0; uvas.sky = false; }
    else if (c.op === 'grape') { uvas.lit++; uvasHeard('bell', 0, uvas.lit / 12); window.setTimeout(() => uvasHeard('munch'), 420); }
    else if (c.op === 'no') uvasHeard('mumble');
    else if (c.op === 'midnight') { uvas.sky = true; uvasHeard('wake'); later(300, 'awake'); later(700, 'up'); later(1300, 'year'); later(2600, 'done'); [900, 1200, 1500, 1900].forEach((ms, i) => window.setTimeout(() => rocket(i / 2 - 0.75), ms)); }
    else if (c.op === 'wish') { uvas.sky = true; rocket(0); later(760, 'open'); }
    else if (c.op === 'sky') uvas.sky = true;
  };
  // a pretend Rosca: a ring in the middle of the picture; whatever takes its time is over a moment later
  const rosca = { state: 'off' as 'off' | 'dough' | 'marks' | 'bread' | 'choose' | 'eat', of: 16, cuts: [] as number[], seats: 1 };
  const roscaHeard = (what: RoscaSound, at = 0, hard = 0.6): void => fire('reyesSound', { what, at, hard });
  /** Where something round the ring is on the screen: `k` = its share of the way round, from the far side, clockwise. */
  const roundRing = (k: number, wide = 1): { x: number; y: number; r: number } => {
    const R = Math.min(window.innerWidth, window.innerHeight) * 0.36 * wide, a = k * Math.PI * 2;
    return { x: window.innerWidth / 2 + Math.sin(a) * R, y: window.innerHeight * 0.44 - Math.cos(a) * R * 0.62, r: 26 };
  };
  const roscaSpot = (w: RoscaTouch, of?: number): { x: number; y: number; r: number } | null => {
    if (w.what === 'seat') return w.at < 0 || w.at >= rosca.seats ? null : roundRing((w.at - (rosca.seats - 1) / 2) / 14, 1.35);
    if (w.what !== 'piece') return roundRing(w.at / (of ?? rosca.of));
    const n = rosca.cuts.length, a = rosca.cuts[w.at]; if (a === undefined) return null;
    const b = w.at + 1 < n ? rosca.cuts[w.at + 1]! : rosca.cuts[0]! + (of ?? rosca.of);
    return roundRing((a + b) / 2 / (of ?? rosca.of));
  };
  const roscaCue = (c: RoscaCue): void => {
    const later = (ms: number, what: RoscaMoment): void => { window.setTimeout(() => fire('reyesAt', what), ms); };
    if (c.op === 'dough') { rosca.state = 'dough'; rosca.of = c.tops.length; rosca.cuts = []; }
    else if (c.op === 'top') roscaHeard(c.top ? 'land' : 'off');
    else if (c.op === 'hide') { for (let i = 0; i < c.dolls; i++) window.setTimeout(() => roscaHeard('doll', 0, (i + 1) / c.dolls), 80 * i); window.setTimeout(() => roscaHeard('spin'), 260); later(420, 'hidden'); }
    else if (c.op === 'bake') { rosca.state = 'bread'; roscaHeard('oven'); window.setTimeout(() => roscaHeard('ding'), 380); later(460, 'baked'); }
    else if (c.op === 'bread') { rosca.state = 'bread'; rosca.of = c.of; rosca.cuts = [...c.cuts].sort((a, b) => a - b); }
    else if (c.op === 'marks') { rosca.state = c.of ? 'marks' : 'bread'; if (c.of) rosca.of = c.of; }
    else if (c.op === 'cut') {
      roscaHeard('knife');
      if (c.ok) { rosca.of = c.of; rosca.cuts = [...new Set([...rosca.cuts, c.at])].sort((a, b) => a - b); }
      window.setTimeout(() => roscaHeard(c.ok ? 'crack' : 'no'), 120); later(c.ok ? 260 : 320, c.ok ? 'cut' : 'healed');
    } else if (c.op === 'guests') { rosca.seats = c.who.length + 1; roscaHeard('step'); later(300, 'seated'); }
    else if (c.op === 'choose') rosca.state = 'choose';
    else if (c.op === 'mine') { rosca.state = 'eat'; roscaHeard('plate'); later(320, 'served'); }
    else if (c.op === 'bite') { roscaHeard('bite'); if (c.doll !== null) window.setTimeout(() => roscaHeard('found'), 160); later(260, 'bitten'); }
    else if (c.op === 'party') roscaHeard('cheer');
    else if (c.op === 'idle') { rosca.state = 'off'; rosca.cuts = []; rosca.seats = 1; }
  };
  if (typeof window !== 'undefined') window.addEventListener('pointerdown', e => {
    if (mode !== 'spotgame' || rosca.state === 'off' || (e.target as Element | null)?.tagName !== 'CANVAS') return;
    const seats = Array.from({ length: rosca.seats }, (_, at): RoscaTouch => ({ what: 'seat', at }));
    const ring = rosca.state === 'eat' ? [] : rosca.state === 'choose' || rosca.state === 'bread' ? rosca.cuts.map((_, at): RoscaTouch => ({ what: 'piece', at }))
      : Array.from({ length: rosca.of }, (_, at): RoscaTouch => ({ what: rosca.state === 'dough' ? 'place' : 'mark', at }));
    let best: RoscaTouch | null = null, far = 60;
    for (const t of [...ring, ...seats]) { const p = roscaSpot(t); if (!p) continue; const d = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (d < far) { far = d; best = t; } }
    if (best) fire('reyesTouch', best);
  });
  if (typeof window !== 'undefined') window.addEventListener('pointerdown', e => { if (mode === 'spotgame' && uvas.sky && (e.target as Element | null)?.tagName === 'CANVAS') rocket((e.clientX / window.innerWidth) * 2 - 1); });
  const gift = { wrapped: false };
  return {
    log,
    fire,
    async mount() { note('mount'); queueMicrotask(() => fire('ready', undefined)); },
    dispose() { note('dispose'); },
    setQuality(q) { note('quality ' + q); },
    async loadIsland(id) { island = id; note('loadIsland ' + id); fire('arrive', { island: id }); fire('ready', undefined); },
    island: () => island,
    setPlayer() { note('setPlayer'); },
    setPreview() { note('setPreview'); },
    setVisitors(list) { note('setVisitors ' + list.length); },
    setPet(look) { note('setPet ' + (look ? look.stage + ' ' + look.species : 'null')); },
    setPetScene(look) { note('setPetScene ' + (look ? look.stage + ' ' + look.species : 'null')); },
    pet(cue) { note('pet ' + cue.op); },
    setRunaway(book) { note('setRunaway ' + (book?.id ?? 'null')); },
    setStory(show) { note('setStory ' + (show ? show.lamp.filter(Boolean).length : 'null')); },
    story(cue) { note('story ' + cue.op); if (cue.op === 'cue') setTimeout(() => fire('storyDone', { cue: cue.cue }), 60); },
    setHide(game) { note('setHide ' + (game ? game.hiders.map(h => h.id).join(' ') : 'null')); },
    hide(cue) { note('hide ' + cue.op); },
    setMaps(hunt) { note('setMaps ' + (hunt ? `${hunt.at.x},${hunt.at.z}` : 'null')); },
    maps(cue) { note('maps ' + cue.op); },
    setLibrary(show) { note('setLibrary ' + show.books.length); },
    library(cue) { note('library ' + cue.op); },
    setCinema() { note('setCinema'); },
    setPhoto(set) { note('setPhoto ' + set.pose + ' ' + set.face + ' ' + set.guests.map(g => g.id).join(' ')); },
    photoNear(k) { note('photoNear ' + k.toFixed(2)); },
    snapPhoto(frame, size) {
      // a pretend picture: a sky, a field and somebody in the middle
      note('snapPhoto ' + size);
      const cv = document.createElement('canvas'); cv.width = cv.height = size;
      const c = cv.getContext('2d'); if (!c) return null;
      c.fillStyle = '#BFE6F7'; c.fillRect(0, 0, size, size); c.fillStyle = '#A9DE9B'; c.fillRect(0, size * 0.62, size, size * 0.38);
      c.fillStyle = '#FFB3CF'; c.beginPath(); c.arc(size / 2, size * 0.52, size * 0.16, 0, Math.PI * 2); c.fill();
      return cv;
    },
    cinema(cue) { note('cinema ' + cue.op); },
    wheel(cue) { note('wheel ' + cue.op); if (cue.op === 'show') window.setTimeout(() => fire('wheelSound', 'built'), 300); },
    setRace(r) { note('setRace ' + r.planet); show = r; stopRace(); if (mode === 'race') window.setTimeout(() => fire('raceReady', undefined), 60); },
    race(cue) { note('race ' + cue.op); if (mode === 'race') raceCue(cue); },
    setGift(table) { note(`setGift ${table.side} ${table.item ?? 'null'}`); },
    gift(cue) {
      note('gift ' + cue.op + (cue.op === 'open' ? ' ' + cue.step : ''));
      if (mode !== 'gift') return;
      const wrapped = cue.op === 'wrap' && !gift.wrapped;
      if (cue.op === 'wrap') { if (!wrapped) fire('giftSound', 'puff'); gift.wrapped = true; }
      if (cue.op === 'unwrap' || cue.op === 'thing') gift.wrapped = false;
      const moment: GiftMoment | null = wrapped ? 'wrapped' : cue.op === 'send' ? 'gone' : cue.op === 'open' ? (['bow', 'paper', 'thing'] as const)[cue.step - 1]! : null;
      if (moment) window.setTimeout(() => fire('giftMoment', moment), 260);
    },
    setBee(table) { note('setBee ' + (table.contest ? 'contest' : 'day')); },
    chat(cue) {
      note('chat ' + cue.op + (cue.op === 'feel' ? ` ${cue.who} ${cue.feel}` : cue.op === 'act' ? ' ' + cue.act : cue.op === 'give' ? ` ${cue.thing.is}${cue.ok ? '' : ' (no)'}` : ''));
      if (mode !== 'dialogue' || cue.op !== 'give') return;
      window.setTimeout(() => fire('chatMoment', 'given'), 160);
      if (!cue.ok) window.setTimeout(() => fire('chatMoment', 'back'), 320);
    },
    bee(cue: BeeCue) {
      note('bee ' + cue.op + (cue.op === 'word' ? ' ' + cue.word : ''));
      if (mode !== 'bee') return;
      if (cue.op === 'word') window.setTimeout(() => fire('beeMoment', 'open'), 160);
      if (cue.op === 'done') { window.setTimeout(() => fire('beeMoment', 'spelled'), 160); window.setTimeout(() => fire('beeMoment', 'poured'), 420); }
      if (cue.op === 'full') window.setTimeout(() => fire('beeMoment', 'full'), 260);
    },
    setDoorGifts(doors) { note('setDoorGifts ' + doors.map(d => d.gifts.length).join(' ')); },
    brew(cue) { note('brew ' + cue.op); },
    spotGame(game, cue) {
      note(game + ' ' + cue.op);
      if (mode !== 'spotgame') return;
      if (game === 'bowling') bowlCue(cue as BowlCue); else if (game === 'aguas') aguaCue(cue as AguaCue); else if (game === 'uvas') uvasCue(cue as GrapeCue); else if (game === 'reyes') roscaCue(cue as RoscaCue);
    },
    roscaAt: (what, of) => (mode === 'spotgame' && rosca.state !== 'off' ? roscaSpot(what, of) : null),
    crystalTips: () => null,
    chatHeads: () => (mode !== 'dialogue' ? null : window.innerWidth < window.innerHeight
      ? { you: { x: window.innerWidth * 0.32, y: window.innerHeight * 0.46, r: 40 }, friend: { x: window.innerWidth * 0.7, y: window.innerHeight * 0.44, r: 40 } }
      : { you: { x: window.innerWidth * 0.16, y: window.innerHeight * 0.5, r: 40 }, friend: { x: window.innerWidth * 0.36, y: window.innerHeight * 0.48, r: 40 } }),
    meet(id) { note('meet ' + id); return true; },
    jarTags: () => (mode === 'spotgame' ? [0, 1, 2, 3].map(i => ({ x: window.innerWidth / 2 + (i - 1.5) * 84 + (i < 2 ? -14 : 14), y: window.innerHeight * 0.46, w: 78 })) : null),
    setGems(gems) { note('setGems ' + gems.length); },
    setPotion(p) { note('setPotion ' + (p ? p.effect : 'null')); },
    setSpots(o) { note('setSpots ' + Object.keys(o).length); },
    setRoom(scene) {
      note('setRoom ' + (scene ? scene.room.placed.length : 'null'));
      room = scene;
      if (selected && !scene?.room.placed.some(p => p.uid === selected)) select(null);
    },
    roomAdd(item) {
      note('roomAdd ' + item);
      if (!room) return false;
      const n = room.room.size;
      const spot = firstFreeSpot(room.room, CATALOGS.items, item, { x: Math.floor(n / 2), z: Math.floor(n / 2) });
      if (!spot) return false;
      fire('roomPlace', { uid: null, ...spot });
      return true;
    },
    roomSelect(uid) { note('roomSelect ' + uid); select(uid && room?.room.placed.some(p => p.uid === uid) ? uid : null); },
    roomRotate() {
      note('roomRotate');
      const p = room?.room.placed.find(q => q.uid === selected);
      if (!room || !p || p.wall !== undefined) return false;
      for (let k = 1; k < 4; k++) {
        const rot = ((p.rot + k) % 4) as 0 | 1 | 2 | 3;
        const to = { item: p.item, x: p.x, z: p.z, rot };
        if (canPlace(room.room, CATALOGS.items, to, p.uid).ok) { fire('roomPlace', { uid: p.uid, ...to }); return true; }
      }
      return false;
    },
    setCollected(ids) { note('setCollected ' + ids.length); },
    setMarkers(list) { note('setMarkers ' + list.length); },
    setWorldState() { note('setWorldState'); },
    setMode(m) { if (m !== 'race') stopRace(); mode = m; note('setMode ' + m); if (m === 'library') window.setTimeout(() => fire('libraryReady', undefined), 60); if (m === 'bee') window.setTimeout(() => fire('beeReady', undefined), 60); if (m === 'cinema') window.setTimeout(() => fire('cinemaReady', undefined), 60); if (m === 'gift') { gift.wrapped = false; window.setTimeout(() => fire('giftReady', undefined), 60); } if (m === 'race') window.setTimeout(() => fire('raceReady', undefined), 60); },
    mode: () => mode,
    setViewInsets() { /* no-op */ },
    fishing() { /* no-op */ },
    setFishing() { /* no-op */ },
    turn() { /* no-op */ },
    showRide(on) { note('showRide ' + on); },
    async walkTo(target: InteractTarget | Vec2, opts) {
      note('walkTo');
      await new Promise(r => setTimeout(r, 150));
      if ('kind' in target) { if (opts?.interact) fire('interact', { target }); } else pos = { ...target };
      return true;
    },
    playerPos: () => pos,
    teleport(p) { pos = { ...p }; },
    emote(name) { note('emote ' + name); },
    npcEmote(id, name) { note(`npcEmote ${id} ${name}`); },
    celebrate(kind) { note('celebrate ' + kind); },
    setClock() { /* no-op */ },
    setInputEnabled() { /* no-op */ },
    setSecrets(look) { note('setSecrets ' + (look ? `${look.seen.length}+${look.ducks.length}` : 'none')); },
    playSecret(id, step) { note(`playSecret ${id} ${step ?? ''}`); },
    useNearest() { note('useNearest'); },
    async renderThumb(req: ThumbRequest) {
      if (req.kind === 'picture') return placeholder(req.spec.id, 240);
      const size = req.size ?? 128;
      if (req.kind === 'thing') return placeholder(req.is, size);
      if (req.kind === 'item') return placeholder(req.item, size);
      if (req.kind === 'npc') return placeholder(req.npc, size);
      if (req.kind === 'pet') return placeholder(req.pet.stage + ' ' + req.pet.species, size);
      if (req.kind === 'house') return placeholder('house ' + req.stage, size);
      if (req.kind === 'book') return placeholder('book ' + req.cover.emblem, size);
      if (req.kind === 'model') return placeholder(req.model, size);
      if (req.kind === 'cart') return placeholder('cart ' + req.cart, size);
      if (req.kind === 'gift') return giftPicture(req.part, req.look, size);
      return placeholder(req.avatar.species, size);
    },
    on(ev, fn) {
      const set = (handlers[ev] ??= new Set() as never) as Set<typeof fn>;
      set.add(fn);
      return () => { set.delete(fn); };
    },
    stats: () => ({ fps: 60, drawCalls: 0, triangles: 0 }),
    picture: () => ({ fps: 0, detail: 'high', auto: true, limit: 0 }),
  };
}
