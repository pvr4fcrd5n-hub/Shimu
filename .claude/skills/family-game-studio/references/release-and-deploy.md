# Releasing to a site children use

The children play on the live site and the hosting platform builds every push. So going online
must be something done on purpose, checked, and undoable.

## The gate

- The build command starts with a small script (`tools/release-gate.mjs`) that lets a commit go
  online only when its first line starts with `Release: `. Anything else fails that build on
  purpose and the site keeps its last version.
- Work in progress starts with `[skip ci]` (`[skip ci] WIP: …`) and is pushed freely — that is how
  work survives a thrown-away machine.
- `Release: ` is used for nothing else: not for a commit about the gate, release notes or a
  "candidate". Never weaken the gate to get something through.

## A release, in order

1. The family asked for it in this session.
2. Clean tree: nothing uncommitted, nobody's half-finished work.
3. The checks in `references/verification.md` ("Release candidate").
4. One commit, `Release: <what is new, in the family's words>`, as the last commit of the push.
5. Look at the live site: new build id, health address, a real browser at phone and tablet size.
6. Tell the family plainly: the site was replaced, what is new, how to undo it (the platform's
   rollback button), and anything that is saved but not published.

A build id in the page (`<meta name="…-build">`, a content hash) makes "is the new version
online?" a one-line check and is safe to print; account ids and dashboard links are not.

## One-way steps

Some platform changes cannot be rolled back across — on Cloudflare, creating a Durable Object
class (its `migrations` entry). Treat every such step the same way:

1. Ask the family as a clear question of its own, saying it cannot be undone; wait for a yes.
2. Everything else is already online and was looked at live. Note that version: it is the last
   one the rollback button can return to.
3. Turn the step on locally and run its check script against the local site.
4. Release it **alone**: a commit that changes only the configuration file. A new screen in the
   same release could never be rolled back.
5. Confirm on the live site that it is on.

Never rename or delete such a class without reading the platform's rules: deleting it deletes
the families' data.

## Identifiers and secrets

- Not in the repository, commit messages or reports: account ids, tokens, the site's address,
  dashboard links (build check output contains them — print only name and result).
- A token is never pasted into chat. It goes into the environment's secret settings by the user.
- No local-only switch (such as a "run locally" variable) in a committed `.env` file.

## The setup that worked (Cloudflare Workers)

- The Worker is connected to the GitHub repository; a push runs `npx wrangler deploy`, which reads
  `wrangler.jsonc` and runs the build command (gate, then build).
- Static files are served by the platform from `dist/`; the Worker handles only `/api/…` and
  "not found". `workers_dev: false` and `preview_urls: false`, or every release opens a second
  public copy of the game.
- Shared family data without accounts: one Durable Object with its own SQLite database, a family
  code plus a parent PIN, hard limits on size and request rate, a header check so other pages
  cannot call it. No id in the repository; the one thing that must exist outside it is the
  account's `workers.dev` name (see "Ask the platform, not the family").
- Locally: `wrangler dev --local` serves the built site exactly as online; `wrangler deploy
  --dry-run` proves the bundle and settings without uploading.
- Request lines are not logged: an address under `/api` can carry a family's code.

## Ask the platform, not the family

A build that fails after every check passed has its reason in the platform's build log. Getting
that log through screenshots of a phone costs the family many rounds; reading it yourself costs
one request.

- At the start of a project on a hosting platform, ask once for an API token limited to what the
  project uses (on Cloudflare: the "Edit Cloudflare Workers" template plus "Workers Builds
  Configuration: Edit"), saved by the user as a network secret on the cloud environment for the
  platform's API host. Requests to that host then carry it by themselves and the session never
  sees it. A current connector for the platform, where the user has one, does the same job.
- Before the first release, check that it works: verify the token, list the builds, read the log
  of the last one. Write the handful of useful requests into the project's deploy notes.
- Reading is free. Changing the account (a setting, a rollback, a deployment outside the release
  path) is the family's decision.
- Cloudflare specifics that cost a day once:
  - A Worker with a Durable Object is refused at the upload (error 10063) until the account has
    its `workers.dev` name, after a build that passed everything. Having the name publishes
    nothing while `workers_dev` is `false`.
  - The zone can add its own measuring script to the page it hands to browsers. A strict
    Content-Security-Policy refuses it, and a "no request leaves the site" check run against the
    live site reports the attempt: tell the family, who can turn it off in the dashboard.

## Updates the children can feel

- A service worker serves the page and content network-first and hashed assets cache-first, so a
  new version arrives on the next visit and the game still opens offline.
- New content and "what is new" letters travel as small JSON files fetched at launch; no reinstall.
- Rehearse the update: serve the old build, play, swap in the new build on the same address,
  compare the save. Do it from the version that is online now.
