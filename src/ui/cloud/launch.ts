/**
 * Which screen a device with nobody playing shows, and the one "is the family cloud offered here?"
 * question a device without players may ask (docs/FAMILY_CLOUD.md §7: "Ya tenemos familia").
 *
 *   await askOfferOnce(app)        // at most ONE same-origin ping per page load; a failure is silent
 *   pickerScreen(app)              // 'title' or 'creator'
 *
 * A device without players opens the creator, exactly as before the cloud existed, unless the site
 * offers the family cloud (then the title shows "Ya tenemos familia" under "Crear mi personaje") or
 * the device is linked already (the title shows the family's players).
 */
import type { CloudClient } from '../../core/cloud';
import type { SaveFile } from '../../core/types';

/** How long the first screen of a new device waits for the ping before opening the creator. */
export const FIRST_PING_WAIT_MS = 2500;

interface Host { game: { store: { get(): SaveFile } }; cloud: CloudClient }

const asked = new WeakMap<object, Promise<boolean>>();

/**
 * Ask the site once per page load whether it offers the family cloud, only for a device that is
 * not linked and has no players. Resolves true when offered; false otherwise (also offline, or when
 * the device has players: then nothing is asked).
 */
export function askOfferOnce(app: Host): Promise<boolean> {
  const save = app.game.store.get();
  const st = app.cloud.status.get();
  if (st.linked || st.available !== null) return Promise.resolve(st.available === true);
  const before = asked.get(app.cloud);
  if (before) return before;
  if (save.cloud || save.order.some(id => save.profiles[id])) return Promise.resolve(false);
  const p = app.cloud.available().then(r => r.ok && r.value, () => false);
  asked.set(app.cloud, p);
  return p;
}

/** The first screen of a new device: the ping, at most `waitMs`; then the title or the creator. */
export async function firstScreenOfNewDevice(app: Host, waitMs = FIRST_PING_WAIT_MS): Promise<'title' | 'creator'> {
  await Promise.race([askOfferOnce(app), new Promise(r => setTimeout(r, waitMs))]);
  return pickerScreen(app);
}

/**
 * The ping answered after the creator had to open (a slow first load on a parent's phone): `swap` is
 * called once if the site offers the cloud, nobody has touched the screen yet and there is still
 * nobody here. So "Ya tenemos familia" is found on the first visit too, not only after a reload.
 */
export function onLateOffer(app: Host, swap: () => void, page: Pick<Window, 'addEventListener' | 'removeEventListener'> = window): void {
  let touched = false;
  const touch = (): void => { touched = true; };
  const kinds = ['pointerdown', 'keydown'] as const;
  for (const k of kinds) page.addEventListener(k, touch, true);
  void askOfferOnce(app).then(offered => {
    for (const k of kinds) page.removeEventListener(k, touch, true);
    if (offered && !touched && pickerScreen(app) === 'title') swap();
  });
}

/** The picker for a device where nobody plays now: the title when there is anyone to show or the cloud to offer. */
export function pickerScreen(app: Host): 'title' | 'creator' {
  const save = app.game.store.get();
  if (save.order.some(id => save.profiles[id]) || save.cloud) return 'title';
  return app.cloud.status.get().available === true ? 'title' : 'creator';
}
