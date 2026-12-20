/**
 * The family-cloud network client's contract (implemented by src/app/cloud.ts): its status, its
 * results and the Spanish texts of its errors. Only types and words live here, so the UI (which may
 * import core but not app) can type `app.cloud` and show friendly messages. No network code.
 */
import type { ErrorCode } from '../ctx';
import type { Ms, ProfileId } from '../types';
import type { CloudJoinResult } from './pull';
import type { CloudStatus } from './select';

/**
 * Why a client flow did not work. Core codes (`invalid`, `already_done`, `locked`, `limit_reached`,
 * `not_allowed`, `not_found`) keep their meaning; the rest are about the network:
 *  - `offline`      no connection, or the server did not answer in time
 *  - `bad_code`     the typed text cannot be a family code
 *  - `rate_limited` too many tries from this address (429); wait a while
 *  - `unavailable`  this site has no family cloud (503, or no API here)
 *  - `server`       the server failed or answered something unreadable
 *  - `full`         the family has no room left on the server (507)
 *  - `too_large`    what we tried to send is over the server's size limit (413)
 *  - `moved`        "Traer aquí": another device took that player at the same moment
 */
export type CloudError = ErrorCode | 'offline' | 'bad_code' | 'rate_limited' | 'unavailable' | 'server' | 'full' | 'too_large' | 'moved';

export type CloudResult<T = void> = { ok: true; value: T } | { ok: false; error: CloudError };

/**
 * - `off`      not linked (or the client is stopped): no request is ever made
 * - `idle`     linked, no round yet
 * - `syncing`  a round is running
 * - `ok`       the last round worked
 * - `offline`  the last try could not reach the server (it retries by itself)
 * - `error`    the server refused or failed (it retries by itself), or the family code is gone
 */
export type CloudClientState = 'off' | 'idle' | 'syncing' | 'ok' | 'offline' | 'error';

export interface CloudClientStatus {
  /** Whether this site offers the family cloud (`GET ping`); null until `available()` was asked. */
  available: boolean | null;
  linked: boolean;
  state: CloudClientState;
  /** `cloud.problem`: 'update' (reopen Shimu so it updates), 'gone' (code unknown: syncing stopped). */
  problem: null | 'update' | 'gone';
  /** When the last pull ran (this device's clock), from the save. */
  lastSyncAt: Ms | null;
  /** When the client last tried a round (this device's clock), or null. */
  lastTryAt: Ms | null;
  /** The last failure (quiet: for the small cloud icon in the parent area, never for children). */
  lastError: CloudError | null;
  /** `selectors.cloudStatus(save)`: code, waiting messages, players… Never log `info.code`. */
  info: CloudStatus;
}

/** What one `syncNow()` did. */
export interface CloudSyncReport {
  /** Rounds run (0: not linked, offline, or the family code is gone). */
  rounds: number;
  /** Something arrived or left in those rounds. */
  changed: boolean;
}

export type CloudFlow = 'create' | 'join' | 'bringHere' | 'useParked' | 'unlink' | 'deleteFamily' | 'sync' | 'available';

/** The network client the app creates once (`createCloudClient` in src/app/cloud.ts). */
export interface CloudClient {
  status: {
    get(): CloudClientStatus;
    /** Called on every change; returns the unsubscribe function. */
    subscribe(fn: (s: CloudClientStatus) => void): () => void;
  };
  /** Begin: a round now when linked, then on its own (events, timer, back-off). Unlinked: nothing. */
  start(): void;
  /** Stop every timer and listener (a running request finishes; nothing new starts). */
  stop(): void;
  /** A round now (rounds chained up to CONFIG.cloud.roundsMax). Never throws. */
  syncNow(): Promise<CloudResult<CloudSyncReport>>;
  /** A round in CONFIG.cloud.eventDelayMs (e.g. a child opened Visitar). */
  soon(): void;
  /** The device came back online / to the foreground: retry at once (skips the back-off). */
  wake(why: 'online' | 'visible'): void;
  /**
   * The page is being hidden or closed: save, and when there is something to send, send every
   * pending write at once (no listing first: a closing page cannot wait for an answer).
   */
  hidden(): Promise<void>;
  /** Is the family cloud offered on this site? Asked only when the parent opens the cloud page. */
  available(): Promise<CloudResult<boolean>>;
  /** "Crear código de familia". Errors: offline, rate_limited, unavailable, server, already_done. */
  create(): Promise<CloudResult<{ code: string; codeText: string; synced: boolean }>>;
  /** "Unirme con un código". Errors: bad_code, not_found, rate_limited, offline, unavailable, server, + cloudJoin's. */
  join(code: string): Promise<CloudResult<CloudJoinResult & { synced: boolean }>>;
  /** "Traer aquí" (behind the PIN). Errors: not_found (not in the family), not_allowed (already here), offline… */
  bringHere(id: ProfileId): Promise<CloudResult>;
  /** "Usar este avance": bring the player back here with the parked data. */
  useParked(id: ProfileId): Promise<CloudResult>;
  /** "Desconectar este dispositivo". `not_allowed` while parked progress exists (unless discardParked). */
  unlink(opts?: { discardParked?: boolean }): Promise<CloudResult>;
  /** "Borrar la familia de la nube" (after a double confirmation), then unlink. Same parked rule. */
  deleteFamily(opts?: { discardParked?: boolean }): Promise<CloudResult>;
}

