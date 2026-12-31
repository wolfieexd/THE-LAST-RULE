# The Last Rule · No Mercy

See [the subsequent gameplay camera update](CAMERA.md) for the current input calibration, camera rig, browser recordings and tests. The camera values, timings and test counts below describe the previous build.

## Production audit and verification

**Verdict — local release candidate.** The existing solo game, same-server rooms and ranked queues run on this Windows host. A complete browser playthrough, rematches and independent room clients were exercised. Public service capacity, account recovery, an internet deployment and Safari remain unverified. No live services or user databases are included in the deliverables.

## Inventory and execution path

| System | Implementation and scope |
| --- | --- |
| Boot | index.html loads src/main.js. Vite 7 bundles the local fonts, styles, simulation and Three.js 0.180 renderer. A device profile, legacy stats, preferences and a rating cache are normalized before showing a live 3D preview. package.json and package-lock.json pin the installed dependency graph. |
| Menus | src/hub.js, src/ui.js, src/hub.css and src/style.css provide Quick Play, editor, wardrobe, practice, equipment, progression, statistics, settings, help, private and ranked rooms, pause, spectator controls and results. src/practice.js drives six lessons. |
| Match | src/main.js owns lobby, solo pause, countdown, results and rematch. src/sim.js owns a single 60 Hz world. The initial countdown uses negative ticks. A siren resolves on the active tick, then advances through protected recovery and warning. The next arena is The Crush, a tiebreak, a recheck or The Last Stand. One living contestant wins immediately. See RULE_ENGINE.md. |
| Controls and contact | src/camera.js tracks pointer deltas, clamped pitch, yaw and camera-relative intent. src/combat.js resolves stamina, attack windup and recovery, contact arcs, cover, dodges, grabs, throw impulses, shield bracing, knockouts, perimeter breaks and falls. Weapons remain fists, club, shield and baton. There is no universal parry binding. |
| Presentation | src/model.js builds jointed block characters. src/arena.js, parts.js and surfaces.js build the industrial yard, lighting, surfaces and panels. src/fall.js handles visual collapses after elimination. src/impacts.js drives dust, optional blood and marks. src/sound.js produces effects and announcements. The HUD also displays captions. No external model or music download is required. |
| Progress | src/progress.js validates names, looks, credits, XP, ownership, unlocks, statistics, receipts and repeatable goals. A solo guest can play immediately. Practice is excluded from settlement. See PROGRESSION.md for award values. |
| Network | server.mjs serves dist and /match using Node, ws and SQLite. Input is bounded and expires. The server runs combat, zone checks and winner selection, and publishes snapshots at 20 Hz. It owns match rewards, online equipment and ranked records. Bots replace disconnected players. A static host alone supports solo. |
| Release | npm scripts build with Vite and run Node and Playwright tests. Dockerfile and DEPLOYMENT.md describe the single-instance service. Local runtime used Node 22.14. SQLite emitted its experimental API warning. Docker and external HTTPS/WSS were outside the verified environment. |

## Priorities, findings and reproduction

The following procedures describe the earlier behavior or the gap and what to check on this build. Source paths without a directory are under src except server.mjs.

