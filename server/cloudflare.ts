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
  fetch(request: Request): Promise<Response> { return handleApi(request, this.db); }
}

const text = (status: number, body: string, extra: Record<string, string> = {}): Response =>
  new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra } });

export default {
  async fetch(request: Request, env: CloudflareEnv): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      const cloud = env.FAMILY_CLOUD;
      if (!cloud) return handleApi(request, undefined);
      return cloud.get(cloud.idFromName(CLOUD_OBJECT)).fetch(request);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return text(405, 'Method not allowed', { allow: 'GET, HEAD' });
    // an old bookmark or a mistyped address without an extension: back to the game
    const last = pathname.slice(pathname.lastIndexOf('/') + 1);
    if (!last.includes('.')) return new Response(null, { status: 302, headers: { location: '/', 'cache-control': 'no-store' } });
    return text(404, 'Not found');
  },
};
