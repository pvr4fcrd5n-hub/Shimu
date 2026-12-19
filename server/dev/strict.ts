/**
 * What the real database refuses, refused by the test stand-ins too (dev/d1-sqlite.ts,
 * dev/do-sqlite.ts), so a query that would fail online fails in the tests first:
 *   - a statement bound with more or fewer values than it has `?`;
 *   - PRAGMA (a Durable Object allows only a few, and the store needs none);
 *   - a row larger than 2 MB (the platform's cap on a row, a string or a BLOB).
 * Never part of the deployed Worker.
 */
import type { DatabaseSync } from 'node:sqlite';

/** The platform's cap, counted a little low on purpose (2 MB read as 2,000,000 bytes). */
export const ROW_MAX_BYTES = 2_000_000;

/** `?` placeholders outside quotes and comments. Numbered or named ones are not used by the store. */
export function placeholders(sql: string): number {
  let n = 0;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]!;
    if (ch === "'" || ch === '"' || ch === '`') {
      const end = sql.indexOf(ch, i + 1);
      i = end < 0 ? sql.length : end;
    } else if (ch === '-' && sql[i + 1] === '-') {
      const end = sql.indexOf('\n', i);
      i = end < 0 ? sql.length : end;
    } else if (ch === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      i = end < 0 ? sql.length : end + 1;
    } else if (ch === '?') {
      if (/\d/.test(sql[i + 1] ?? '')) throw new Error('numbered placeholders (?1) are not used here');
      n++;
    } else if ((ch === ':' || ch === '@' || ch === '$') && /[A-Za-z_]/.test(sql[i + 1] ?? '') && !/[A-Za-z0-9_]/.test(sql[i - 1] ?? '')) {
      throw new Error(`named placeholders (${ch}name) are not used here`);
    }
  }
  return n;
}

/** Throws before running what the real database would refuse to run. */
export function checkStatement(sql: string, bindings: readonly unknown[]): void {
  if (/^\s*pragma\b/i.test(sql)) throw new Error('PRAGMA is not allowed here');
  const want = placeholders(sql);
  if (bindings.length !== want) throw new Error(`wrong number of values: the statement has ${want} "?", ${bindings.length} were bound`);
}

/** The table an INSERT / REPLACE / UPDATE writes to (a DELETE never makes a row larger). */
const writtenTable = (sql: string): string | null =>
  /^\s*(?:insert(?:\s+or\s+\w+)?\s+into|replace\s+into|update(?:\s+or\s+\w+)?)\s+["`]?(\w+)/i.exec(sql)?.[1] ?? null;

/**
 * Runs a write; when it left a row of its table larger than the cap, undoes it and throws, as the
 * real database refuses such a write.
 */
export function guardedWrite<T>(raw: DatabaseSync, sql: string, run: () => T): T {
  const table = writtenTable(sql);
  if (!table) return run();
  raw.exec('SAVEPOINT strict_row');
  try {
    const out = run();
    const cols = (raw.prepare(`SELECT name FROM pragma_table_info('${table.replace(/'/g, "''")}')`).all() as { name: string }[]).map(c => c.name);
    if (cols.length) {
      const size = cols.map(c => `COALESCE(length(CAST("${c}" AS BLOB)), 0)`).join(' + ');
      const big = raw.prepare(`SELECT MAX(${size}) AS n FROM "${table}"`).get() as { n: number | null } | undefined;
      if ((big?.n ?? 0) > ROW_MAX_BYTES) throw new Error(`a row of ${table} would be larger than 2 MB (${big?.n} bytes)`);
    }
    raw.exec('RELEASE strict_row');
    return out;
  } catch (err) {
    raw.exec('ROLLBACK TO strict_row');
    raw.exec('RELEASE strict_row');
    throw err;
  }
}