| Priority | Finding and procedure | Change or current result |
| --- | --- | --- |
| P0 | **Loadout trust.** In a disposable room, request a known locked weapon with an empty inventory. Previously an allowed kit ID sufficed. Try supplying credits and cosmetic IDs as well. See server.mjs and progress.js. | Private equipment now comes from server-owned slots. Online purchases use catalog prices and level gates. Ranked weapon loans remain deliberate. tests/locker.test.mjs exercises a new account and a funded SQLite fixture, double purchase, two restarts and forged equipment. |
| P0 | **Saved settings and rank.** In an isolated profile, give saved quality an invalid index or put text in a numeric ranked value, then reload and open Statistics. main.js previously forwarded raw settings and cached rank fields into rendering and UI. | Quality falls back to Medium, numeric settings are bounded and cached rating fields must be integers. The risk was identified by source review. No remote compromise was observed. |
| P0 | **Mixed client and server versions.** Connect the upgraded renderer to a server whose look has no hairColor. A ranked run raised an undefined color lookup during character creation. See model.js and progress.js. | Normalize the look before constructing the rig. Rejoined a legacy private room and checked the HUD and movement with tests/locker.mjs --legacy. Use matching builds for online inventory. |
| P0 | **Camera and survival.** Move against an outer rail, turn with and without capture, pause in recovery, then resume. See main.js, camera.js, view.js, gameplay.js, sim.js. | The existing pixel-based camera and fixed-step clock passed regression testing. Kept the independent 0.35× defaults, 0.10–1.50× limits, −30° to +65° clamp, roughly 120 ms response, wheel limits, collision fade and first-delta rejection. Mouse displacement is applied once. No new sensitivity multiplier or round timer was needed. |
| P0 | **Contact integrity.** Test a punch against cover, chain attacks, break a grab with Space, dodge, shove through rails and resolve simultaneous falls. See combat.js, sim.js and fall.js. | The contact and fall suites cover these mechanics. Existing damage and balance values were retained. Simultaneous voided outs also clear their highlight and killer fields. No general guarantee against all animation intersections follows from these tests. |
| P1 | **Creator limits.** Open Character on a fresh profile. Hair and hats previously shared a selection, there was no presentation control or zoom. See hub.js, main.js, progress.js, model.js. | Three presentations are independent of build, face, hair, color, eyes, headwear and shoes. The editor and wardrobe share the in-game model. Drag, rotate and zoom work. Legacy hair choices migrate. Saved names are normalized, validated and escaped or assigned as text. |
| P1 | **Costume and layout.** Cycle all wardrobe options, then resize the editor to 600×820. Initial screenshots revealed sleeve overlap and clipped preview framing. See model.js, view.js and hub.css. | Corrected sleeve geometry and portrait framing. Three free looks and five level-gated designs support preview, purchase, equip and return to bomber. The model cache skips repeated serialization for unchanged local looks. Network snapshots with equivalent appearances reuse the existing mesh. |
| P2 | **Spectator input.** Lose a room match, hold attack and change targets while counting outgoing input packets. The client used to send empty input and the server still accepted packets for dead players. See main.js and server.mjs. | Client transmission now stops and the server rejects actions from eliminated slots. Previous, Next, Tab, Shift+Tab and arrows cycle live contestants. Solo offers immediate rematch. Hub exits watching. The duel camera frames the other contender when following a finalist. |
| P2–P3 | **Attribution and history.** Finish a match with more events than the short effects queue could retain. See combat.js, sim.js, ui.js, hub.js. | A skippable recap identifies cause and credited opponent. The result timeline retains eliminations, selected shoves, rewrites, genuine late saves, the duel and winner. These are simulation events. No reconstructed killcam is presented. |
| P3 | **Rivals and tactics.** Repeat a seeded match and inspect fighters, followed by Statistics. See sim.js, progress.js and hub.js. | Seven styles vary pressure, threat selection, evasion and lever use within ordinary movement and stamina limits. Career records track last victor, last credited eliminator, rival defeats, streaks and comeback wins. Same-name rivals can be ambiguous. No outcomes are scripted. |
| P4 | **Arena and goals.** Compare Yard seeds 8 and 9 at 16 and 20 seconds, then finish a match twice using the same receipt. See sim.js, arena.js, sound.js and progress.js. | On eligible seeds, striped interior rails warn for four seconds, then open lanes without damage. Existing ring destinations and breakable rails remain. Six active-match badges track skill without bonus currency. Duplicate settlement and practice yield no second reward. |
| P5 | **Readability and access.** Resize the editor, use the keyboard and turn blood and camera shake off. See hub.js, hub.css, ui.js and main.js. | Labeled controls, focus outlines, a scrolling editor, captions, text and numbers alongside color, combat status, spectator health and explicit inside/outside feedback. This is a desktop input game. Touch-only play and full accessibility conformance are unverified. |

## Verification record

