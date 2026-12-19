/**
 * Stand-ins for the Durable Object pieces of the platform, on Node's built-in SQLite, so the tests
 * run the code that really goes online (server/cloudflare.ts + server/do-sql.ts): the object's
 * storage, and the namespace a Worker reaches its objects through. The storage refuses what the
 * real one refuses (dev/strict.ts, and no transaction opened by hand). Never part of the deployed
 * Worker.
 */
import { DatabaseSync } from 'node:sqlite';
import { sqlAsD1, type ObjectStorage } from '../do-sql';
import type { TestD1 } from './d1-sqlite';
import { checkStatement, guardedWrite } from './strict';

type Param = string | number | bigint | null | Uint8Array;

export interface TestObjectStorage extends ObjectStorage {
  /** Raw access for assertions. */
  raw: DatabaseSync;
  /** How many statements that change data have been executed. */
  writes: number;
}

const readsOnly = (sql: string): boolean => /^\s*(select|with)\b/i.test(sql) && !/\breturning\b/i.test(sql);

/** `state.storage` of one object. `path` is a file to keep data between runs. */
export function memoryObjectStorage(path = ':memory:'): TestObjectStorage {
  const raw = new DatabaseSync(path);
  let depth = 0;
  const storage: TestObjectStorage = {
    raw,
    writes: 0,
    sql: {
      exec(query, ...bindings) {
        // the platform refuses these: a transaction is `transactionSync`, nothing else
        if (/^\s*(begin|commit|rollback|savepoint|release)\b/i.test(query)) throw new Error(`not allowed in a Durable Object: ${query.trim().split(/\s+/)[0]}`);
        checkStatement(query, bindings);
        if (!readsOnly(query) && !/\breturning\b/i.test(query)) storage.writes++;
        const rows = guardedWrite(raw, query, () => raw.prepare(query).all(...(bindings as Param[])));
        return { toArray: () => rows.map(r => ({ ...r })) as Record<string, unknown>[] };
      },
    },
    transactionSync<T>(fn: () => T): T {
      const name = `tx${depth++}`;
      raw.exec(`SAVEPOINT ${name}`);
      try {
        const out = fn();
        if (out instanceof Promise) throw new Error('transactionSync: the callback must not be async');
        raw.exec(`RELEASE ${name}`);
        return out;
      } catch (err) {
        raw.exec(`ROLLBACK TO ${name}`);
        raw.exec(`RELEASE ${name}`);
        throw err;
      } finally {
        depth--;
      }
    },
  };
  return storage;
}

/** The store's database interface over one object's storage, with the test extras of `memoryD1()`. */
export function objectD1(storage: TestObjectStorage): TestD1 {
  const d1 = sqlAsD1(storage);
  return {
    prepare: sql => d1.prepare(sql),
    batch: statements => d1.batch(statements),
    raw: storage.raw,
    get writes() { return storage.writes; },
    set writes(n: number) { storage.writes = n; },
  };
}

/** Same shape as `memoryD1()`, but through the Durable Object adapter. */
export const memoryDoD1 = (path = ':memory:'): TestD1 => objectD1(memoryObjectStorage(path));

export interface TestObject { fetch(request: Request): Promise<Response> | Response }
export interface TestNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
  /** Names of the objects that were reached so far. */
  names(): string[];
  /** The storage of one object (created empty if it was never reached). */
  storageOf(name: string): TestObjectStorage;
}

/** A namespace of objects built by `create`, each with its own storage, like on the platform. */
export function memoryNamespace(create: (state: { storage: TestObjectStorage }) => TestObject): TestNamespace {
  const storages = new Map<string, TestObjectStorage>();
  const objects = new Map<string, TestObject>();
  const storageOf = (name: string): TestObjectStorage => {
    let s = storages.get(name);
    if (!s) { s = memoryObjectStorage(); storages.set(name, s); }
    return s;
  };
  return {
    idFromName: name => ({ name }),
    get(id) {
      const name = (id as { name: string }).name;
      return {
        async fetch(request) {
          let object = objects.get(name);
          if (!object) { object = create({ storage: storageOf(name) }); objects.set(name, object); }
          return object.fetch(request);
        },
      };
    },
    names: () => [...objects.keys()],
    storageOf,
  };
}
