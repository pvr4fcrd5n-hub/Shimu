/**
 * The little server behind the site (a Cloudflare Worker): it hands out the built game files and
 * keeps the "family cloud" — the shared family document, one saved blob per player and a small
 * inbox of messages between devices. It never looks inside what it stores.
 *
 * Only the tiny part of the platform we use is typed here, so nothing has to be installed.
 */

/** One prepared SQL statement (Cloudflare D1). */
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

/** A D1 database (SQLite). `batch` runs its statements as one transaction. */
export interface D1Like {
  prepare(sql: string): D1Stmt;
  batch(statements: D1Stmt[]): Promise<D1Result[]>;
}

export interface Env {
  /** The family cloud database. Missing = the site works, sync is simply not offered. */
  DB?: D1Like;
}

/** One built file of the game, ready to be sent. */
export interface StaticFile {
  body: ArrayBuffer | Uint8Array | string;
  /** Content-Type header. */
  type: string;
  /** Strong validator: a quoted hash of the content. */
  etag: string;
}

export type StaticFiles = ReadonlyMap<string, StaticFile>;
