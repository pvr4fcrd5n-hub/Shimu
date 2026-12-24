/**
 * A chat in English ('dialogue' mode): what the two of them do while they talk. The words, the questions and their order
 * are the screen's (src/ui/screens/Chat.tsx); here the player does what was asked, somebody shows how they feel, and a
 * thing goes from hand to hand.
 */
import * as THREE from 'three';
import type { ChatAct, ChatFeel, ChatThing } from '../../data/schema';
import type { ChatCue, ChatMoment } from '../api';
import type { Critter, EmoteId } from '../critter/rig';
import { clamp01, easeInOut, easeOutBack } from '../kit/math';
import type { ThingSet } from '../lesson/set';
import type { Actor } from './actor';
import type { Particles } from './fx';
import { glints } from './spotShow';

const FEELS: Record<ChatFeel, EmoteId> = {
  talk: 'talk', wave: 'wave', cheer: 'cheer', nod: 'nod', no: 'no', laugh: 'laugh', think: 'think', surprise: 'surprise', sad: 'sad', spin: 'spin', dance: 'dance', heart: 'pHeart', hug: 'pHugMe', shy: 'pShy',
};
const ACTS: Record<ChatAct, EmoteId> = {
  jump: 'pJump', turn: 'spin', dance: 'dance', sit: 'sit', lie: 'pLie', sleep: 'sleep', wave: 'wave', fly: 'pFly', star: 'pStar', heart: 'pHeart', hug: 'pHugMe', hide: 'peek', hands_up: 'cheer', think: 'think',
};
/** A pose that would last for ever, when it only says how somebody feels. */
const HELD = new Set<EmoteId>(['pHeart', 'pHugMe', 'pShy']);
const HELD_FOR = 1.9;
/** The flight of a thing: it grows in the hand, crosses, is looked at, and goes away or comes back (seconds). */
const GROW = 0.22, FLY = 0.68, KEEP = 0.62, SHOW = 0.95, BACK = 0.6, GONE = 0.2;
/** How big what is handed over looks (its radius), by how many there are. */
const REACH = [0.25, 0.3, 0.32, 0.34, 0.36];

interface Flight { set: ThingSet | null; size: number; ok: boolean; t: number; told: boolean; asked: boolean }

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3();

export class ChatShow {
  readonly group = new THREE.Group();
  private you: Actor | null = null;
  private friend: Actor | null = null;
  private flight: Flight | null = null;
  private until: { c: Critter; left: number; what: EmoteId }[] = [];
  /** A cue that comes later leaves behind whatever the one before was still waiting for. */
  private turn = 0;
  private art: Promise<typeof import('../lesson')> | null = null;
  private doing = false;

  constructor(private fx: Particles, private tell: (m: ChatMoment) => void) {}

  /** What the player is busy with: doing what was asked, handing something over, or only talking. */
  get busy(): 'act' | 'give' | 'talk' { return this.doing ? 'act' : this.flight ? 'give' : 'talk'; }

  cue(c: ChatCue, you: Actor, friend: Actor | null): void {
    this.you = you; this.friend = friend;
    const mine = ++this.turn;
    if (c.op === 'feel') {
      const who = c.who === 'you' ? you : friend, what = FEELS[c.feel];
      if (c.who === 'you' && this.doing) { this.doing = false; }
      if (who) this.once(who.critter, what);
      if (c.feel === 'cheer' || c.feel === 'heart') this.spark(who, c.feel === 'heart' ? '#FF9CC0' : '#FFE27A');
      return;
    }
    this.drop();
    if (c.op === 'rest') { if (this.doing) you.critter.stop(); this.doing = false; return; }
    if (c.op === 'act') { this.doing = true; this.over(you.critter, ACTS[c.act], mine); return; }
    // what is handed over is made first: it is in its hand when the arm goes up
    if (this.doing) { this.doing = false; you.critter.stop(); }
    const start = (set: ThingSet | null): void => {
      if (mine !== this.turn) { set?.dispose(); return; }
      const n = Math.min(5, Math.max(1, c.thing.n ?? 1));
      if (set) { set.obj.scale.setScalar(0.001); this.group.add(set.obj); }
      this.flight = { set, size: set ? REACH[n - 1]! / Math.max(0.05, set.r) : 1, ok: c.ok, t: 0, told: false, asked: false };
      you.critter.play('give');
    };
    this.make(c.thing).then(start, () => start(null)); // (without its picture the chat goes on all the same)
  }

