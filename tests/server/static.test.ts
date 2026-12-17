import { describe, expect, it } from 'vitest';
import { createWorker } from '../../server/index';
import { CONTENT_SECURITY_POLICY, cacheControlFor, etagMatches, serveStatic } from '../../server/static';
import type { StaticFile } from '../../server/types';
import { memoryD1 } from '../../server/dev/d1-sqlite';

const files = new Map<string, StaticFile>([
  ['/index.html', { body: '<!DOCTYPE html><title>Shimu</title>', type: 'text/html; charset=utf-8', etag: '"page-1"' }],
  ['/assets/main-abc123.js', { body: 'console.log(1)', type: 'text/javascript; charset=utf-8', etag: '"js-1"' }],
  ['/icons/icon.svg', { body: '<svg/>', type: 'image/svg+xml', etag: '"svg-1"' }],
  ['/sw.js', { body: '// worker', type: 'text/javascript; charset=utf-8', etag: '"sw-1"' }],
  ['/content/index.json', { body: '{"packs":[]}', type: 'application/json; charset=utf-8', etag: '"idx-1"' }],
  ['/bin.woff2', { body: new Uint8Array([1, 2, 3]), type: 'font/woff2', etag: '"font-1"' }],
]);
const get = (path: string, init: RequestInit = {}): Response => serveStatic(new Request('https://shimu.test' + path, init), files);

describe('static files', () => {
  it('serves the page at / with the safety headers', async () => {
    const res = get('/');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<title>Shimu</title>');
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(res.headers.get('content-security-policy')).toBe(CONTENT_SECURITY_POLICY);
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
  });

  it('only lets the page talk to its own site', () => {
    expect(CONTENT_SECURITY_POLICY).toContain("default-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("connect-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("script-src 'self'");
    expect(CONTENT_SECURITY_POLICY).not.toContain('unsafe-eval');
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/https?:/);
  });

  it('keeps hashed files for a year and checks everything else', () => {
    expect(get('/assets/main-abc123.js').headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(get('/icons/icon.svg').headers.get('cache-control')).toBe('public, max-age=86400');
    expect(get('/sw.js').headers.get('cache-control')).toBe('no-cache');
    expect(get('/content/index.json').headers.get('cache-control')).toBe('no-cache');
    expect(cacheControlFor('/manifest.webmanifest')).toBe('no-cache');
    expect(get('/assets/main-abc123.js').headers.get('content-security-policy')).toBeNull();
    expect(get('/sw.js').headers.get('service-worker-allowed')).toBe('/');
  });

  it('answers 304 when the browser already has the file', async () => {
    const res = get('/assets/main-abc123.js', { headers: { 'if-none-match': '"js-1"' } });
    expect(res.status).toBe(304);
    expect(await res.text()).toBe('');
    expect(res.headers.get('etag')).toBe('"js-1"');
    expect(get('/assets/main-abc123.js', { headers: { 'if-none-match': 'W/"js-1"' } }).status).toBe(304);
    expect(get('/assets/main-abc123.js', { headers: { 'if-none-match': '"other", "js-1"' } }).status).toBe(304);
    expect(get('/assets/main-abc123.js', { headers: { 'if-none-match': '"old"' } }).status).toBe(200);
    expect(etagMatches('*', '"x"')).toBe(true);
    expect(etagMatches(null, '"x"')).toBe(false);
  });

  it('answers HEAD without a body and binary files as they are', async () => {
    const head = get('/index.html', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
    expect([...new Uint8Array(await get('/bin.woff2').arrayBuffer())]).toEqual([1, 2, 3]);
  });

  it('sends lost visitors home and refuses the rest', () => {
    const lost = get('/some/old/page');
    expect(lost.status).toBe(302);
    expect(lost.headers.get('location')).toBe('/');
    expect(get('/assets/missing.js').status).toBe(404);
    expect(get('/.env').status).toBe(404);
    expect(get('/%E0%A4%A').status).toBe(400);
    expect(get('/', { method: 'POST' }).status).toBe(405);
    expect(get('/', { method: 'DELETE' }).headers.get('allow')).toBe('GET, HEAD');
  });
});

describe('the worker', () => {
  it('sends /api to the family cloud and everything else to the files', async () => {
    const worker = createWorker(files);
    const env = { DB: memoryD1() };
    expect(await (await worker.fetch(new Request('https://shimu.test/api/v1/ping'), env)).json()).toMatchObject({ ok: true, sync: true });
    expect(await (await worker.fetch(new Request('https://shimu.test/api/v1/ping'), {})).json()).toMatchObject({ ok: true, sync: false });
    expect((await worker.fetch(new Request('https://shimu.test/api'), env)).status).toBe(404);
    expect((await worker.fetch(new Request('https://shimu.test/'), env)).status).toBe(200);
    expect((await worker.fetch(new Request('https://shimu.test/apiary'), env)).status).toBe(302); // not the API: a lost page
    const made = await worker.fetch(new Request('https://shimu.test/api/v1/families', { method: 'POST' }), env);
    expect(made.status).toBe(201);
  });
});
