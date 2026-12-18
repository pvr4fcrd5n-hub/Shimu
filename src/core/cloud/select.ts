/**
 * Pure family-cloud selectors: what the network client (src/app/cloud.ts) must send, fetch and
 * confirm, and what the parent area shows. They never change the save. Not linked → null / empty.
 */
import { CONFIG } from '../config';
import type { Ms, Profile, ProfileId, SaveFile } from '../types';
import { commandText, parseCommandBody } from './commands';
import { familyDoc } from './merge';
import { parseSnapshot } from './pull';
import { getProfile } from '../common';
import { cloudDevice, formatCode, isCopy } from './state';
import { packCard, packDocText, packPlayer, profileSum, unpackPlayer, type PlayerCard, unpackCard } from './text';

/** What `GET /f/<code>?doc=<docRev>&have=<id>.<rev>,…` needs (`query` is that query string, ready). */
export interface CloudRequest {
  code: string; docRev: number; have: Record<ProfileId, number>; query: string;
  /** This device's id for the family: the `device` of every `PUT …/p/<id>`. */
  device: string;
}

export function cloudRequest(save: SaveFile): CloudRequest | null {
  const cloud = save.cloud;
  if (!cloud) return null;
  const have: Record<ProfileId, number> = {};
  for (const [id, s] of Object.entries(cloud.seen)) if (save.profiles[id]) have[id] = s.rev;
  const pairs = Object.entries(have).map(([id, rev]) => `${id}.${rev}`).join(',');
  return { code: cloud.code, docRev: cloud.docRev, have, query: `doc=${cloud.docRev}${pairs ? `&have=${pairs}` : ''}`, device: cloudDevice(save) };
}

/**
 * Listed players whose full data the client must fetch (`GET …/p/<id>`) before `cloudPull` (§4
 * step 2): copies (or players new here) whose revision changed, and local players whose row another
 * device wrote (a move). Deleted rows and players deleted here are never fetched.
 */
export function cloudNeeds(save: SaveFile, listing: unknown): ProfileId[] {
  const cloud = save.cloud;
  const snap = cloud ? parseSnapshot(listing) : null;
  if (!cloud || !snap) return [];
  const out: ProfileId[] = [];
  for (const r of snap.profiles) {
    if (r.deleted || cloud.removed.includes(r.id)) continue;
    const seen = cloud.seen[r.id];
    if (cloud.local.includes(r.id) && save.profiles[r.id]) {
      if (r.device !== cloudDevice(save) && !(seen && seen.rev === r.rev && seen.device === r.device)) out.push(r.id);
    } else if (!save.profiles[r.id] || !seen || seen.rev !== r.rev || seen.device !== r.device) {
      out.push(r.id);
    }
  }
  return out;
}

/** A local player to upload (`PUT …/p/<id>` with `{ rev, device: cloudRequest(save).device, card, data }`); `sum` goes to `cloudPushed`. */
export interface CloudUpload { id: ProfileId; rev: number; card: string; data: string; sum: string }

/** Local players whose fingerprint differs from the last upload, or never uploaded (§4 step 4), in roster order. */
export function cloudUploads(save: SaveFile): CloudUpload[] {
  const cloud = save.cloud;
  if (!cloud) return [];
  const out: CloudUpload[] = [];
  for (const id of save.order) {
    const p = save.profiles[id];
    if (!p || !cloud.local.includes(id)) continue;
    const seen = cloud.seen[id];
    const sum = profileSum(p);
    if (seen && seen.sum === sum) continue;
    out.push({ id, rev: seen?.rev ?? 0, card: packCard(p), data: packPlayer(p), sum });
  }
  return out;
}

/** `PUT …/doc` to send (§4 step 5), or null when the family part is the merged base already (or the family uses a newer version). */
export function cloudDocPush(save: SaveFile): { rev: number; body: string } | null {
  const cloud = save.cloud;
  if (!cloud || cloud.problem === 'update') return null;
  const body = packDocText(familyDoc(save));
  return body === cloud.docBase ? null : { rev: cloud.docRev, body };
}

/** UTF-8 bytes of a text (the server counts bytes). */
function utf8Bytes(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; }
    else n += 3;
  }
  return n;
}

/** A message ready for `POST …/commands` (`{ commands: [...] }`, at most CONFIG.cloud.commandsPerPost each). */
export interface CloudOutgoing { id: string; to: ProfileId; body: string }

/** Outbox entries not sent yet (§4 step 6), oldest first. Entries that are not valid messages are never sent. */
export function cloudOutbox(save: SaveFile): CloudOutgoing[] {
  const cloud = save.cloud;
  if (!cloud) return [];
  const out: CloudOutgoing[] = [];
  for (const c of cloud.outbox) {
    if (c.sent || !parseCommandBody(c.body)) continue;
    const body = commandText(c.body);
    if (utf8Bytes(body) > CONFIG.cloud.commandBodyMax) continue;
    out.push({ id: c.id, to: c.to, body });
  }
  return out;
}

