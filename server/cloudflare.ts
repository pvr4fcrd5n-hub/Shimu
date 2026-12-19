/**
 * The site on Cloudflare: what `wrangler deploy` uploads (see wrangler.jsonc and docs/DEPLOY.md).
 *
 * The built game (dist/) is served by the platform itself as static files, with the headers of
 * public/_headers. This code only runs for addresses that are not a built file:
 *   /api/…        the family cloud, kept by ONE Durable Object with its own SQLite database;
 *   anything else an old bookmark or a mistyped address: back to the game, or "not found".
 */
import { handleApi } from './api';
import { sqlAsD1, type ObjectStorage } from './do-sql';
import type { D1Like } from './types';

interface ObjectState { storage: ObjectStorage }
interface ObjectStub { fetch(request: Request): Promise<Response> }
interface ObjectNamespace { idFromName(name: string): unknown; get(id: unknown): ObjectStub }
export interface CloudflareEnv {
  /** Missing = the site works, sync is simply not offered. */
  FAMILY_CLOUD?: ObjectNamespace;
}

/**
 * Every family lives in this one object (a few families, a few devices: far below what one holds).
 * Not exported: the platform accepts only handlers and classes as exports of this file.
 */
const CLOUD_OBJECT = 'families';

export class FamilyCloud {
  private readonly db: D1Like;
  constructor(state: ObjectState) { this.db = sqlAsD1(state.storage); }
  async fetch(request: Request): Promise<Response> {
    // handleApi answers its own failures; this only catches what escapes it, so even then the
    // device gets the cloud's JSON and never an error page of the platform
    try { return await handleApi(request, this.db); } catch (err) { logFailure('the family cloud failed', err); return unavailable(); }
  }
}

/** Every answer of the Worker itself: never kept, never guessed at, never listed by a search engine. */
const OWN = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex, nofollow' };
const text = (status: number, body: string, extra: Record<string, string> = {}): Response =>
  new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...OWN, ...extra } });
const home = (): Response => new Response(null, { status: 302, headers: { location: '/', ...OWN } });
/** What a device gets when the family cloud cannot answer now: it simply tries again later. */
const unavailable = (): Response =>
  new Response(JSON.stringify({ error: 'unavailable' }), { status: 503, headers: { 'content-type': 'application/json; charset=utf-8', ...OWN } });
/** Only the kind of error: its message could quote a request, and a request carries a family code. */
const logFailure = (what: string, err: unknown): void => { console.error(`[cloud] ${what}:`, (err as { name?: string } | null)?.name ?? 'error'); };
/** Asking again is safe only for a request that changes nothing; never while the object is overloaded. */
const mayRetry = (request: Request, err: unknown): boolean => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  const e = err as { retryable?: boolean; overloaded?: boolean } | null;
  return !e?.overloaded && e?.retryable !== false;
};

export default {
  async fetch(request: Request, env: CloudflareEnv): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      const cloud = env.FAMILY_CLOUD;
      if (!cloud) return handleApi(request, undefined);
      // the object restarts at every release, and can be busy: a read is asked once more at once,
      // anything else is left to the device, which tries again later (a write sent twice could
      // land twice)
      const spare = request.method === 'GET' || request.method === 'HEAD' ? request.clone() : null;
      try {
        return await cloud.get(cloud.idFromName(CLOUD_OBJECT)).fetch(request);
      } catch (err) {
        logFailure('the family cloud did not answer', err);
        if (!spare || !mayRetry(request, err)) return unavailable();
      }
      try {
        return await cloud.get(cloud.idFromName(CLOUD_OBJECT)).fetch(spare);
      } catch (err) {
        logFailure('the family cloud did not answer again', err);
        return unavailable();
      }
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return text(405, 'Method not allowed', { allow: 'GET, HEAD' });
    // the game's own page is a built file: if even that is missing, say so instead of sending the browser in circles
    if (pathname === '/' || pathname === '/index.html') return text(503, 'The game is not here right now');
    // an old bookmark, a page of the site that was here before, or a mistyped address: back to the game
    const last = pathname.slice(pathname.lastIndexOf('/') + 1);
    if (!last.includes('.') || /\.html?$/i.test(last)) return home();
    if (request.headers.get('sec-fetch-mode') === 'navigate' && request.headers.get('sec-fetch-dest') === 'document') return home();
    return text(404, 'Not found');
  },
};
