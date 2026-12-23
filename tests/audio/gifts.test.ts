/** The sounds of the presents: the same names as the world's contract, and recipes that always end, stay in time and never go shrill. How they sound was measured in the audio lab. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { audio } from '../../src/audio';
import { isSfxName } from '../../src/audio/sfx';
import { GIFT_NOISES, GIFT_RECIPES, GIFT_SFX, type GiftNoise, type GiftSfx } from '../../src/audio/sfxGifts';
import { VISITOR_NOISES, VISITOR_RECIPES, VISITOR_SFX, type VisitorNoise } from '../../src/audio/sfxVisitors';
import type { GiftSound, WorldEvents } from '../../src/engine/api';

const OWN = ['card', 'pick', 'coin'] as const;
// (the type checker says it too: neither list may have a word the other does not)
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const same: Same<GiftNoise, GiftSound | (typeof OWN)[number]> = true;
const sameSky: Same<VisitorNoise, WorldEvents['visitor']['what']> = true;

/** A stand-in for the sound card: it only writes down what is started, until when, and how high it goes. */
interface Source { from: number; to: number; tone: boolean }
function deck() {
  const sources: Source[] = [], highest = { hz: 0 };
  const node = (more: object = {}): object => ({ connect: () => undefined, disconnect: () => undefined, ...more });
  const param = (seen: (v: number) => void = () => undefined): object => {
    const note = (v: number): void => { if (!Number.isFinite(v)) throw new Error('not a number'); seen(v); };
    return {
      set value(v: number) { note(v); }, setValueAtTime: note, linearRampToValueAtTime: note,
      exponentialRampToValueAtTime: (v: number) => { if (!(v > 0)) throw new Error('an exponential ramp to nothing'); note(v); },
    };
  };
  const source = (tone: boolean, more: object = {}): object => {
    const s: Source = { from: NaN, to: Infinity, tone }; let listed = false;
    return node({ start: (t: number) => { s.from = t; if (!listed) sources.push(s); listed = true; }, stop: (t: number) => { s.to = t; }, onended: null, ...more });
  };
  const ctx = {
    sampleRate: 8000, currentTime: 0, destination: node(),
    createGain: () => node({ gain: param() }), createStereoPanner: () => node({ pan: param() }),
    createBiquadFilter: () => node({ frequency: param(), Q: param(), type: '' }),
    createOscillator: () => source(true, { frequency: param(v => { highest.hz = Math.max(highest.hz, v); }), detune: param(), type: '' }),
    createBufferSource: () => source(true, { buffer: null, loop: false, playbackRate: param() }),
    createConstantSource: () => source(false, { offset: param() }),
    createBuffer: (_c: number, len: number, rate: number) => { const d = new Float32Array(len); return { duration: len / rate, getChannelData: () => d }; },
  };
  return { ctx: ctx as unknown as BaseAudioContext, sources, highest };
}
/** How long each may take, its ring included (s): the show it goes with does not wait for it. */
const LONGEST: Partial<Record<GiftSfx, number>> = { giftWings: 1, giftTada: 2.4, giftPearls: 1.2, giftPaper: 1.1, giftRip: 1.1, giftLift: 1.5, giftBow: 1.4 };

describe('the sounds of the presents', () => {
  it('has every sound the world can ask for, and the three of the screens', () => {
    const line = /export type GiftSound = ([^;]+);/.exec(readFileSync('src/engine/api.ts', 'utf8'))![1]!;
    const words = [...line.matchAll(/'(\w+)'/g)].map(m => m[1]!);
    expect(words.length).toBeGreaterThan(10);
    expect(same).toBe(true);
    expect(Object.keys(GIFT_NOISES).sort()).toEqual([...words, ...OWN].sort());
    expect(Object.values(GIFT_NOISES).sort()).toEqual([...GIFT_SFX].sort());
    for (const s of GIFT_SFX) expect(isSfxName(s), s).toBe(true);
  });

  it('is silent, and never throws, where there is no sound', () => {
    for (const w of Object.keys(GIFT_NOISES) as GiftNoise[]) expect(() => audio.gift(w)).not.toThrow();
    expect(() => audio.gift('something newer' as GiftNoise)).not.toThrow();
  });

  it('every one stops by itself, in time, and stays round', () => {
    for (const s of GIFT_SFX) for (let again = 0; again < 8; again++) {
      const { ctx, sources, highest } = deck(), end = GIFT_RECIPES[s]({ ctx, out: ctx.createGain(), t: 1, p: 1 }), heard = sources.filter(x => x.tone);
      expect(heard.length, s).toBeGreaterThan(0);
      const last = Math.max(...heard.map(x => x.to));
      expect(Math.min(...heard.map(x => x.from)), s).toBeGreaterThanOrEqual(1);
      expect(last, s).toBeLessThanOrEqual(1 + (LONGEST[s] ?? 0.95));
      // what it says is its end is its end: the voices are counted by it
      expect(end, s).toBeGreaterThan(last - 0.3); expect(end, s).toBeLessThan(last + 0.3);
      expect(highest.hz, s).toBeLessThanOrEqual(7000);
    }
  });

  it('the paper folds four times, inside its three quarters of a second', () => {
    const { ctx, sources } = deck(); GIFT_RECIPES.giftPaper({ ctx, out: ctx.createGain(), t: 0, p: 1 });
    expect(new Set(sources.filter(x => x.tone).map(x => Math.floor((x.from + 0.001) / 0.18))).size).toBe(4);
    expect(Math.max(...sources.filter(x => x.tone).map(x => x.to))).toBeLessThan(0.8);
  });
});

describe('the bells of whoever crosses the sky', () => {
  it('has a sound for each thing the world says, and is silent where there is none', () => {
    expect(sameSky).toBe(true);
    for (const w of Object.keys(VISITOR_NOISES) as VisitorNoise[]) { expect(isSfxName(VISITOR_NOISES[w]), w).toBe(true); expect(() => audio.visitor(w)).not.toThrow(); }
  });
  it('comes, goes away and stays round', () => {
    for (const s of VISITOR_SFX) {
      const { ctx, sources, highest } = deck(), end = VISITOR_RECIPES[s]({ ctx, out: ctx.createGain(), t: 1, p: 1 }), last = Math.max(...sources.filter(x => x.tone).map(x => x.to));
      expect(last, s).toBeLessThanOrEqual(1 + (s === 'skyHello' ? 1.9 : 10.5));
      expect(end, s).toBeGreaterThan(last - 0.6); expect(end, s).toBeLessThan(last + 0.6);
      expect(highest.hz, s).toBeLessThanOrEqual(7000);
    }
  });
});
