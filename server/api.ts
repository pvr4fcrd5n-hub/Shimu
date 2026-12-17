/**
 * The family cloud API (JSON over /api/v1/…). A family code is the only key: whoever has it can
 * read and write that family's data, nothing else. No accounts, no cookies, no e-mail.
 *
 *   GET    /api/v1/ping                      is sync offered here?
 *   POST   /api/v1/families                  start a family            → { code }
 *   GET    /api/v1/f/<code>?doc=<rev>&have=<id>.<rev>,…                → everything a device needs
 *   DELETE /api/v1/f/<code>                  forget this family
 *   PUT    /api/v1/f/<code>/doc              { rev, body }             → { rev } | 409 { rev, body }
 *   GET    /api/v1/f/<code>/p/<id>[?prev=1]  one player, in full
 *   PUT    /api/v1/f/<code>/p/<id>           { rev, device, card, data, force? } → { rev } | 409
 *   DELETE /api/v1/f/<code>/p/<id>           a parent removed this player
 *   POST   /api/v1/f/<code>/commands         { commands: [{ id, to, body }] }
 *   POST   /api/v1/f/<code>/ack              { ids: [...] }
 *
 * `body`, `card`, `data` and a command's `body` are text the game packs itself; the server only
 * checks their size.
 */
import type { D1Like } from './types';
import {
  LIMITS, ackCommands, addCommands, createFamily, deleteFamily, deleteProfile, ensureSchema, familyExists, purgeIdle,
  putDoc, putProfile, rateBlocked, rateHit, readFamily, readProfile,
} from './store';

/** Letters and digits that cannot be mistaken for one another when read aloud or typed. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const CODE_LENGTH = 10;

/** "abcde-fghjk" → "ABCDEFGHJK"; null when it cannot be a family code. */
export function normalizeCode(raw: string): string | null {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length !== CODE_LENGTH) return null;
  for (const ch of s) if (!CODE_ALPHABET.includes(ch)) return null;
  return s;
}

export function newCode(): string {
  const n = CODE_ALPHABET.length;
  const fair = 256 - (256 % n); // bytes at or above this would favour the first letters
  let out = '';
  while (out.length < CODE_LENGTH) {
    for (const b of crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2))) {
      if (b < fair && out.length < CODE_LENGTH) out += CODE_ALPHABET[b % n];
    }
  }
  return out;
}

export async function familyId(code: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('shimu-family:' + code));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const ID_RE = /^[A-Za-z0-9_-]{1,48}$/;
const DEVICE_RE = /^[A-Za-z0-9_.:-]{1,64}$/;
const enc = new TextEncoder();
const bytes = (s: string): number => enc.encode(s).length;
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max && bytes(v) <= max;
const isRev = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e12;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' },
  });
const fail = (status: number, error: string, extra: Record<string, unknown> = {}): Response => json(status, { error, ...extra });

/** Reads a JSON body, giving up as soon as it is larger than `cap` bytes. */
async function readJson(request: Request, cap: number): Promise<{ value: unknown } | Response> {
  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return fail(415, 'bad_type');
  const declared = Number(request.headers.get('content-length') ?? NaN);
  if (Number.isFinite(declared) && declared > cap) return fail(413, 'too_large');
  if (!request.body) return fail(400, 'bad_request');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) { void reader.cancel().catch(() => undefined); return fail(413, 'too_large'); }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.byteLength; }
  try { return { value: JSON.parse(new TextDecoder().decode(all)) }; } catch { return fail(400, 'bad_json'); }
}

const clientAddress = (request: Request): string => (request.headers.get('cf-connecting-ip') ?? 'local').slice(0, 64);

