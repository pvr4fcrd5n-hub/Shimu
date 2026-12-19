/**
 * The plainest database for the store's tests: Node's built-in SQLite behind the store's database
 * interface — the same SQL dialect the real thing runs, so the server's queries are really
 * executed. (dev/do-sqlite.ts is the stand-in for what runs online.) It refuses what the real
 * database refuses (dev/strict.ts). Never part of the deployed Worker.
 */
import { DatabaseSync } from 'node:sqlite';
import type { D1Like, D1Result, D1Stmt } from '../types';
import { statementKind } from '../do-sql';
import { checkStatement, guardedWrite } from './strict';

type Param = string | number | bigint | null | Uint8Array;

export interface TestD1 extends D1Like {
  /** Raw access for assertions. */
  raw: DatabaseSync;
  /** How many statements have been executed (to check that a blocked caller costs no write). */
  writes: number;
}

/** `path` is a file to keep data between runs; the default lives in memory only. */
export function memoryD1(path = ':memory:'): TestD1 {
  const raw = new DatabaseSync(path);
  const returnsRows = (sql: string): boolean => /^\s*(select|with)\b/i.test(sql) || /\breturning\b/i.test(sql);
  const d1: TestD1 = {
    raw,
    writes: 0,
    prepare: sql => make(sql, []),
    async batch(statements) {
      raw.exec('BEGIN');
      try {
        const out = statements.map(s => (s as Bound).exec());
        raw.exec('COMMIT');
        return out;
      } catch (err) {
        raw.exec('ROLLBACK');
        throw err;
      }
    },
  };

  interface Bound extends D1Stmt { exec(): D1Result }
  function make(sql: string, params: Param[]): Bound {
    const exec = (): D1Result => {
      checkStatement(sql, params);
      const stmt = raw.prepare(sql);
      if (returnsRows(sql)) return { success: true, results: guardedWrite(raw, sql, () => stmt.all(...params)).map(r => ({ ...r })) as Record<string, unknown>[], meta: { changes: 0 } };
      d1.writes++;
      const r = guardedWrite(raw, sql, () => stmt.run(...params));
      // SQLite keeps the last write's count after a CREATE TABLE: only a write reports one
      return { success: true, results: [], meta: { changes: statementKind(sql) === 'write' ? Number(r.changes) : 0 } };
    };
    return {
      exec,
      bind: (...values) => make(sql, values as Param[]),
      async first<T>() { return ((exec().results ?? [])[0] as T | undefined) ?? null; },
      async all<T>() { return exec() as D1Result<T>; },
      async run() { return exec(); },
    };
  }
  return d1;
}
