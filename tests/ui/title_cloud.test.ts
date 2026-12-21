/**
 * The title screen's family-cloud part, pure: which case shows (src/ui/screens/title/model.ts), the
 * one ping a device without players may make and which picker it opens (src/ui/cloud/launch.ts),
 * and the "plays on another device" check of the Zona de papás (src/ui/cloud/elsewhere.ts).
 * No network, no DOM; codes are made up.
 */
import { describe, expect, it } from 'vitest';
import type { CloudClient, CloudClientStatus, CloudResult } from '../../src/core/cloud';
import type { ProfileCard } from '../../src/core/selectors';
import type { SaveFile } from '../../src/core/types';
import { titleModel } from '../../src/ui/screens/title/model';
import { askOfferOnce, firstScreenOfNewDevice, onLateOffer, pickerScreen } from '../../src/ui/cloud/launch';
import { isLinkedSave, playsElsewhere, reachesLater } from '../../src/ui/cloud/elsewhere';

const card = (id: string, here: boolean): ProfileCard => ({
  id, name: id, here, seenAt: here ? null : 1, level: 1, active: false, stage: 'peque', outfit: {},
  avatar: { species: 'gatito', fur: '#fff', belly: '#fff', accent: '#fff', eyes: 'dot' },
});
const MAX = 4;

describe('titleModel', () => {
  it('not linked, players: the title as before (big cards only)', () => {
    const m = titleModel([card('luna', true), card('sol', true)], { linked: false, offered: true, maxPlayers: MAX });
    expect(m.case).toBe('players');
    expect(m.local.map(p => p.id)).toEqual(['luna', 'sol']);
    expect(m.elsewhere).toEqual([]);
    expect(m.offerJoin).toBe(false);
    expect(m.room).toBe(true);
  });
  it('no players: "Ya tenemos familia" only where the cloud is offered and the device is not linked', () => {
    expect(titleModel([], { linked: false, offered: true, maxPlayers: MAX })).toMatchObject({ case: 'empty', offerJoin: true, room: true });
    expect(titleModel([], { linked: false, offered: false, maxPlayers: MAX }).offerJoin).toBe(false);
    expect(titleModel([], { linked: true, offered: true, maxPlayers: MAX })).toMatchObject({ case: 'empty', offerJoin: false });
  });
  it('linked: local players big, the others small, in roster order', () => {
    const m = titleModel([card('luna', false), card('sol', true), card('mar', false)], { linked: true, offered: true, maxPlayers: MAX });
    expect(m.case).toBe('players');
    expect(m.local.map(p => p.id)).toEqual(['sol']);
    expect(m.elsewhere.map(p => p.id)).toEqual(['luna', 'mar']);
  });
  it('a parents\' device: linked and nobody plays here; "Nuevo jugador" only with room', () => {
    const three = [card('luna', false), card('sol', false), card('mar', false)];
    expect(titleModel(three, { linked: true, offered: false, maxPlayers: MAX })).toMatchObject({ case: 'parents', room: true, offerJoin: false });
    expect(titleModel([...three, card('brisa', false)], { linked: true, offered: false, maxPlayers: MAX }).room).toBe(false);
  });
});

// ── a fake app: the save and the client's status, and a count of pings ──
function host(o: { players?: number; linked?: boolean; available?: boolean | null; answer?: () => Promise<CloudResult<boolean>> }) {
  const order = Array.from({ length: o.players ?? 0 }, (_, i) => `p${i}`);
  const save = { order, profiles: Object.fromEntries(order.map(id => [id, { id }])), ...(o.linked ? { cloud: { code: 'QWERTYPASD', local: [] } } : {}) } as unknown as SaveFile;
  let available: boolean | null = o.available ?? null;
  let pings = 0;
  const status = (): CloudClientStatus => ({ available, linked: !!o.linked } as CloudClientStatus);
  const cloud = {
    status: { get: status, subscribe: () => () => {} },
    available: async () => {
      pings++;
      const r = await (o.answer ? o.answer() : Promise.resolve({ ok: true as const, value: true }));
      if (r.ok) available = r.value;
      return r;
    },
  } as unknown as CloudClient;
  return { app: { game: { store: { get: () => save } }, cloud }, pings: () => pings };
}

