# Going online

The game is a static site plus one small Worker, on the family's own Cloudflare account. The
Worker is connected to this repository in the Cloudflare dashboard (Workers Builds), so **pushing
is publishing** — but only for commits that say so. Nothing secret and nothing that names the
account lives in this repository.

```
git push ─► Cloudflare builds the commit ─► npx wrangler deploy          (reads wrangler.jsonc)
                                             └─ build.command:
                                                  node tools/release-gate.mjs   ← stops everything that is not a release
                                                  npm run build                 ← dist/
                                             └─ uploads dist/ (static files) + server/cloudflare.ts (the Worker)
```

## 1. Releases and work in progress

Every push to the main line starts a build. The **release gate** (`tools/release-gate.mjs`, rule in
`tools/release-rule.mjs`) runs first and fails the build — the site keeps its last version — unless
the commit being built is a release:

| Commit message | Goes online? |
| --- | --- |
| first line starts with `Release` (`Release: the island with lessons`) | yes, after a type check and the study-pack validator pass |
| anything else (`Add the lesson screen`, `Merge …`, `Revert …`) | no |
| carries a skip mark anywhere (`[skip ci]`, `[no deploy]`, `[wip]` …) | no, even if it starts with `Release` |
| cannot be read | no |

The gate is closed unless told otherwise; it never guesses where it runs. Local commands open it
with `SHIMU_LOCAL=1` (the `site:*` scripts do).

**Work in progress** is pushed often so nothing is lost. Start its first line with `[skip ci]`
(`[skip ci] WIP: half of the lesson screen`): the gate refuses it, and a builder that honours the
mark does not even start. A red "Workers Builds" mark on such a commit is the gate doing its job.

**Cutting a release** — the children play on the live site, so a release is only made from a tree
that was checked as a whole:

1. `npm run typecheck`, `npm test`, `node tools/validate-content.mjs` — all clean.
2. `npm run site:check` — the Worker and its settings bundle as Cloudflare will bundle them.
3. `npm run site:dev`, then play it in a phone-sized and a tablet-sized window
   (`node tools/play.mjs --port 8787 …`): first run, a day of quests, a lesson, the parent area.
   With the family cloud on, also `node tools/cloud-http-check.mjs http://127.0.0.1:8787`.
4. Commit with a first line that starts with `Release`, push, and wait for the "Workers Builds"
   check on the commit. Then open the site and look: the new version, `/api/v1/ping`, one old
   bookmark.
5. If something is wrong on the live site, roll back first (§5), fix afterwards.

## 2. Who serves what

| Address | Served by | Notes |
| --- | --- | --- |
| a built file (`/`, `/assets/…`, `/sw.js`, `/content/…`, `/remote/…`) | the platform's static files | headers from `public/_headers`: the page may only talk to its own site; hashed `/assets/` files are kept for a year; everything else is checked on every visit, so a release shows up at the next launch |
| `/api/…` | the Worker → one Durable Object | the family cloud (`docs/FAMILY_CLOUD.md`); never cached, never read by the service worker |
| anything else without an extension (`/old-page`) | the Worker | 302 back to `/` — old bookmarks keep working |
| a missing file (`/x.png`) | the Worker | 404 as plain text; a missing file never becomes a page |

`public/_headers` is the only place where the Content-Security-Policy is written.
`tests/server/cloudflare.test.ts` checks it, the Worker's routing, `wrangler.jsonc`, and the
family-cloud lines of §4; `tests/server/release-gate.test.ts` checks the gate.

The service worker (`public/sw.js`) keeps the game playable without a network and removes the
caches of the site that lived at this address before.

## 3. What the Cloudflare dashboard must say

Set once by the account owner; none of it is in the repository.

- The Worker's name is the `name` in `wrangler.jsonc`, and it is connected to this repository
  (Worker → Settings → Builds).
- Production branch: the repository's main line. Deploy command: `npx wrangler deploy` (the
  default). Build command: empty (an `npm run build` there is harmless). Root directory: `/`.
- The site's address is attached to the Worker in the dashboard. `wrangler.jsonc` lists no routes
  on purpose, so a deploy never touches it.
- The build token created by "Connect to Git" is enough as it is: static files and a Durable
  Object need no extra permission and no id.
- Node is pinned by `.nvmrc`, the publishing tool by `wrangler` in `package.json`.

## 4. Turning the family cloud on

The family cloud keeps its data in one Durable Object with its own SQLite database
(`FamilyCloud` in `server/cloudflare.ts`, through `server/do-sql.ts`). It is declared by two lines
that wait commented out in `wrangler.jsonc` (`durable_objects`, `migrations`). Until they are
turned on, `/api/v1/ping` answers `sync: false` and the game plays on each device by itself.

Turning them on is a one-way step for the **Rollback button**: the platform cannot roll a Worker
back across the moment a Durable Object class is created. After that release, no version from
before it can be restored with one click (they could only be deployed again from their own code).
So:

1. The family agrees that nothing from before needs to come back.
2. Uncomment both lines together. `npm run site:dev`, then
   `node tools/cloud-http-check.mjs http://127.0.0.1:8787` must pass all its checks.
3. Release. Then `/api/v1/ping` on the site must answer `sync: true`.

Never rename or delete the class, or add another step to `migrations`, without reading the
platform's Durable Object migration rules first: deleting a class deletes every family's data.

## 5. Rolling back

Cloudflare dashboard → the Worker → Deployments → choose the earlier version → Rollback. It takes
effect at once; devices get the older page at their next launch (the page is checked on every
visit).

- A rollback changes the code and the static files, not the data: families stay as they are.
- It cannot cross the release that turned the family cloud on (§4).
- Saved games live on the devices and are versioned (`src/core/save/migrations.ts`). An older
  version of the game keeps the fields it does not know instead of dropping them, and in a family
  cloud it waits for the update rather than writing over newer data. A rollback is still an
  emergency brake: roll forward with a fix as soon as possible.

## 6. Running it here as it runs there

```
npm run site:dev          # the real Workers runtime on http://127.0.0.1:8787 (builds the game first)
npm run site:check        # bundle the Worker and read the settings exactly as a deploy would; uploads nothing
npm run release:check     # would the last commit go online?
node tools/cloud-http-check.mjs http://127.0.0.1:8787    # the family cloud over real HTTP (30 checks)
```

To try the family cloud locally before it is turned on, uncomment the two lines of §4 in your
working copy only.

## 7. Privacy

- A family's code travels in the address of its `/api` requests, so request lines are not kept
  (`observability.logs.invocation_logs: false`). The Worker itself logs only unexpected errors,
  and never a code.
- No account id, token, database id or address of the site belongs in this repository
  (`tests/server/cloudflare.test.ts` looks for the obvious ones).