/** Spanish (Mexico) for every client error; `flow` picks the specific wording. */
const BASE_TEXT: Record<CloudError, string> = {
  offline: 'No hay conexión. Intenta de nuevo en un ratito.',
  bad_code: 'Ese código no se ve bien. Revísalo, por favor.',
  rate_limited: 'Fueron muchos intentos. Espera un rato y vuelve a intentar.',
  unavailable: 'La nube de familia no está disponible aquí.',
  server: 'La nube tuvo un problema. Intenta de nuevo más tarde.',
  full: 'La familia ya no tiene espacio en la nube.',
  too_large: 'Es demasiado para guardarlo en la nube.',
  moved: 'Ese jugador acaba de pasar a otro dispositivo. Revisa y vuelve a intentar.',
  not_found: 'No lo encontramos en la familia.',
  not_allowed: 'Eso no se puede hacer ahora.',
  already_done: 'Este dispositivo ya está en una familia.',
  locked: 'Primero hay que actualizar Shimu: ciérralo y vuelve a abrirlo.',
  limit_reached: 'En esa familia ya no caben más jugadores.',
  invalid: 'Algo salió mal. Intenta de nuevo en un ratito.',
  not_enough_pearls: 'Algo salió mal. Intenta de nuevo en un ratito.',
  not_owned: 'Algo salió mal. Intenta de nuevo en un ratito.',
  no_passes: 'Algo salió mal. Intenta de nuevo en un ratito.',
  wrong_pin: 'Ese PIN no es. Intenta otra vez.',
  out_of_season: 'Algo salió mal. Intenta de nuevo en un ratito.',
  empty: 'Algo salió mal. Intenta de nuevo en un ratito.',
  // Mi mascota's refusals never come from the cloud
  no_pet: 'Algo salió mal. Intenta de nuevo en un ratito.',
  has_pet: 'Algo salió mal. Intenta de nuevo en un ratito.',
  egg: 'Algo salió mal. Intenta de nuevo en un ratito.',
  not_ready: 'Algo salió mal. Intenta de nuevo en un ratito.',
  not_hungry: 'Algo salió mal. Intenta de nuevo en un ratito.',
  clean: 'Algo salió mal. Intenta de nuevo en un ratito.',
  played: 'Algo salió mal. Intenta de nuevo en un ratito.',
  not_food: 'Algo salió mal. Intenta de nuevo en un ratito.',
  bad_slot: 'Algo salió mal. Intenta de nuevo en un ratito.',
  taken: 'Algo salió mal. Intenta de nuevo en un ratito.',
};

const FLOW_TEXT: Partial<Record<CloudFlow, Partial<Record<CloudError, string>>>> = {
  create: {
    // the server's cap of new families for the day (per address, or everybody's) was reached
    rate_limited: 'Hoy ya no se pueden crear familias nuevas. Intenta mañana.',
    full: 'Ya no hay lugar para familias nuevas en la nube.',
  },
  sync: {
    not_found: 'Esta familia ya no está en la nube.',
  },
  join: {
    not_found: 'No encontramos esa familia. Revisa el código, por favor.',
    invalid: 'No pudimos leer esa familia. Intenta de nuevo en un ratito.',
  },
  bringHere: {
    not_found: 'Ese jugador ya no está en la familia.',
    not_allowed: 'Ese jugador ya juega aquí.',
  },
  useParked: {
    not_found: 'Ese avance ya no está guardado.',
  },
  unlink: {
    not_allowed: 'Primero decide qué hacer con el avance guardado de este dispositivo.',
    not_found: 'Este dispositivo no está en una familia.',
  },
  deleteFamily: {
    not_allowed: 'Primero decide qué hacer con el avance guardado de este dispositivo.',
    not_found: 'Este dispositivo no está en una familia.',
  },
};

export function cloudErrorText(error: CloudError, flow?: CloudFlow): string {
  return (flow ? FLOW_TEXT[flow]?.[error] : undefined) ?? BASE_TEXT[error] ?? BASE_TEXT.invalid;
}
