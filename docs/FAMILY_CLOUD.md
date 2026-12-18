# Family cloud: one family, several devices

Shimu works fully on one device with no network. The family cloud is optional: it links the
family's devices so that

- each player plays on their own device and still sees their siblings' character, casita and
  "Su avance" card (not live: the last state their device saved);
- parents add tasks, approve them and deliver premios from their own phone;
- every player has a copy of their progress outside their device.

Nothing here may ever lose a child's progress. When in doubt, keep both versions and ask a parent.

Code: `server/` (the API), `src/core/cloud/` (pure rules; `client.ts` holds the network client's
contract, status and Spanish error texts so the UI can use them), `src/app/cloud.ts` (network
client), UI in the parent area ("Familia y dispositivos") and on the title screen.

## 1. The server (already built: `server/api.ts`, `server/store.ts`)

A family is identified only by a random 10-character **family code** (shown as `XXXXX-XXXXX`).
Whoever has the code can read and write that family. No accounts, e-mail or cookies. The server
stores opaque text and never looks inside:

| Stored | What it is | Written by |
| --- | --- | --- |
| family `doc` + revision | shared settings (§3) | any device, compare-and-swap on the revision |
| one row per player: `card`, `data`, revision, `device`, `prev` | the player (§4) | only the device that plays them |
| `command` inbox | messages for a player on another device (§6) | any device; removed when confirmed |

Endpoints (all JSON, `content-type: application/json` on writes):

```
GET    /api/v1/ping                         → { ok, sync, now }      sync=false: no database here
POST   /api/v1/families                     → 201 { code }
GET    /api/v1/f/<code>?doc=<rev>&have=<id>.<rev>,…
       → { now, doc: { rev[, body] }, profiles: [{ id, rev, at, device, deleted[, card] }], commands: [{ id, to, at, body }] }
       (`body`/`card` are left out when the caller already has that revision)
DELETE /api/v1/f/<code>
PUT    /api/v1/f/<code>/doc     { rev, body }                    → { rev } | 409 { error:'conflict', rev, body }
GET    /api/v1/f/<code>/p/<id>[?prev=1]                          → { id, rev, at, device, card, data } | 404 | 410
PUT    /api/v1/f/<code>/p/<id>  { rev, device, card, data[, force] } → { rev } | 409 { rev, at, device } | 410 gone | 507 full
DELETE /api/v1/f/<code>/p/<id>                                   (tombstone: the id can never be used again)
POST   /api/v1/f/<code>/commands { commands: [{ id, to, body }] } → { added }   (same id twice is ignored)
POST   /api/v1/f/<code>/ack      { ids }                          → { removed }
```

Errors: `404 not_found` (unknown code; 20 misses an hour lock the address out), `429 rate_limited`,
`413 too_large`, `503 unavailable` (no database), `500 server`. Limits: doc 200 kB, card 16 kB,
data 900 kB, command body 4 kB, 20 commands per post, 400 waiting per family, 8 player rows per
family. A new player is created with `rev: 0`. When a different `device` writes a player, the server
keeps the previous `data` in `prev` (one step back). `at` and `now` are server times: show ages as
`now - at`, never with the device clock.

## 2. Words

- **Linked**: the save has `cloud` (§3). Not linked = today's game, untouched: no network calls.
- **Local player**: played on this device (`cloud.local`). Only this device uploads them.
- **Copy**: a player of the family who plays on another device. Read-only here: it is replaced by
  whatever the server has. Everything that shows other players (casitas, Visitar, the parent area,
  the lighthouse stars) reads copies exactly as it reads local players.
- **Move**: a parent brings a player to this device ("Traer aquí"). The other device's player
  becomes a copy there.

## 3. Saved data (new fields, save version 3)