  private async make(t: ChatThing): Promise<ThingSet | null> {
    const art = await (this.art ??= import('../lesson').catch((e: unknown) => { this.art = null; throw e; }));
    return art.thingSet(t.is, t.n, t.color);
  }

  /** The conversation is over: both on their feet, and nothing in the air. */
  end(): void {
    this.turn++;
    this.drop();
    for (const u of this.until) if (u.c.emoting === u.what) u.c.stop();
    this.until.length = 0;
    if (this.doing) this.you?.critter.stop();
    this.doing = false; this.you = this.friend = null;
  }

  private drop(): void {
    const f = this.flight; this.flight = null;
    if (f?.set) { this.group.remove(f.set.obj); f.set.dispose(); }
  }

  private once(c: Critter, what: EmoteId): void {
    this.until = this.until.filter(u => u.c !== c);
    c.play(what);
    if (HELD.has(what)) this.until.push({ c, left: HELD_FOR, what });
  }
  /** Again and again, until another cue. */
  private over(c: Critter, what: EmoteId, mine: number): void {
    c.play(what, { onEnd: () => { if (this.doing && mine === this.turn) this.over(c, what, mine); } });
  }
  private spark(who: Actor | null, color: string): void {
    if (who) glints(this.fx, who.critter.spot('head', 1, _p), 12, color, 0.8);
  }

  update(dt: number, t: number): void {
    for (const u of this.until) { u.left -= dt; if (u.left <= 0 && u.c.emoting === u.what) u.c.stop(); }
    this.until = this.until.filter(u => u.left > 0);
    const f = this.flight, you = this.you, friend = this.friend;
    if (!f || !you) return;
    f.t += dt;
    const near = (a: Actor, to: Actor | null, out: THREE.Vector3): THREE.Vector3 => {
      // in front of the chest, on the side of the other one
      a.critter.spot('tummy', 1, out);
      const yaw = to ? Math.atan2(to.x - a.x, to.z - a.z) : a.yaw;
      out.x += Math.sin(yaw) * 0.24; out.z += Math.cos(yaw) * 0.24; out.y += 0.1;
      return out;
    };
    near(you, friend, _a);
    if (friend) near(friend, you, _b); else _b.copy(_a).add(_p.set(0, 0.6, 0));
    const there = GROW + FLY, end = f.ok ? there + KEEP : there + SHOW + BACK;
    let k = 0, size = 1;
    if (f.t < GROW) size = easeOutBack(clamp01(f.t / GROW));
    else if (f.t < there) k = easeInOut((f.t - GROW) / FLY);
    else if (f.ok) { k = 1; size = 1 - easeInOut(clamp01((f.t - there - KEEP * 0.45) / (KEEP * 0.55))); }
    else if (f.t < there + SHOW) k = 1;
    else { k = 1 - easeInOut(clamp01((f.t - there - SHOW) / BACK)); size = f.t > end ? 1 - clamp01((f.t - end) / GONE) : 1; }
    if (!f.asked && f.t > there - 0.34) { f.asked = true; friend?.critter.play('take'); }
    if (!f.told && f.t >= there) {
      f.told = true;
      this.tell('given');
      if (f.ok) glints(this.fx, _b, 14, '#FFE27A', 0.9);
      else friend?.critter.play('no');
    }
    if (f.set) {
      const o = f.set.obj;
      o.position.lerpVectors(_a, _b, k); o.position.y += Math.sin(k * Math.PI) * 0.42 + (k === 1 ? Math.sin(t * 6) * 0.012 : 0) - f.set.r * f.size * 0.45;
      o.rotation.y = you.yaw + k * Math.PI * 2; // one whole turn on the way
      o.scale.setScalar(Math.max(0.001, size * f.size));
    }
    if (f.t >= end + (f.ok ? 0 : GONE)) { const back = !f.ok; this.drop(); if (back) this.tell('back'); }
  }
}
