/**
 * Serving the built game. Hashed files under /assets/ never change, so browsers keep them for a
 * year; everything else (the page, the service worker, study packs, the task feed) is checked on
 * every visit so an update shows up at once.
 */
import type { StaticFile, StaticFiles } from './types';

/** The page may only talk to its own site: no ads, no trackers, no outside anything. */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

const PAGE_HEADERS: Record<string, string> = {
  'content-security-policy': CONTENT_SECURITY_POLICY,
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'cross-origin-opener-policy': 'same-origin',
  'x-frame-options': 'DENY',
};

const YEAR = 'public, max-age=31536000, immutable';
const DAY = 'public, max-age=86400';
const CHECK = 'no-cache';

export function cacheControlFor(path: string): string {
  if (path.startsWith('/assets/')) return YEAR;
  if (path.startsWith('/icons/')) return DAY;
  return CHECK;
}

/** Does an If-None-Match header name this validator? (A proxy may have turned it into a weak one.) */
export function etagMatches(header: string | null, etag: string): boolean {
  if (!header) return false;
  if (header.trim() === '*') return true;
  const bare = (s: string): string => s.trim().replace(/^W\//, '');
  return header.split(',').some(part => bare(part) === bare(etag));
}

function headersFor(path: string, file: StaticFile): Headers {
  const h = new Headers({
    'content-type': file.type,
    etag: file.etag,
    'cache-control': cacheControlFor(path),
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  });
  if (file.type.startsWith('text/html')) for (const [k, v] of Object.entries(PAGE_HEADERS)) h.set(k, v);
  // the service worker may control the whole site even though it is fetched from the root
  if (path === '/sw.js') h.set('service-worker-allowed', '/');
  return h;
}

const text = (status: number, body: string, extra: Record<string, string> = {}): Response =>
  new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra } });

export function serveStatic(request: Request, files: StaticFiles): Response {
  if (request.method !== 'GET' && request.method !== 'HEAD') return text(405, 'Method not allowed', { allow: 'GET, HEAD' });
  const url = new URL(request.url);
  let path: string;
  try { path = decodeURIComponent(url.pathname); } catch { return text(400, 'Bad request'); }
  if (path.endsWith('/')) path += 'index.html';

  const file = files.get(path);
  if (!file) {
    // an old bookmark or a mistyped address without an extension: back to the game
    const last = path.slice(path.lastIndexOf('/') + 1);
    if (!last.includes('.') && files.has('/index.html')) return new Response(null, { status: 302, headers: { location: '/', 'cache-control': 'no-store' } });
    return text(404, 'Not found');
  }

  const headers = headersFor(path, file);
  if (etagMatches(request.headers.get('if-none-match'), file.etag)) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : (file.body as BodyInit), { status: 200, headers });
}