Use Node 22.14 or newer. From the project root run `npm.cmd ci`, `npm.cmd run build` and `npm.cmd start`. Run checks from a second terminal. Browser fixtures expect the local port 4173, installed Chrome and Edge, and the Playwright Firefox and recording packages. For private and ranked tests prefer a separate local server with its own GAME_DATA and set GAME_URL to its address. Some scripts use an accelerated animation clock to exercise complete games without skipping simulation steps. Performance sampling uses a real clock.

| Check | Procedure and observation |
| --- | --- |
| Build and automated tests | Vite production build passed. `npm.cmd test` passed 48 tests with zero failures, including cover, attack frames, stamina, guard, directional grabs, regrab immunity, simultaneous outcomes, rail impacts, ragdoll joints, camera, match phases, saved rewards and room authority. |
| Guest acceptance | `node tests/win.mjs` used a separate planner to choose a winning seed and send game inputs in Chrome. River chose the feminine preset and Street Fighter. Seed 133 reached The Yard, recovery, warning, The Crush and The Last Stand. The win took 136 simulated seconds with five KOs, 326 damage, 256 XP and 86 credits. A 40-credit club was bought and equipped before reload. After the following loss the career showed 326 XP and 86 credits. Arena Athlete cost 35. Its equipped state, preset and hair color survived refresh. A third finish and rematch returned eight living contestants. The test measures a reproducible input route. |
| First launch and menu paths | `node tests/tutorial.mjs` passed training, exit and restart, movement, attack, grab, dodge, siren, guest skip, menu routes, renamed guest, refresh, settings, blood off, 1024×600 and zoom extremes. `node tests/fullscreen.mjs` passed fullscreen from the hub and game, locked shortcut, external exit, pause and resume. |
| Creator and store | `node tests/wardrobe.mjs` passed all 24 presentation × costume combinations using an isolated unlocked profile, free equip and reset, zoom, guest save, resize and catalog. tests/upgrade.test.mjs compares identical fighter inputs across the 24 looks. `node tests/locker.mjs` checked every online catalog item, all costume preview buttons, rotation and zoom controls, solo navigation and entry into a real private room. A funded test database was used only for the authoritative purchase regression. |
| Camera | `node tests/hub.mjs` exercised Chrome pointer lock, movement, boundary orbit, release and recapture, separate settings and inverted look. `node tests/orbit.mjs` used a sandbox without lock. A 240-pixel sweep gave approximately −0.303 radians at simulated 30, 60 and 120 FPS. Rematch pose comparison changed 11 of 16,104 sampled pixels. These are synthetic mouse events and browser capture checks on one machine. |
| Phase boundaries | `node tests/pacing.mjs` used seed 14 to reach a siren that eliminates Bolt while River survives. The old seed 7 produces different eliminations after bot changes. Chrome displayed the seven-second countdown, movement with unchanged HP, a frozen pause and 12 ticks consumed in 200 ms after resume. The three-second warning preceded a full Crush clock. Exact 420 and 180 tick boundaries, bot movement, blocked interactions and instant sole-survivor results are tested in the Node suite. |
| Watching and highlights | `node tests/orbit.mjs` moved forward and back to Flint after elimination. Tab switching was exercised during browser matches. `node tests/room.mjs` confirmed the eliminated participant's input count stayed fixed while pressing attack and Tab. tests/upgrade.test.mjs verifies the credited elimination log after effect expiry, the shove cap, last-second entry, lever, duel and victory. |
| Multiplayer | Two local Chrome contexts shared a private seed, matching standings and a new rematch seed. `node tests/ranked.mjs` on the matching upgraded QA server produced synchronized clocks, identical standings and 1,016 / 984 ratings, then requeued. An initial request during asset replacement failed, and a run on the previous server exposed the missing color field described above. Both scenarios were retested. This verifies local sockets with two independent browser clients. Internet latency and eight physical players remain untested. |
| Recovery from bad state | tests/ratings.test.mjs and tests/locker.test.mjs cover malformed names, duplicate sessions, fabricated stats and gear, ranked disconnect penalties, rejection of unaffordable purchases, one debit, persisted equipment and recovery across restarts. |

## Pacing and balance

