/**
 * The little server behind the site (a Cloudflare Worker, server/cloudflare.ts) keeps the "family
 * cloud" — the shared family document, one saved blob per player and a small inbox of messages
 * between devices. It never looks inside what it stores. The built game files are handed out by
 * the platform itself.
 *
 * The store (store.ts) speaks to its database through the small interface below, shaped like a
 * Cloudflare D1 database. Online it is the SQLite store of a Durable Object (do-sql.ts); in tests
 * it is Node's SQLite (dev/d1-sqlite.ts, dev/do-sqlite.ts).
 */

/** One prepared SQL statement. */
export interface D1Stmt {
  bind(...values: unknown[]): D1Stmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success?: boolean;
  meta?: { changes?: number };
}

/** A SQLite database. `batch` runs its statements as one transaction. */
export interface D1Like {
  prepare(sql: string): D1Stmt;
  batch(statements: D1Stmt[]): Promise<D1Result[]>;
}