```ts
interface SaveFile { …; cloud?: CloudState }   // absent = not linked

interface CloudState {
  code: string;                 // the family code, normalized (10 characters)
  local: ProfileId[];           // players played here; every other profile is a copy
  device?: string;              // this device's id for the family: fresh for every link and join, so a
                                // save copied to another device (backup code) never passes for this one
  pending?: ProfileId[];        // listed players whose data has not arrived (keeps their roster place)
  docRev: number;               // revision of the family document last merged
  docBase: string;              // its text (base of the next three-way merge; '' before the first)
  seen: Record<ProfileId, { rev: number; at: Ms; device: string; sum?: string }>;
                                // per player: what the server had; sum = fingerprint of our last upload
  outbox: CloudCommand[];       // messages for copies, until their device confirms them
  removed: ProfileId[];         // players a parent deleted here; the server still has to hear it
  parked: Record<ProfileId, { at: Ms; data: string }>;   // local progress set aside by a move (§5.4)
  lastSyncAt: Ms | null;
  problem: null | 'update' | 'gone';   // 'update': the family uses a newer save version; 'gone': code unknown
}

interface CloudCommand { id: string; to: ProfileId; at: Ms; sent: boolean; body: CommandBody }

interface Profile { …; received: string[] }   // ids of commands already applied to this player (newest last, cap 300;
                                               // ids the server still lists are never dropped to make room: up to 300 + 400)
```

`received` lives in the player on purpose: it travels with the uploaded data, so after a move the
new device knows exactly which messages the data already contains.

`cloud` never leaves the device: the backup code (`exportCode`) leaves it out, and `importCode` /
`resetGame` produce an unlinked save. The migration to version 3 adds `received: []`; loading
validates `cloud` and drops it when it is malformed (the device is then simply not linked; copies
stay as ordinary players, nothing is deleted).

### Text formats (all carry the save version)

- family document: `JSON.stringify({ v, pin, setupDone, options, tasks, coupons, team, feed, order })`
  (`feed` = `family.remote.applied`; `order` = the roster order). `family.remote.lastFetchAt`,
  `settings` and `activeProfile` belong to the device and are never shared.
- player data: `packText(JSON.stringify({ v, profile }))` (the backup-code packer: about 5× smaller).
- player card: `JSON.stringify({ v, name, stage, avatar, outfit, level })`, enough to draw a face
  before the data arrives.
- command body: `JSON.stringify(CommandBody)`.

Reading a text with a **newer** `v` than this build knows: do not use it and do not overwrite it;
set `problem: 'update'` (the UI asks to reopen the game so it updates). Reading an **older** `v`:
run it through the save migrations first.

## 4. One sync round (`src/app/cloud.ts` drives it, `src/core/cloud/` decides)

Rounds run: at launch, when the game comes back to the foreground, when the network returns, every
2 minutes while visible, 3 seconds after an important event (quest done or waiting, day complete,
level up, room changed, a command queued, family settings changed), and when a child opens Visitar.
One round at a time; failures back off (15 s, 1 min, 5 min) and never block play.

1. `GET /f/<code>?doc=<docRev>&have=…` with the revisions in `seen`.
2. For every listed player that is not local and whose revision changed (or is unknown here):
   `GET …/p/<id>`. Also for a local player whose row was written by another device (§5.4). A player
   answered with an OLDER revision than its listing row is an old answer served again by a cache:
   never used (another round).
3. **Pull** (one atomic game action, `cloudPull`): merge the document (§5.1), refresh copies
   (§5.2), handle deleted players (§5.3) and moves (§5.4), apply waiting commands addressed to
   local players (§6), drop outbox entries the server no longer lists. A copy whose row carries this
   device's id is our own claim whose answer never arrived (the app closed between the claim and
   the adopt): it becomes local here, as the adopt would have made it.
4. **Upload** every local player whose fingerprint differs from `seen[id].sum` (or who is not on
   the server yet): `PUT …/p/<id>` with `rev = seen[id].rev` (0 when new). `200` → record the new
   revision and fingerprint (`cloudPushed`). `409` → someone else wrote it: start another round.
5. **Document**: when the family part of the save differs from `docBase`, `PUT …/doc`; on `409`
   merge with the returned text and try again (at most 3 times).
