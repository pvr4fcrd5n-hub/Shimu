/**
 * The Worker: /api/… goes to the family cloud, everything else is a built file of the game.
 *
 * The deploy tool wraps this in a tiny generated entry that imports every built file and calls
 * `createWorker(files)`; the tests and the local server call it the same way.
 */
import { handleApi } from './api';
import { serveStatic } from './static';
import type { Env, StaticFiles } from './types';

export interface Worker { fetch(request: Request, env?: Env): Promise<Response> }

export function createWorker(files: StaticFiles): Worker {
  return {
    async fetch(request, env) {
      const { pathname } = new URL(request.url);
      if (pathname === '/api' || pathname.startsWith('/api/')) return handleApi(request, env?.DB);
      return serveStatic(request, files);
    },
  };
}

export { handleApi } from './api';
export { serveStatic } from './static';
export type { Env, StaticFile, StaticFiles } from './types';
