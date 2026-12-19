/**
 * The family document's three-way merge (docs/FAMILY_CLOUD.md §5.1). `base` = the text last merged
 * (`cloud.docBase`), `mine` = the family part of this save now, `theirs` = the server's text.
 *  - tasks, coupons: per id. Added on one side → kept. Deleted on one side → deleted (delete wins).
 *    Changed on one side → that side. Changed on both → theirs. A remote-feed task the other side
 *    imported and then deleted is not brought back by a device that imported it late.
 *  - options (field by field), pin, setupDone: changed only here → mine; otherwise theirs.
 *    Except that an empty PIN never replaces a set one, whatever changed where: no device (one that
 *    never had a PIN, an old version, a tampered upload) can take the PIN away from the whole family.
 *  - team.claimed[player], feed: union.
 *  - order: theirs, then ids only we have, minus deleted players.
 */
import type { CouponDef, FamilyOptions, ProfileId, SaveFile, TaskDef } from '../types';
import { docOfFamily, stableStringify, type FamilyDoc } from './text';

const same = (a: unknown, b: unknown): boolean => stableStringify(a) === stableStringify(b);
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** Prefix of tasks imported from the remote feed (family.applyRemoteFeed): `remote_<feed id>`. */
const REMOTE_TASK = 'remote_';

function mergeRecords<T>(
  base: Record<string, T> | null, mine: Record<string, T>, theirs: Record<string, T>, dropMineOnly: (id: string) => boolean,
): Record<string, T> {
  const out: Record<string, T> = {};
  const ids = new Set([...Object.keys(mine), ...Object.keys(theirs), ...(base ? Object.keys(base) : [])]);
  for (const id of ids) {
    const b = base && has(base, id) ? base[id] : undefined;
    const m = has(mine, id) ? mine[id] : undefined;
    const t = has(theirs, id) ? theirs[id] : undefined;
    if (b === undefined) {
      // added: on one side or on both (both: theirs)
      if (t !== undefined) out[id] = t;
      else if (m !== undefined && !dropMineOnly(id)) out[id] = m;
      continue;
    }
    if (m === undefined || t === undefined) continue; // deleted on one side: delete wins
    out[id] = !same(m, b) && same(t, b) ? m : t;
  }
  return out;
}

/** "Changed only here → mine; otherwise theirs." With no base, nothing counts as changed only here. */
function pick<T>(base: T | undefined, mine: T, theirs: T, hasBase: boolean): T {
  if (!hasBase) return theirs;
  return !same(mine, base) && same(theirs, base) ? mine : theirs;
}

/** The PIN: as `pick`, but an empty PIN never wins over a set one (then the set one; theirs if both are set). */
export function mergePin(base: string | null | undefined, mine: string | null, theirs: string | null, hasBase: boolean): string | null {
  const v = pick(base, mine, theirs, hasBase);
  if (v) return v;
  return theirs || mine || v;
}

export function mergeOrder(theirs: ProfileId[], mine: ProfileId[], gone: ReadonlySet<ProfileId>): ProfileId[] {
  const out: ProfileId[] = [];
  for (const id of [...theirs, ...mine]) if (!gone.has(id) && !out.includes(id)) out.push(id);
  return out;
}

/** Three-way merge of family documents. `gone` = players deleted (never listed in `order`). Pure. */
export function mergeDocs(base: FamilyDoc | null, mine: FamilyDoc, theirs: FamilyDoc, gone: ReadonlySet<ProfileId> = new Set()): FamilyDoc {
  const hasBase = !!base;
  const theirFeed = new Set(theirs.feed);
  const baseFeed = new Set(base?.feed ?? []);
  // a feed task theirs imported (feed id known) and no longer has, that the base did not know either:
  // it was imported there and deleted by a parent; our late import must not bring it back
  const deletedFeedTask = (id: string): boolean => {
    if (!id.startsWith(REMOTE_TASK)) return false;
    const key = `task:${id.slice(REMOTE_TASK.length)}`;
    return theirFeed.has(key) && !baseFeed.has(key);
  };
  const options = {} as Record<string, unknown>;
  const optKeys = new Set([...Object.keys(mine.options), ...Object.keys(theirs.options)]);
  const bo = (base?.options ?? {}) as unknown as Record<string, unknown>;
  const mo = mine.options as unknown as Record<string, unknown>;
  const to = theirs.options as unknown as Record<string, unknown>;
  for (const k of optKeys) {
    const v = pick(bo[k], mo[k], to[k], hasBase);
    if (v !== undefined) options[k] = v;
  }
  const claimed: Record<string, string[]> = {};
  for (const src of [mine.team.claimed, theirs.team.claimed]) {
    for (const [pid, list] of Object.entries(src)) {
      if (gone.has(pid) || !Array.isArray(list)) continue;
      const cur = has(claimed, pid) ? claimed[pid] : [];
      for (const m of list) if (typeof m === 'string' && !cur.includes(m)) cur.push(m);
      claimed[pid] = cur;
    }
  }
  return {
    pin: mergePin(base?.pin, mine.pin, theirs.pin, hasBase),
    setupDone: pick(base?.setupDone, mine.setupDone, theirs.setupDone, hasBase),
    options: options as unknown as FamilyOptions,
    tasks: mergeRecords<TaskDef>(base?.tasks ?? null, mine.tasks, theirs.tasks, deletedFeedTask),
    coupons: mergeRecords<CouponDef>(base?.coupons ?? null, mine.coupons, theirs.coupons, () => false),
    team: { claimed },
    feed: [...new Set([...theirs.feed, ...mine.feed])],
    order: mergeOrder(theirs.order, mine.order, gone),
  };
}

/** Write a document's settings into the save (the roster order is handled by the caller). */
export function applyDoc(save: SaveFile, doc: FamilyDoc): void {
  const f = save.family;
  const copy = JSON.parse(JSON.stringify(doc)) as FamilyDoc;
  f.pin = copy.pin;
  f.setupDone = copy.setupDone;
  f.options = copy.options;
  f.tasks = copy.tasks;
  f.coupons = copy.coupons;
  f.team = { ...f.team, claimed: copy.team.claimed };
  f.remote = { ...f.remote, applied: copy.feed };
}


/**
 * The roster order this device shares: the save's order, with players the last pull saw listed but
 * whose data has not arrived yet (`cloud.pending`) kept at their place in the document it merged.
 */
export function docOrder(save: SaveFile): ProfileId[] {
  const cloud = save.cloud;
  const pending = (cloud?.pending ?? []).filter(id => !has(save.profiles, id));
  if (!cloud || !pending.length) return save.order.slice();
  let base: unknown[] = [];
  try {
    const raw = JSON.parse(cloud.docBase) as { order?: unknown };
    if (Array.isArray(raw?.order)) base = raw.order;
  } catch { base = []; }
  const keep = new Set<string>([...save.order, ...pending]);
  const out: ProfileId[] = [];
  for (const id of base) if (typeof id === 'string' && keep.has(id) && !out.includes(id)) out.push(id);
  for (const id of [...save.order, ...pending]) if (!out.includes(id)) out.push(id);
  return out;
}

/** The family document of this save as it would be shared now. */
export function familyDoc(save: SaveFile): FamilyDoc {
  return docOfFamily(save.family, docOrder(save));
}