/**
 * Ids to confirm (`POST …/ack`, §4 step 7): listed commands addressed to a local player that are in
 * that player's `received` AND whose player is uploaded (fingerprint = the last upload's). Never
 * confirm before the upload that contains the effect. With the listing's `profiles`, also messages
 * for a deleted player (a tombstone: nobody can ever apply them; one posted in the instant after
 * the deletion would otherwise wait on the server for 60 days).
 */
export function cloudAcks(save: SaveFile, listed: unknown, profiles?: unknown): string[] {
  const cloud = save.cloud;
  if (!cloud || !Array.isArray(listed)) return [];
  const deleted = new Set<string>();
  if (Array.isArray(profiles)) {
    for (const r of profiles) {
      if (r && typeof r === 'object' && (r as { deleted?: unknown }).deleted === true && typeof (r as { id?: unknown }).id === 'string') {
        deleted.add((r as { id: string }).id);
      }
    }
  }
  const uploaded = new Map<ProfileId, boolean>();
  const isUploaded = (p: Profile): boolean => {
    let v = uploaded.get(p.id);
    if (v === undefined) {
      const s = cloud.seen[p.id];
      v = !!s && s.device === cloudDevice(save) && s.sum === profileSum(p);
      uploaded.set(p.id, v);
    }
    return v;
  };
  const out: string[] = [];
  for (const c of listed) {
    if (!c || typeof c !== 'object') continue;
    const { id, to } = c as { id?: unknown; to?: unknown };
    if (typeof id !== 'string' || typeof to !== 'string') continue;
    if (deleted.has(to) && !getProfile(save, to)) { if (!out.includes(id)) out.push(id); continue; }
    if (!cloud.local.includes(to)) continue;
    const p = save.profiles[to];
    if (!p || !p.received.includes(id) || !isUploaded(p)) continue;
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** Parked progress of a player (§5.4), with its card to show, or null. */
export interface CloudParkedInfo { id: ProfileId; at: Ms; data: string; card: PlayerCard | null }

export function cloudParked(save: SaveFile, id: ProfileId): CloudParkedInfo | null {
  const cloud = save.cloud;
  const p = cloud && Object.prototype.hasOwnProperty.call(cloud.parked, id) ? cloud.parked[id] : null;
  if (!p) return null;
  const u = unpackPlayer(p.data, id);
  const card = u.ok ? unpackCard(packCard(u.value)) : null;
  return { id, at: p.at, data: p.data, card: card && card.ok ? card.value : null };
}

/** A player as the parent area's "Familia y dispositivos" shows them. */
export interface CloudPlayerInfo {
  id: ProfileId;
  name: string;
  /** Played on this device ("Juega aquí"). */
  here: boolean;
  /** For a copy: when its device last uploaded it, on this device's clock ("hace 2 h"); null when unknown or local. */
  seenAt: Ms | null;
  /** When progress of this player was set aside here by a move (§5.4), or null. */
  parkedAt: Ms | null;
}

export interface CloudStatus {
  linked: boolean;
  /** Normalized code (10 characters) and as shown ("ABCDE-FGHJK"); '' when not linked. Never log it. */
  code: string;
  codeText: string;
  problem: null | 'update' | 'gone';
  lastSyncAt: Ms | null;
  /** Messages for other devices not confirmed yet. */
  waiting: number;
  /** Players deleted here that the server has not heard about yet. */
  removing: number;
  players: CloudPlayerInfo[];
}

/** The parent area's cloud status without drawing data (see `selectors.cloudInfo` for the cards). */
export function cloudStatus(save: SaveFile): CloudStatus {
  const cloud = save.cloud;
  if (!cloud) {
    return {
      linked: false, code: '', codeText: '', problem: null, lastSyncAt: null, waiting: 0, removing: 0,
      players: save.order.filter(id => save.profiles[id]).map(id => ({ id, name: save.profiles[id].name, here: true, seenAt: null, parkedAt: null })),
    };
  }
  return {
    linked: true,
    code: cloud.code,
    codeText: formatCode(cloud.code),
    problem: cloud.problem,
    lastSyncAt: cloud.lastSyncAt,
    waiting: cloud.outbox.length,
    removing: cloud.removed.length,
    players: save.order.filter(id => save.profiles[id]).map(id => ({
      id,
      name: save.profiles[id].name,
      here: !isCopy(save, id),
      seenAt: isCopy(save, id) ? cloud.seen[id]?.at ?? null : null,
      parkedAt: Object.prototype.hasOwnProperty.call(cloud.parked, id) ? cloud.parked[id].at : null,
    })),
  };
}
