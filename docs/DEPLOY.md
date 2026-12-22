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
| first line starts with `Release: ` — exactly: capital R, colon, space, a name (`Release: the island with lessons`) | yes, after the type check, every test and the study-pack validator pass in the builder |
| anything else (`Add the lesson screen`, `Merge …`, `Revert …`, `release: x`, `Release 4`, `Release gate: …`, `Release notes …`) | no |
| says `WIP` in its first line, or carries a skip mark anywhere (`[skip ci]`, `[no deploy]`, `[wip]` …) | no, even if it starts with `Release: ` |
| cannot be read | no |

The mark is exact on purpose: a commit *about* releases or about the gate itself must never
publish. The gate is closed unless told otherwise. Local commands open it with `SHIMU_LOCAL=1` (the
`site:*` scripts do); inside Cloudflare's builder that variable is ignored. **Never put
`SHIMU_LOCAL` in a `.env` file or in the dashboard's build variables** — the publishing tool loads
`.env` files into its environment, which is why `.env*` and `.dev.vars*` are in `.gitignore`.

**Work in progress** is pushed often so nothing is lost. Start its first line with `[skip ci]`
(`[skip ci] WIP: half of the lesson screen`): Cloudflare then skips the build altogether (the
commit's "Workers Builds" check says *skipped*), and the gate would refuse it anyway. A commit with
neither that mark nor `Release: ` gets a failed check: that red mark is the gate doing its job.

**Cutting a release** — the children play on the live site, so a release is made only when the
family asked for one, and only from a tree that was checked as a whole. Cloudflare builds the
*commit*, not the folder on your machine, so check with nothing left uncommitted:

1. Everything that belongs to the release is committed (`git status` shows nothing; work in
   progress of someone else is not in the tree).
2. `npm run typecheck`, `npm test`, `node tools/validate-content.mjs` — all clean. (The builder
   runs the same three again and stops the release if one fails.)
3. `npm run site:check` — the Worker and its settings bundle as Cloudflare will bundle them.
4. `npm run site:dev`, then play it in a phone-sized and a tablet-sized window
   (`node tools/play.mjs --port 8787 …`): first run, a day of quests, a lesson, the parent area.
   Once with `--old` too (`first-day` is enough): an iPad that no longer updates must still open it.
   With the family cloud on, also `node tools/cloud-http-check.mjs http://127.0.0.1:8787`.
5. Make the release commit — first line `Release: <what is new>` — as the **last commit of its
   push** (Cloudflare builds only the newest commit of a push; a `[skip ci]` commit on top of it
   means no build at all). `npm run release:check` says whether that commit would go online and
   warns if the folder holds more than the commit.
6. Push and wait for the "Workers Builds" check on the commit (if none appears within a few
   minutes, look at the Worker's build list in the dashboard). Then open the site and look: the
   new version, `/api/v1/ping`, one old bookmark.
7. If something is wrong on the live site, roll back first (§5), fix afterwards.

Good to know (seen at the first release):

- The tree that was checked is released as it is with an empty commit on top of it:
  `git commit --allow-empty` with the `Release: …` first line. Nothing can slip in between the
  checks and the release.
- The build takes about a minute and a half. For about half a minute after its check turns green,
  some requests are still answered by the previous version: look again before judging.
- If the Cloudflare zone has *Web Analytics* switched on, Cloudflare adds its own script to every
  page; the game's content-security policy refuses it (one error line in the browser console,
  nothing breaks, and nothing about the children is measured). Switching Web Analytics off for the
  zone removes the line.

## 2. Who serves what

| Address | Served by | Notes |
| --- | --- | --- |
| a built file (`/`, `/assets/…`, `/sw.js`, `/content/…`, `/remote/…`) | the platform's static files | headers from `public/_headers`: the page may only talk to its own site; hashed `/assets/` files are kept for a year; everything else is checked on every visit, so a release shows up at the next launch |
| `/api/…` | the Worker → one Durable Object | the family cloud (`docs/FAMILY_CLOUD.md`); never cached, never read by the service worker |
| anything else a person opens as a page (`/old-page`, `/old-page.html`, any missing address typed into the browser) | the Worker | 302 back to `/` — bookmarks of the site that was here before keep working |
| a missing file a page asks for (`/x.png`) | the Worker | 404 as plain text; a missing file never becomes a page |

If the family cloud cannot be reached (it restarts at every release), the Worker asks it once
more for a read (`GET`; never a write, which could land twice; never while it says it is
overloaded), then answers `503 {"error":"unavailable"}` (JSON, `no-store`, never an error page)
and the devices simply try again later.

`public/_headers` is the only place where the Content-Security-Policy is written. It also asks
search engines to stay away (`X-Robots-Tag`, and the Worker's own answers say the same): this is
a family's game, not a public site. `'wasm-unsafe-eval'` and `blob:` are there for the natural voice
(`docs/VOICES.md`), which runs on the device; nothing outside the site is allowed by them.

`public/voz/` (the natural voice, 90 MB) goes online with every release, but the platform uploads only files it does
not have yet, and devices download it only when a parent asks. The host refuses a file over 25 MiB: `tools/voz/pack.mjs`
stops before making one. Going back to a version from before the natural voice makes devices forget their copy (its
service worker removes caches it does not know): the parent downloads it again after the next release.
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
- The site's address is attached to the Worker in the dashboard (Settings → Domains & Routes).
  `wrangler.jsonc` lists no routes on purpose, so a deploy never touches it.
- That address is the only one. `wrangler.jsonc` says `"workers_dev": false` and
  `"preview_urls": false`, so every release keeps the Worker's technical `*.workers.dev` address
  and its preview addresses switched off (the tool's default would switch them on, as a second
  public copy of the game with its own, empty saves).
- Builds for other branches ("preview builds") stay off, and there are no build variables.
- The build token created by "Connect to Git" is enough as it is: static files and a Durable
  Object need no extra permission and no id.
- Node is pinned by `.nvmrc`, the publishing tool by `wrangler` in `package.json`.

## 4. Turning the family cloud on

**It is on** (since 2026-12-19). The family asked for it. It went online alone, in a release that
changed nothing but `wrangler.jsonc`, with the third release's game; `/api/v1/ping` on the site
answers `sync: true`. This section is how it was done, and the rule for every later step of the
same kind.

The family cloud keeps its data in one Durable Object with its own SQLite database
(`FamilyCloud` in `server/cloudflare.ts`, through `server/do-sql.ts`). It is declared by two lines
in `wrangler.jsonc` (`durable_objects`, `migrations`). One object holds
1 GB on the Workers Free plan and 10 GB on Workers Paid; the server never lets the families claim
more than 600 MB in all (`LIMITS.storeBytes`, docs/FAMILY_CLOUD.md §1), so either plan works
(the account's plan was not written down when the cloud went on). Without those two lines
`/api/v1/ping` answers `sync: false` and the game plays on each device by itself: the first three
releases ran that way.

Turning them on was a one-way step for the **Rollback button**: the platform cannot roll a Worker
back across the moment a Durable Object class is created. Since that release, no version from
before it can be restored with one click (they could only be deployed again from their own code).
The steps:

1. The family agrees that nothing from before needs to come back.
2. Everything else is already online: the code that will run with the cloud was released the
   ordinary way (cloud off) and played on the live site. Write down that version's id (dashboard →
   Deployments) — it is the last one the Rollback button can ever return to… until step 4.
3. Uncomment both lines together. `npm run site:dev`, then
   `node tools/cloud-http-check.mjs http://127.0.0.1:8787` must pass all its checks.
4. Release **a commit that changes nothing but `wrangler.jsonc`**. A new screen in the same
   release could no longer be rolled back. Then `/api/v1/ping` on the site must answer
   `sync: true`; look at it once more from a second network.

Before step 4 the account needs a `workers.dev` name (dashboard → Workers & Pages → "Your
subdomain"). Without one the platform refuses the upload of a Worker with a Durable Object
(error 10063) after a build that passed every check. Having the name publishes nothing: the game
stays at its own address only (`workers_dev: false`, `preview_urls: false` in `wrangler.jsonc`).
That is what happened on 2026-12-19: two releases were refused at the upload; the third, once the
name existed, went online.

Against the live cloud, only these two. Each removes the families it creates, and each new family
counts toward the 10 a day that one address may create:

```
node tools/cloud-http-check.mjs <the site>        # no flags: never --local-limits or --fill-day there
node tools/cloud-e2e.mjs --base <the site> --real-address --story a
```

Right after the release both ran: the first passed whole; the story passed except "no request
left the site" (§7: the platform's own measuring script, refused by the page).

The same rule holds for any later step in `migrations`: alone in its release.

Never rename or delete the class, or add another step to `migrations`, without reading the
platform's Durable Object migration rules first: deleting a class deletes every family's data.

## 5. Rolling back

Cloudflare dashboard → the Worker → Deployments → choose the earlier version → Rollback. It takes
effect at once; devices get the older page at their next launch (the page is checked on every
visit).

- A rollback changes the code and the static files, not the data: families stay as they are.
- It cannot cross the release that turned the family cloud on (§4): the oldest version the button
  can return to is that release (the third release's game, with the cloud on).
- Saved games live on the devices and are versioned (`src/core/save/migrations.ts`). An older
  version of the game keeps the fields it does not know instead of dropping them, and in a family
  cloud it waits for the update rather than writing over newer data. Exception: the first release
  (save v3) rebuilds each friend and each day field by field, so going back to it forgets which
  friend lines were heard (`heard`, `heardDay`) and how full Tito's basket is today
  (`soldPearls`). No progress is lost — the next update reads them as empty — but friends start a
  new round of lines, and on the day of the rollback a child can sell a second basket. A rollback
  is still an emergency brake: roll forward with a fix as soon as possible.

## 6. Running it here as it runs there

```
npm run site:dev          # the real Workers runtime on http://127.0.0.1:8787 (builds the game first)
npm run site:check        # bundle the Worker and read the settings exactly as a deploy would; uploads nothing
npm run release:check     # would the last commit go online? (also warns when the folder holds more than the commit)
node tools/cloud-http-check.mjs http://127.0.0.1:8787    # the family cloud over real HTTP (about 45 checks)
```

`cloud-http-check.mjs --local-limits` also checks the rate limits, and `--fill-day` the cap of
50 new families a day for everybody (the site then takes no new family until midnight UTC):
both only against `npm run site:dev`, where `wrangler dev` lets the tool name its own address,
never against the live site.

`npm run site:dev` runs with the family cloud on. Its families live in a local database under
`.wrangler/` (not in the repository), never in the family's.

## 7. Privacy

- A family's code travels in the address of its `/api` requests, so request lines are not kept
  (`observability.logs.invocation_logs: false`). The Worker itself logs only unexpected errors,
  and never a code.
- No account id, token, database id or address of the site belongs in this repository
  (`tests/server/cloudflare.test.ts` looks for the obvious ones).
- Search engines are asked not to list the site (`X-Robots-Tag: noindex, nofollow` on every
  answer, and the page says the same).
- The platform adds its own measuring script (Web Analytics, from `static.cloudflareinsights.com`)
  to the page it hands to browsers: a setting of the family's account, not of this repository.
  The page's Content-Security-Policy (`public/_headers`) refuses it, so nothing is loaded and
  nothing is sent. What remains is a refusal in the browser's console at every launch, and one
  failing check of `cloud-e2e.mjs --real-address` ("no request left the site"). Both go away when
  the family turns that measuring off for the site in the dashboard (Web Analytics).

## 8. Asking the platform from a session

The family saved an API token for the platform on the project's cloud environment, as a network
secret: every request a session sends to `api.cloudflare.com` gets it added on the way out. The
session never sees the token and sends no `Authorization` header of its own; nothing about it
belongs in this repository. Without it the same requests answer "Missing Authorization header".

```
curl -s https://api.cloudflare.com/client/v4/user/tokens/verify      # "status": "active" when it works
curl -s https://api.cloudflare.com/client/v4/accounts                # the account's id: keep it out of files here
```

It reaches the Workers and their builds (checked on 2026-12-19). With `<acc>` the account's id,
`<name>` the Worker's name (`wrangler.jsonc`) and `<tag>` its `tag` in the list of scripts:

| Question | Request (under `/client/v4/accounts/<acc>`) |
| --- | --- |
| Which builds ran, and how did they end? | `/workers/scripts` (the tag), then `/builds/workers/<tag>/builds` |
| Why did a build fail? | `/builds/builds/<build_uuid>/logs` (the reason is in the last lines) |
| What is online? | `/workers/scripts/<name>/deployments` |
| Does the account have its `workers.dev` name? | `/workers/subdomain` |
| Is the Worker off that address? | `/workers/scripts/<name>/subdomain` (`enabled: false`) |

Reading is free. Anything that changes the account (a setting, a rollback, a deployment outside
the release path of §1) is the family's decision, asked for in the session. Releases still go
online through a `Release: ` commit, never through `wrangler deploy` from a session. Print ids
shortened, and never copy them into the repository.