export async function handleApi(request: Request, db: D1Like | undefined, now: number = Date.now()): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (path === '/api/v1/ping') {
    if (method !== 'GET') return fail(405, 'method');
    return json(200, { ok: true, sync: !!db, now });
  }
  if (!db) return fail(503, 'unavailable');

  try {
    await ensureSchema(db);
    const who = clientAddress(request);

    if (path === '/api/v1/families') {
      if (method !== 'POST') return fail(405, 'method');
      if (await rateBlocked(db, 'create', who, now)) return fail(429, 'rate_limited');
      await rateHit(db, 'create', who, now);
      await purgeIdle(db, now);
      for (let attempt = 0; attempt < 3; attempt++) {
        const code = newCode();
        if (await createFamily(db, await familyId(code), now)) return json(201, { code });
      }
      return fail(500, 'server');
    }

    const m = /^\/api\/v1\/f\/([^/]+)(?:\/(doc|p|commands|ack)(?:\/([^/]+))?)?$/.exec(path);
    if (!m) return fail(404, 'not_found');
    const [, rawCode, part, rawId] = m;
    const code = normalizeCode(decodeSafe(rawCode ?? ''));
    if (!code) return fail(404, 'not_found');
    if (await rateBlocked(db, 'miss', who, now)) return fail(429, 'rate_limited');
    const fam = await familyId(code);
    if (!(await familyExists(db, fam))) {
      await rateHit(db, 'miss', who, now); // guessing codes gets an address locked out for the hour
      return fail(404, 'not_found');
    }

    // ── the whole family ──
    if (!part) {
      if (rawId) return fail(404, 'not_found');
      if (method === 'DELETE') { await deleteFamily(db, fam); return json(200, { ok: true }); }
      if (method !== 'GET') return fail(405, 'method');
      const state = await readFamily(db, fam);
      if (!state) return fail(404, 'not_found');
      const haveDoc = Number(url.searchParams.get('doc') ?? NaN);
      const have = new Map<string, number>();
      for (const pair of (url.searchParams.get('have') ?? '').split(',')) {
        const dot = pair.lastIndexOf('.');
        if (dot > 0) have.set(pair.slice(0, dot), Number(pair.slice(dot + 1)));
      }
      return json(200, {
        now,
        doc: haveDoc === state.docRev ? { rev: state.docRev } : { rev: state.docRev, body: state.doc },
        profiles: state.profiles.map(p => (have.get(p.id) === p.rev
          ? { id: p.id, rev: p.rev, at: p.at, device: p.device, deleted: p.deleted }
          : { id: p.id, rev: p.rev, at: p.at, device: p.device, deleted: p.deleted, card: p.card })),
        commands: state.commands,
      });
    }

    // ── the family document ──
    if (part === 'doc') {
      if (rawId) return fail(404, 'not_found');
      if (method !== 'PUT') return fail(405, 'method');
      const body = await readJson(request, LIMITS.doc * 2 + 2_000);
      if (body instanceof Response) return body;
      const v = body.value;
      if (!isObj(v) || !isRev(v.rev) || typeof v.body !== 'string') return fail(400, 'bad_request');
      if (!isText(v.body, LIMITS.doc)) return fail(413, 'too_large');
      const r = await putDoc(db, fam, v.rev, v.body, now);
      return r.ok ? json(200, { rev: r.rev }) : fail(409, 'conflict', { rev: r.rev, body: r.doc });
    }

    // ── one player ──
    if (part === 'p') {
      const id = decodeSafe(rawId ?? '');
      if (!ID_RE.test(id)) return fail(404, 'not_found');
      if (method === 'GET') {
        const p = await readProfile(db, fam, id, url.searchParams.get('prev') === '1' ? 'prev' : 'data');
        if (!p) return fail(404, 'not_found');
        if (p.deleted) return fail(410, 'gone');
        return json(200, p);
      }
      if (method === 'DELETE') { await deleteProfile(db, fam, id, now); return json(200, { ok: true }); }
      if (method !== 'PUT') return fail(405, 'method');
      const body = await readJson(request, (LIMITS.data + LIMITS.card) * 2 + 2_000);
      if (body instanceof Response) return body;
      const v = body.value;
      if (!isObj(v) || !isRev(v.rev) || typeof v.device !== 'string' || !DEVICE_RE.test(v.device) || typeof v.card !== 'string' || typeof v.data !== 'string'
        || (v.force !== undefined && typeof v.force !== 'boolean')) return fail(400, 'bad_request');
      if (!isText(v.card, LIMITS.card) || !isText(v.data, LIMITS.data)) return fail(413, 'too_large');
      const r = await putProfile(db, fam, id, { baseRev: v.rev, device: v.device, card: v.card, data: v.data, force: v.force === true }, now);
      if (r.ok) return json(200, { rev: r.rev });
      if (r.reason === 'conflict') return fail(409, 'conflict', { rev: r.rev, at: r.at, device: r.device });
      return r.reason === 'gone' ? fail(410, 'gone') : fail(507, 'full');
    }

    // ── messages between devices ──
    if (rawId) return fail(404, 'not_found');
    if (method !== 'POST') return fail(405, 'method');
    const body = await readJson(request, LIMITS.commandsPerPost * (LIMITS.commandBody * 2 + 300) + 2_000);
    if (body instanceof Response) return body;
    const v = body.value;
    if (!isObj(v)) return fail(400, 'bad_request');

    if (part === 'commands') {
      const list = v.commands;
      if (!Array.isArray(list) || list.length > LIMITS.commandsPerPost) return fail(400, 'bad_request');
      const clean: { id: string; to: string; body: string }[] = [];
      for (const c of list) {
        if (!isObj(c) || typeof c.id !== 'string' || !ID_RE.test(c.id) || typeof c.to !== 'string' || !ID_RE.test(c.to) || typeof c.body !== 'string') return fail(400, 'bad_request');
        if (!isText(c.body, LIMITS.commandBody)) return fail(413, 'too_large');
        clean.push({ id: c.id, to: c.to, body: c.body });
      }
      const r = await addCommands(db, fam, clean, now);
      return r.ok ? json(200, { added: r.added }) : fail(507, 'full');
    }

    const ids = v.ids;
    if (!Array.isArray(ids) || ids.length > LIMITS.acksPerPost || !ids.every(i => typeof i === 'string' && ID_RE.test(i))) return fail(400, 'bad_request');
    return json(200, { removed: await ackCommands(db, fam, ids as string[]) });
  } catch (err) {
    console.error('[api]', err);
    return fail(500, 'server');
  }
}

function decodeSafe(s: string): string {
  try { return decodeURIComponent(s); } catch { return ''; }
}
