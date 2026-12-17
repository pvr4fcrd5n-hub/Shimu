// The project does not depend on Node's type definitions; this is the small part of Node's
// built-in SQLite that the server tests use.
declare module 'node:sqlite' {
  type SqlValue = string | number | bigint | null | Uint8Array;
  export class StatementSync {
    all(...params: SqlValue[]): Record<string, unknown>[];
    get(...params: SqlValue[]): Record<string, unknown> | undefined;
    run(...params: SqlValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  }
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