`node tests/tiers.mjs` completed 60 of 60 seeded bot matches. Each row uses the same 20 seed values with a different difficulty or loadout. Contender includes a club and shield fixture. Unit tests also replay the same inputs deterministically.

| Tier | Mean seconds | Range in seconds | Within 90–150 seconds |
| --- | ---: | ---: | ---: |
| Rookie | 142.35 | 80.72–175.07 | 11/20 |
| Contender | 136.53 | 100.00–164.13 | 13/20 |
| Veteran | 148.82 | 112.38–182.00 | 10/20 |

**Open balance issue.** Only 34/60 of the tier fixtures met the target. Do not infer a population win rate or a pacing guarantee from these samples. Keep the mandatory protected breaks. Compare recheck frequency and time spent in tiebreaks across human matches before changing clocks or weapon values.

Separately, `node tests/bench.mjs 20` ran the default simulation on those seeds in 3.08 seconds of wall time including process startup, with zero timeouts. All 20 reached a duel, 18 finished inside the target and the mean duration was 129.76 seconds. First punch or grab occurred 0.55–1.38 seconds after the active clock started. There were 712 shoves, 45 lever activations and six winning slots across this sample.

## Browser performance

`npm.cmd run browser` exercised settings persistence, help, pause, live movement and attack, then accelerated a seeded full game, a rematch, two results and return to the hub on each browser. The short real-time requestAnimationFrame samples below use a 1366×768 viewport. Presets differ between browsers, so rows cannot isolate browser performance.

| Browser and preset | FPS | 95th percentile frame time |
| --- | ---: | ---: |
| Chrome Low | 120.1 | 8.4 ms |
| Edge Medium | 109.1 | 16.6 ms |
| Firefox High | 54.1 | 25.0 ms |

`node tests/profile.mjs` used Chrome with Intel UHD Graphics via ANGLE Direct3D 11. Four real-time passes of about 4.2 seconds each produced the following samples. Draw counters are individual HUD readings. The counters vary with visible objects and preset transitions.

| Preset in run order | FPS | p95 ms | Calls | Triangles | JS heap MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Medium | 109.9 | 16.7 | 78 | 29,632 | 41 |
| Low | 116.5 | 8.6 | 313 | 115,182 | 36 |
| High | 72.8 | 24.9 | 322 | 111,604 | 40 |
| Medium again | 95.4 | 16.8 | 323 | 115,390 | 41 |

The WebGL context survived all four passes. Texture counts ranged from 49 to 51 and geometry counts from 287 to 293. Low rendered at 928 pixels wide. These samples do not establish long-run memory stability. Chrome reached the guest hub in 4.21 seconds in one wardrobe test including navigation, compilation and concurrent QA activity. The production build is about 695 kB before compression, with 175.88 kB gzipped JavaScript and 5.72 kB gzipped CSS. Direct GPU shader timings, individual animation costs and particle-only timing were not measured. Firefox High missed 60 FPS on this machine. Try Medium or Low when frame time matters.

## Release limits

- Solo storage can be edited or erased. Clearing site data loses the anonymous online credential. No real-money currency or independent account recovery is provided. The online locker starts separately because device credits cannot establish ownership.
- The UI paths above were exercised across successive builds. The browser matrix preceded the last store label, preview and focus refinements. No claim of exhaustive button permutations, every hair and accessory pairing, or every movement pose is intended.
- Safari, multiple physical mice, prolonged memory soak, concurrent room load, Docker startup and public hosting remain unverified. Before public launch, test the real HTTPS and WSS endpoint, persistent data volume, backup restoration and abuse controls. Keep the single-instance in-memory room model in mind.

## Actual build captures

[Character editor](out/wardrobe-1-champion.jpg) · [Wardrobe](out/wardrobe-catalog.jpg) · [Portrait layout](out/wardrobe-portrait.jpg) · [Online equipment](out/wardrobe-online.jpg) · [Spectating](out/watch.jpg) · [Warning](out/pace-warning.jpg) · [Victory timeline](out/hub-timeline.jpg) · [Recorded recovery and warning](out/Round-transition.webm)