6. **Send** outbox entries not sent yet (`POST …/commands`), mark them sent.
7. **Confirm** (`POST …/ack`) every listed command addressed to a local player that is in that
   player's `received` **and** whose player is uploaded (fingerprint equals `seen.sum`). Never
   confirm before the upload that contains the effect. Also every command addressed to a deleted
   player (a tombstone: nobody can apply it; one posted just after the deletion would wait 60 days).
8. Tell the server about `removed` players (`DELETE …/p/<id>`).

At most 3 rounds in a row; a round that changed nothing ends the chain.

## 5. Rules

### 5.1 The family document: three-way merge

`base` = `docBase`, `mine` = the family part of the save now, `theirs` = the server's text.

- `tasks`, `coupons`: per id. Added on one side → kept. Deleted on one side → deleted (delete
  wins). Changed on one side → that side. Changed on both → theirs.
- `options` (field by field), `pin`, `setupDone`: changed only here → mine; otherwise theirs.
- `team.claimed[player]`, `feed`: union.
- `order`: theirs, then ids only we have, minus deleted players.

The result is written into the save; then `refreshAllLifeQuests` runs so today's lists follow the
tasks. If the result differs from `theirs` it is uploaded in step 5.

### 5.2 Copies

A copy is always: the server's data → day rolled to today → our unconfirmed outbox commands for
that player applied on top (so a parent who approved a task sees it approved at once, even while
the child's device is off). Rolling and overlays on copies emit **no game events** and are never
uploaded. A fresh version from the server replaces the copy completely.

### 5.3 Deleted players

A parent deleting a player (any device): the player leaves this save as today, and its id goes to
`removed` (step 8). Other devices see `deleted: true` in the list and remove the player the same
way, also when it is local there. The confirmation text says it is deleted on every device.

### 5.4 Moves, and never losing progress

- **Bringing a player here** (parent, behind the PIN): fetch the newest data; claim it on the
  server first (`PUT` the same data with this device's id and the fetched revision); only when the
  server said yes does the player become local here. `409` → fetch again and retry. A claim whose
  answer was lost: the row read again carries this device's id and the same data → adopt (only
  right after such a lost answer in the same flow; an old cached row is never trusted). If the app
  closed in between, the next round adopts it (§4 step 3).
- **Seeing that a local player was moved away** (their row has another `device` and a revision we
  did not write): if our player has changes that were never uploaded (fingerprint ≠ `seen.sum`),
  their packed data goes to `parked[id]` first; then the player becomes a copy. If that player was
  being played, the game returns to the title screen and says they now play on another device.
- A row with **our** device id and an unexpected revision is our own upload whose answer got lost:
  take the revision, forget the fingerprint, carry on.
- **Parked progress** is offered to the parent in "Familia y dispositivos": "Usar este avance"
  (brings the player back here with the parked data: claim with `force`, the server keeps the other
  version in `prev`) or "Descartar". Kept 60 days.

### 5.5 Linking

- **Create a family** (`POST /families`): the save gets `cloud` with every current player local;
  the first round uploads the document and the players. The code is shown to the parent.
- **Join with a code**: fetch the list and every player.
  - Server document not empty → it replaces this device's family settings (tasks, premios, options,
    PIN). Exception: "Mis metas" (`source: 'self'`) of players that come along are kept.
  - Server players become copies. A player that exists on both sides with the same id: the server
    version wins and ours is parked, unless both are exactly the same (every join makes a fresh
    device id, so no server row can carry this device's id).
  - Players only this device has stay local and are uploaded. More than the 4 players a family may
    have → refuse (`limit_reached`), change nothing.
  - A player of ours whose id the family once deleted (a tombstone, e.g. this device was unlinked
    and kept playing while a parent deleted the copy elsewhere) keeps playing here under a fresh id:
    the old id can never be uploaded again and the first round would delete the player here. A
    parent can still delete them from any device.
  - Then the parent picks who plays here: bring a player, create a new one, or nobody (a parents'
    device).
- **Unlink this device**: copies are removed, local players stay and keep working offline, `cloud`
  is deleted. The server is not told (another device can still bring those players over). Refused
  while parked progress exists unless the parent chose to discard it (it lives only in `cloud`).
- **Unknown code** (`404 not_found` on a linked device): never unlink by itself. `problem: 'gone'`;
  the parent can upload the family again under a new code or unlink.
- **Delete the family from the cloud**: `DELETE /f/<code>` after a double confirmation, then unlink
  (the same parked-progress rule).

## 6. Commands: acting on a player who lives on another device

When the target is local, actions work as today. When it is a copy, the action is applied to the
copy for display (no events), and a command goes to the outbox. The device that plays the target
applies it for real, with its events (the child sees "¡Te aprobaron…!").

```ts
type CommandBody =
  | { t: 'approve'; quests: QuestId[]; approve: boolean }      // parent: approve / send back
  | { t: 'coupon'; instance: string }                          // parent: premio delivered
  | { t: 'letter'; letter: Letter }                            // parent letter, Cariñito, visit note
  | { t: 'bonus'; stars: number; note?: string }               // parent: bonus stars
  | { t: 'profile'; name?: string; avatar?: AvatarSpec; stage?: ProfileStage }    // parent edits
  | { t: 'study'; packs?: Record<PackId, 'all' | string[]>; sessionsPerDay?: number; questionsPerSession?: number };
                                                               // parent: study plan (the same patch `setStudyPlan` takes);
                                                               // the player's device re-plans today's open study quests
```

- Sender-side effects of sibling actions (the Cariñito daily pair counter, the visit XP and
  counter) always happen on the sender's device; the receiver's device only receives the letter and
  must not re-check the sender's limits.
- Applying is at-most-once: the id is added to the player's `received` whether or not the action
  succeeded (a quest already approved, a premio already delivered are fine). An id the server still
  lists is never forgotten to make room in `received` (else it would be applied again).
- The text sent is the body plus `v` (the save version of the game that wrote it). A body with a
  NEWER `v` may be a kind this build does not know: it is not applied, not confirmed, and sets
  `problem: 'update'`; it waits on the server until this device updates.
- Commands wait on the server up to 60 days; the outbox holds at most 100. Ages that throw something
  away (outbox entries, parked progress) only count while the device clock is within a day of the
  server's `now`: a child setting the date months ahead must not make them expire.

The remote feed (`public/remote/tasks.json`): a task is added once per family (`feed` in the
document); a letter must reach every player once, on whichever device plays them.

## 7. What the player sees (Spanish, short)

- Parent area → **Familia y dispositivos**. Not linked: "Crear código de familia" / "Unirme con un
  código". Linked: the code (big, grouped, with "Copiar"), each player with "Juega aquí" or "Juega
  en otro dispositivo · hace 2 h" and "Traer aquí", "Sincronizar ahora", last sync, parked
  progress, "Desconectar este dispositivo", "Borrar la familia de la nube".
- Title screen on a new device: "Ya tenemos familia" → type the code → who plays here.
- Copies on the title screen are shown smaller ("juega en otro dispositivo"); tapping one offers
  the move behind the PIN.
- Casitas, Visitar and "Su avance" show copies with "Actualizado hace …".
- Quiet status only: a small cloud in the parent area (al día / sin conexión / actualiza Shimu).
  Children never see errors about syncing.

## 8. Privacy and safety

The server holds first names typed in the game, looks and progress, under a random code, in the
family's own Cloudflare account. No e-mail, no location, no free text shared with strangers:
everything stays inside one family. The code is only shown in the parent area and never logged.
Requests are same-origin HTTPS (`connect-src 'self'`). The code travels in the API path
(`/api/v1/f/<code>…`), so it appears in the hosting provider's request logs.

Known gap (not in the cloud files): `public/sw.js` answers every same-origin GET it does not
recognise from Cache Storage (stale-while-revalidate) and stores it. API GETs (the listing, every
player's data, with the code in the URL) must be skipped there (`if (/\/api\//.test(path)) return;`
and drop stored `/api/` entries on 'activate'); `tests/app/sw_api.test.ts` is an expected failure
until then. The client already refuses a player answer older than its listing row.
