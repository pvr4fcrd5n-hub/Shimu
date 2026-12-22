# What to check, and what to skip

One targeted check per real risk. Checks that guard nothing are not caution, they are cost — the
family noticed tests that were unnecessary or could have been simpler.

## The risks, in order

1. A child loses progress (an update, a second tab, a second device).
2. The live site breaks, or something is published by accident.
3. A child gets stuck: a button that cannot be reached, a lesson that cannot be finished.
4. A reward is paid wrong.
5. Something looks off.

Risks 1–2 get real checks every time. Risk 3 gets a scripted play-through of the changed path.
Risks 4–5 get a unit test or the lead's eyes. Nothing else gets a check by default.

## Always, because they are nearly free

```
npm run typecheck && npm test && node tools/validate-content.mjs && npm run build
```
plus the deploy dry-run of the project (`npm run site:check` in Shimu). Run them once on the final
tree, not after every small edit.

## By kind of change

| Change | Check | Skip |
| --- | --- | --- |
| CSS, layout, art, a new model | Pictures at phone and tablet (and a phone held sideways for cards and dialogs); the lead looks. `scripts/fits.mjs` for anything with buttons | Helpers, reviews, the whole play-through set |
| A game rule or number | A unit test of the rule; the pacing simulation if it changes rewards | A reviewer |
| Saved data | A migration, a test with a save written by the released version, and the update rehearsal (old build then new build on the same address, save compared) | Nothing — this is risk 1 |
| The lesson engine, rewards for study | Unit tests + one scripted lesson in the browser | Mutation runs |
| Server, sync, PIN, anything security-shaped | One focused review by an Opus helper + an HTTP check script | A second reviewer |
| Docs, comments, content text | Read it once yourself | Everything else |
| A release | The short list below | Re-reviewing what was reviewed before the merge |

## Release candidate: the short list

1. The always-checks on the clean final tree.
2. A scripted play-through on the production-like local site, phone and tablet: first day of a new
   player, one lesson start to finish, each new thing in this release, the parent area.
3. The update rehearsal from the version that is online now.
4. The lead looks at the pictures of the new things.
5. After publishing: the live build id changed, the health address answers, one real-browser look
   at phone and tablet size.

## A check worth its cost

- It **asserts** the outcome (a number, a state, a visible text); a log line nobody reads is not a
  check.
- It was seen to **fail once** without the fix (switch the fix off, run, switch it back). That one
  run replaces a mutation suite.
- It is a file in the repository (`tools/scenarios/…`), so it runs again for free next release.

## Things that bit us

- **Phone held sideways.** Celebration cards put their buttons below the screen at 844×390; it was
  already online. Measure, do not eyeball: `scripts/fits.mjs` at 844×390, 667×375, 568×320. One
  query serves every screen: `@media (max-height: 500px) and (min-aspect-ratio: 1/1)`. For a whole
  pass, a sweep that opens every screen and lists what is cut off (Shimu:
  `tools/scenarios/screens-sweep.mjs`, run at 844×390 and 667×375, then one contact sheet per size).
- **A sweep without the world cannot see the world.** The sweep runs without 3D, so it proved that
  every button fits and missed that, sideways, the island's own card and dock stood in front of the
  player and the action button pushed the dock off the screen (online for three versions). The
  island's controls get their own check with the real world: every piece on the screen, nothing in
  the player's box, every button 52 px (Shimu: `tools/scenarios/island-hud.mjs`; `HUD_SAFE=1` adds
  a phone's notch and home bar, which take about 47 px at each side and 21 px below).
- **Overflow sideways is not "can be scrolled to".** A button pushed out of its card sat in a box
  that scrolls sideways, so the cut-off list called it reachable. List boxes whose content is wider
  than they are as well, with a short allowlist for the ones meant to scroll (tab strips, shelves).
- **A filter that skips the work.** A name filter must also skip *opening* the screens it leaves
  out; ours photographed the island fifty times and said "ok". If a filtered run is too fast or
  every picture looks alike, open one picture before believing the list.
- **Two copies of a screen at once.** A closing screen stays mounted for its exit animation; code
  that measures "the" element by selector (and feeds a camera or a layout) then sees two and can
  loop until the page freezes. Ignore anything inside the leaving screen.
- **A size rule above the base rule loses.** Same selector, same weight, later wins: a media block
  written above the base rule changes nothing, and half of it may still apply (the properties the
  base rule does not set), which looks like a stretched box. Put size rules after the base rules.
