/**
 * Hooks for screens that follow the family cloud client (`app.cloud`, docs/FAMILY_CLOUD.md).
 *
 *   const status = useCloudStatus();       // re-renders on every client or save change
 *   useCloudOffer(unlocked);               // asks "is the cloud offered here?" once (one same-origin ping)
 *   const now = useNow(30_000);            // this device's clock, refreshed for "hace 2 min"
 *
 * An unlinked device never makes a request from these hooks except the one ping of useCloudOffer,
 * and only when its `active` argument becomes true (the parent area is open, or the title screen
 * shows on a device without players).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CloudClientStatus } from '../../core/cloud';
import { useApp } from '../app/context';

/** The client's status, kept current (the client's own changes and the save's). */
export function useCloudStatus(): CloudClientStatus {
  const app = useApp();
  const [status, setStatus] = useState<CloudClientStatus>(() => app.cloud.status.get());
  useEffect(() => {
    const read = (): void => setStatus(app.cloud.status.get());
    read();
    const offA = app.cloud.status.subscribe(read);
    // the status is computed from the save too (players, parked progress, waiting messages)
    const offB = app.game.store.subscribe(read);
    return () => { offA(); offB(); };
  }, [app]);
  return status;
}

/**
 * Ask the site once whether it offers the family cloud (`app.cloud.available()`), the first time
 * `active` is true while mounted, and only when nobody knows yet and the device is not linked.
 * Returns true when the cloud is offered here or this device is linked (show the cloud bits).
 */
export function useCloudOffer(active: boolean): boolean {
  const app = useApp();
  const status = useCloudStatus();
  const asked = useRef(false);
  useEffect(() => {
    if (!active || asked.current) return;
    const s = app.cloud.status.get();
    if (s.linked || s.available !== null) return;
    asked.current = true;
    void app.cloud.available();
  }, [app, active]);
  return status.linked || status.available === true;
}

/** This device's clock (the game's clock), refreshed every `everyMs`. */
export function useNow(everyMs = 30_000): number {
  const app = useApp();
  const [now, setNow] = useState(() => app.game.clock.now());
  useEffect(() => {
    setNow(app.game.clock.now());
    const t = setInterval(() => setNow(app.game.clock.now()), everyMs);
    return () => clearInterval(t);
  }, [app, everyMs]);
  return now;
}
