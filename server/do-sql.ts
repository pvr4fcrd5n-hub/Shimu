/**
 * The family cloud's database when the site runs on Cloudflare: the SQLite store of one Durable
 * Object, dressed as the small database interface the store code speaks (`D1Like`, server/types.ts).
 *
 * Why not a D1 database: a Durable Object needs nothing created by hand and no id written in this
 * public repository, and it is at least as safe — the platform hands the object one request at a
 * time, the SQL calls are synchronous, and `batch` is a real transaction.
 *
 * Only the tiny part of the platform we use is typed here, so nothing has to be installed.
 */
import type { D1Like, D1Result, D1Stmt } from './types';

export interface SqlCursor { toArray(): Record<string, unknown>[] }
export interface SqlStore { exec(query: string, ...bindings: unknown[]): SqlCursor }
/** `state.storage` of a Durable Object with the SQLite backend. */
export interface ObjectStorage {
  sql: SqlStore;
  /** Runs `fn` as one transaction: everything it wrote is undone if it throws. */
  transactionSync<T>(fn: () => T): T;
}

/** What a statement is, by its first word: rows come back; rows may change; neither (CREATE TABLE…). */
export type StatementKind = 'read' | 'write' | 'schema';
export function statementKind(sql: string): StatementKind {
  const s = sql.replace(/^(\s|--[^\n]*\n|\/\*[\s\S]*?\*\/)+/, '');
  const word = (/^[a-z]+/i.exec(s)?.[0] ?? '').toLowerCase();
  if (word === 'insert' || word === 'update' || word === 'delete' || word === 'replace') return 'write';
  // WITH … names a query first; it writes only when an INSERT/UPDATE/DELETE follows it
  if (word === 'with') return /\)\s*(insert|update|delete|replace)\b/i.test(s) ? 'write' : 'read';
  if (word === 'select' || word === 'values') return 'read';
  return 'schema';
}
const returnsRows = (sql: string): boolean => statementKind(sql) === 'read' || /\breturning\b/i.test(sql);

interface Bound extends D1Stmt { exec(): D1Result }

export function sqlAsD1(storage: ObjectStorage): D1Like {
  const make = (sql: string, params: unknown[]): Bound => {
    const kind = statementKind(sql);
    const exec = (): D1Result => {
      const rows = storage.sql.exec(sql, ...params).toArray();
      const results = returnsRows(sql) ? rows.map(r => ({ ...r })) : [];
      // SQLite's changes() still holds the count of the last INSERT/UPDATE/DELETE after a SELECT
      // or a CREATE TABLE: only a write may report it
      if (kind !== 'write') return { success: true, results, meta: { changes: 0 } };
      // how many rows that statement really changed (the store's "only if nobody else did" checks
      // rest on it); nothing can run in between: both calls are synchronous
      const n = storage.sql.exec('SELECT changes() AS n').toArray()[0]?.n;
      return { success: true, results, meta: { changes: Number(n ?? 0) } };
    };
    return {
      exec,
      bind: (...values) => make(sql, values),
      async first<T>() { return ((exec().results ?? [])[0] as T | undefined) ?? null; },
      async all<T>() { return exec() as D1Result<T>; },
      async run() { return exec(); },
    };
  };
  return {
    prepare: sql => make(sql, []),
    async batch(statements) { return storage.transactionSync(() => statements.map(s => (s as Bound).exec())); },
  };
}