- **A promise without a screen.** For three versions the game's own words sent children to two
  shops that did not exist ("Castor vende papel tapiz y pisos", furniture "con Tito", "Castor puede
  hacer tu casita más grande"): the rules, the numbers and their tests were all in the core, so
  every check was green, and only the debug API ever called the action. No unit test can see a
  missing screen. Two cheap guards: for each core action, search that some screen calls it; and for
  each sentence that sends the player somewhere, walk it by tapping in a scenario that says ok/FAIL
  per step (Shimu: `tools/scenarios/shops-flow.mjs`).
- **One more tab pushed the last one off a phone.** A third tab made "Vender" slide out of view at
  390 px, and the cut-off list calls a strip that scrolls "reachable". Open the picture of the last
  tab on the narrowest phone (360 px too). The tab strip now keeps the chosen tab in view; a strip
  whose tabs must all be seen shares the row instead of scrolling.
- **A button that bobs never "stands still".** Automation waits for an element to stop moving
  before tapping; an arrow that bounces for ever times out silently (the script then photographs
  the first line of a dialogue ten times). Tap those with `force`.
- **Fractions added one by one never reach 1.** Seven rubs of one seventh each made
  0.9999999999999998, so "¡Enjuagar!" never showed. Count whole steps and divide once.
- **A card that opens under a hurried finger.** A reward card slid in while the child was still
  tapping the pet; the next tap hit the card's scrim and closed it unread. A card that opens by
  itself ignores a close for its first 700 ms. Script it: tap once more right as the card appears.
  The pause counts from the first *painted* frame (two `requestAnimationFrame`s after the change), not
  from the line that changed the state: under load the magic words of a potion came up 700 ms late,
  after the pause was over, and a finger still stirring answered one of them.
- **Setting the same mode again restarted the scene.** The covered area changed between two steps, the
  app told the world "brew" once more, and the cauldron forgot it was being stirred: the arrows were
  missing on phone and tablet and there on the phone lying down. Entering a mode twice must do nothing.
- **One pointer event per frame is not enough for a gesture.** A quick finger circle covers half a turn
  between two slow frames and its direction is lost. Read `getCoalescedEvents()`.
- **Only the short name was tested.** A name pill looked fine with four letters and cut twelve on
  a phone. Photograph every text box with the longest value the rules allow, and with the text it
  shows before there is a value.
- **Editing source while a scenario runs** reloads the page under the script (dev server). Edit
  docs and tests meanwhile, or wait.
- **Headless 3D** needs software WebGL (`--use-angle=swiftshader --enable-unsafe-swiftshader`);
  without it the canvas is blank and the page looks "broken".
- **Slow pictures lie about movement.** In a headless browser the game runs at a few frames a second and each
  frame moves the clock at most 0.05 s, so three real seconds are half a second of animation: a picture shows
  things on their way and looks like a bug (or hides one). Move the scene's own clock by hand (call its
  `update(dt, t)` in a loop) and photograph what a child sees after the movement ends.
- **Robots tap too fast.** A double-tap guard (650 ms) ignored scripted taps; wait between taps.
- **Real time in tests.** Day/night and day roll-over need a clock flag (`time=11`), never the
  wall clock; core logic takes its clock and randomness from a context object.
- **Timing checks under load.** A check that waits a fixed time fails when the machine is busy;
  poll for the result for a few seconds instead.
- **A server that keeps old files.** A dev server started without hot reload must be restarted
  after edits, or the check runs old code and "passes".
- **Killing `npx …` leaves its child running.** Stop servers by the real process id, and only the
  ones you started.
- **Second tab.** The newest tab plays; an older one stops writing. "First tab wins" locks a child
  out when an old tab sleeps in the background.
- **A debugger on the service workers changes how they are swapped.** A browser-automation library
  keeps a DevTools session on every service worker. With one attached, Chromium stops an old worker
  that has to make way for a new one even while it is answering a page load, and the load never
  finishes: "the game hangs without network right after an update". A device has no such session
  and finishes the answer first (same state both ways: 3 of 3 loads opened without the session,
  0 of 2 with it). So measure worker updates and loads without network in a browser driven without
  a session on the workers: open pages through its HTTP endpoint (`/json/new`), put a session on
  the page only. In Shimu that is `tools/raw-browser.cjs`; `tools/offline-reload-check.cjs` runs the
  reload right after an update, `tools/update-rehearsal.cjs` uses it for its last act. The test build
  of Chromium also postpones a page's update check until its tab closes unless it is started with
  `--disable-field-trial-config` (the library passes that flag; a hand-started browser must too).
- **Update letters and caches.** After a release, check the page from a browser that had the old
  version (service worker), not only a fresh one.
- **The device nobody here has.** A build target turns newer syntax into older one, but not the inside of
  a search pattern: one look-behind `(?<!…)` in the first file and Safari before 16.4 loads nothing at all,
  while every check in Chromium is green. Two cheap nets: a test that reads the sources for what came after
  the oldest browser promised, and a play-through with those things taken away before the page starts
  (`tools/play.mjs … --old` in Shimu: it also blanks the CSS functions that browser does not know, so the
  fallbacks are seen). A line of CSS with a `var()` and a function the browser does not know loses the whole
  property, not only that line: the fallback goes in `@supports not (…)`, never in the line before.
- **A script for the built site** cannot use what the site's security rule refuses: `waitForFunction` with a
  text becomes `eval` in the page. Ask from outside with `evaluate`, again and again.