describe('the one ping of a device without players (launch.ts)', () => {
  it('asks once per page load, however often the title shows', async () => {
    const h = host({});
    expect(await askOfferOnce(h.app)).toBe(true);
    expect(await askOfferOnce(h.app)).toBe(true);
    expect(h.pings()).toBe(1);
  });
  it('a failure (offline) is silent and is not asked again', async () => {
    const h = host({ answer: async () => ({ ok: false, error: 'offline' }) });
    expect(await askOfferOnce(h.app)).toBe(false);
    expect(await askOfferOnce(h.app)).toBe(false);
    expect(h.pings()).toBe(1);
    expect(pickerScreen(h.app)).toBe('creator');
  });
  it('a device with players, or a linked one, never asks', async () => {
    const a = host({ players: 2 });
    const b = host({ linked: true });
    expect(await askOfferOnce(a.app)).toBe(false);
    expect(await askOfferOnce(b.app)).toBe(false);
    expect(a.pings() + b.pings()).toBe(0);
  });
  it('the first screen of a new device: the title only where the cloud is offered', async () => {
    expect(await firstScreenOfNewDevice(host({}).app, 1000)).toBe('title');
    expect(await firstScreenOfNewDevice(host({ answer: async () => ({ ok: true, value: false }) }).app, 1000)).toBe('creator');
    // the site does not answer in time: the creator, as before the cloud
    expect(await firstScreenOfNewDevice(host({ answer: () => new Promise(() => {}) }).app, 20)).toBe('creator');
  });
  it('an answer after the creator opened brings the title, unless someone is already making a character', async () => {
    const late = async (touch: boolean, offered: boolean): Promise<number> => {
      let answer: (r: { ok: true; value: boolean }) => void = () => {};
      const h = host({ answer: () => new Promise(r => { answer = r; }) });
      const page = new EventTarget() as unknown as Window;
      expect(await firstScreenOfNewDevice(h.app, 5)).toBe('creator');
      let swaps = 0;
      onLateOffer(h.app, () => { swaps++; }, page);
      if (touch) page.dispatchEvent(new Event('pointerdown'));
      answer({ ok: true, value: offered });
      await new Promise(r => setTimeout(r, 5));
      return swaps;
    };
    expect(await late(false, true)).toBe(1);
    expect(await late(true, true)).toBe(0);
    expect(await late(false, false)).toBe(0);
  });
  it('the picker for a device where nobody plays now', () => {
    expect(pickerScreen(host({ players: 1, available: false }).app)).toBe('title');
    expect(pickerScreen(host({ linked: true }).app)).toBe('title');
    expect(pickerScreen(host({ available: true }).app)).toBe('title');
    expect(pickerScreen(host({ available: false }).app)).toBe('creator');
    expect(pickerScreen(host({}).app)).toBe('creator');
  });
});

describe('plays on another device (elsewhere.ts)', () => {
  const save = (cloud: unknown) => ({ order: ['luna', 'sol'], profiles: { luna: {}, sol: {} }, ...(cloud ? { cloud } : {}) } as unknown as SaveFile);
  it('never when not linked', () => {
    expect(playsElsewhere(save(null), 'luna')).toBe(false);
    expect(isLinkedSave(save(null))).toBe(false);
  });
  it('linked: the players not played here', () => {
    const s = save({ code: 'QWERTYPASD', local: ['luna'] });
    expect(playsElsewhere(s, 'luna')).toBe(false);
    expect(playsElsewhere(s, 'sol')).toBe(true);
    expect(playsElsewhere(s, 'nadie')).toBe(false);
    expect(reachesLater('Sol')).toBe('Le llega a Sol cuando su dispositivo se conecte.');
  });
});
