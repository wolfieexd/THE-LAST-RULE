# THE LAST RULE · NO MERCY

## Final production release audit

This report covers the earlier build. See the subsequent [camera revision](CAMERA.md) and [pacing, equipment and memory checks](FOLLOW_UP.md) for updated results.

**Scope** — Existing browser game on Windows, local production assets and real loopback WebSocket clients. This report records the release audit after the gameplay camera revision. Earlier reports describe older builds.

## Findings and disposition

P0 denotes a release blocker, P1 a serious gameplay issue and P2 a presentation issue. No reproducible P0 was found in the completed local functional checks. Changes were limited to the following defects, associated tests and documentation. No edits were made to damage values, weapon prices, progression, characters, maps, round durations or rewards.

| Priority | Confirmed behavior and reproduction | Fix and retest |
| --- | --- | --- |
| P1 · Pointer lock | In src/camera.js, reset a locked view, advance two seconds without movement, then send a 240-unit first flick. The stale first-event flag discarded it and yaw remained 0. | The guard for large first events expires in 100 ms. Capture-frame and extreme-warp checks remain. The delayed flick now produces −0.36 radians at 30, 60 and 120 simulated FPS. |
| P1 · Combat targeting | In src/main.js, face a fighter at (0, −1.5) across a board at z = −0.75 with a reachable fighter at (2, 0). Assist selected the occluded fighter. Hit resolution correctly stopped the punch at cover. | The shared selector in src/combat.js checks the same board obstruction as the contact resolver, excludes held fighters and skips ineligible grab targets. Tests hit the exposed fighter for 5 damage and leave the covered fighter at 100 HP. Breaking the board makes the nearer target eligible. |
| P1 · Bot shove | In src/sim.js, put an unrelated fighter and a captive 1.04 units from the holder on perpendicular axes. The earlier slot redirected the shove toward −Z even though the captive was on +X. The bot also requested another grab. | Grip steering now uses the actual captive relative to the zone and returns a movement-only command while holding. The same fixture returns +X with no attack or dodge. |
| P2 · Results | A guest surviving one round saw “1 rounds”. The summary also always used plural KOs and standings always used singular KO. | Corrected the count labels in src/ui.js. The final Quick Play check asserts the singular round and captures the results. |

The first three fixes have reproducible cases in [release-defects.test.mjs](tests/release-defects.test.mjs). The previous fixed-facing win planner no longer reached its victory condition in the original search window. The revised test uses Q/F and camera-relative WASD to track opponents. A separate simulation produces inputs, then Chrome plays the match through normal keyboard events with position checks. It does not write the live player's health, match outcome or rewards.

## Implementation inventory

| Area | Files and release behavior |
| --- | --- |
| Boot and delivery | index.html and src/main.js initialize a guest profile, settings, scene, controls and a single animation loop. Vite 7.3.8 builds relative assets, two bundled font families and license files. Node 22.14.0 and ws 8.23.4 serve dist and /match. package.json, package-lock.json, vite.config.js, Dockerfile, ignore files and the deployment notes were inspected. |
| Camera and movement | src/camera.js handles lock transitions, independent look axes, normalized camera-relative input, obstruction tests and interpolated render poses. src/rig.js controls the boom, shoulder offset, collision correction, reduced motion and combat framing. src/view.js handles Three.js 0.180.0 rendering, actor reuse and scene transitions. |
| Match and rules | src/gameplay.js, src/sim.js and src/combat.js drive 60 Hz movement, attacks, stamina, guard, escape, knockback, panels, bot decisions, lever timing, ring movement, eliminations and victory. Solo pause freezes simulation. An online room continues on the server when a client opens its menu. |
| World and effects | src/arena.js, parts.js and surfaces.js build the compound. src/model.js and fall.js drive the contestants and visual collapses. src/impacts.js pools dust, optional blood and decals. src/sound.js synthesizes effects and uses installed English speech if available. |
| Menus and progression | src/ui.js, hub.js, style.css, hub.css and practice.js cover the hub, editor, gear, tutorial, options, HUD, watching and results. src/progress.js validates names and appearance, tracks level, local receipts, awards, challenges and inventory. |
| Online play | server.mjs owns lobby slots, ranked pairing, movement input bounds, combat, final standings, online reward calculation and SQLite lockers. Server snapshots run at 20 Hz. Ranked weapon loans are intentional. Solo ownership does not confer private-room gear. The deployment model uses one process with in-memory rooms and a persistent data directory. |
| Test scope | Reviewed project source, tests, scripts, configuration, local asset contents and project documentation. Generated bundles were exercised in browsers. Dependency internals, user databases and unrelated historical recordings were outside source review. |

## Verification

### Simulation and timing

- **59 automated tests passed with zero failures.** They include edge and cover hits, frame windows, cooldowns, diagonal motion, dodge, stamina, protected phases, bot routing, ragdoll joints, all-out sirens, simultaneous total knockouts, ranked disconnects, save validation and receipts. See [TAP output](out/release-unit.txt).
- **60/60 post-fix seeded matches passed** across 20 distinct seeds per tier. All 540,698 checked ticks respected finite fighter states, valid zone radii and destinations inside the arena, grip consistency, no revival of previous eliminations and normal equipment. The 240-second watchdog never fired. Each match had seven elimination events, one live winner, one win event, matching first place and a frozen final tick. 59 matches reached a duel. One resolved before a duel was needed. See [match records](out/release-seeds.json).
- **171 breaks passed** with exactly 420 recovery ticks followed by 180 warning ticks. Protected checks found no attack, throwing or hold state. Tests also cover an immediate sole-survivor win, the two-person transition, locked rechecks, bot repositioning and lever use. The 60 runs recorded 138 rewrites.
- [Chrome pacing check](out/release-pacing.txt) on seed 14 showed Bolt and Ion eliminated, River at 24 HP, movement without damage and the next ring revealed during warning. After separate pauses, 200 ms consumed exactly 12 ticks in each phase, from 321 to 309 and from 152 to 140. The rest of each pause consumed none. [Recording](out/Round-transition.webm).
- **Pacing risk.** The 60 post-fix matches averaged 147.19 seconds, range 113.98–181.07. Only 31/60 fell within the earlier 90–150 second goal, compared with 34/60 before the fixes. First punch or grab occurred within 1.47 simulated seconds after the countdown. The watchdog and timer checks passed. Longer bouts remain a balance risk. Keep the protected breaks intact during future tuning.

### Guest browser journeys and persistence

- **Quick Play passed** on seed 14 in an isolated guest profile. The player survived the Yard, fought, was eliminated in the Crush and watched The Last Stand. The results listed eight placements. The guest earned 100 XP and 47 credits. Rematch restored eight living fighters without duplicating settlement. Credit balance survived refresh. [Result](out/release-quick-result.jpg) · [trace](out/release-quick.json).
- **Victory and shop passed** on seed 229. River finished first in 132 seconds with four KOs and 276 damage, earning 255 XP and 86 credits. The player bought and equipped a 40-credit club, refreshed, then finished eighth in the next match. The resulting career had 325 XP and 86 credits. Arena Athlete was purchased for 35 credits and equipped. The saved outfit, presentation and hair color survived refresh. A third finish returned to an eight-person rematch. [Victory](out/hub-finish.jpg) · [trace](out/release-win.txt).
- **Names, builds and costumes passed.** Standard, Stocky and Lean each survived an editor save and reload in Chrome. [Build checks](out/release-wardrobe.txt). The test suite accepts valid Unicode names and rejects markup, invalid lengths and reserved names. Chrome exercised all three presentations × eight costume families with an isolated unlocked profile, zoom, rotation, equip, unequip, save and resize. Unit checks compare identical combat states under all 24 looks. This does not cover every accessory pairing and animation frame.
- Chrome exercised Quick Play, Create & play, combat practice, settings, help, progression, statistics, wardrobe, store catalog selections, loadout, private room, fullscreen, pause and return to hub. Practice paid no rewards. The SQLite test starts an isolated server, rejects forged funds and unowned equipment, charges once for duplicate purchase requests and persists owned gear through restart. [Wardrobe](out/wardrobe-catalog.jpg) · [online store](out/wardrobe-online.jpg).

### Camera and watching

Chrome exercised native lock, release, reacquisition, switching tabs, focus events, free cursor fallback inside a restricted iframe, small motions, rapid reversals, a full orbit, camera-relative movement, strafing, running a circle, dash, airborne shove and landing, rotating attacks, scroll limits, reset and saved sensitivity. The fence sample reached a radius of 18.85 m. The browser's 240-unit sweep gave −0.360 radians at each of 30, 60 and 120 simulated FPS. The numerical tests also cover narrow lanes, steep pitch and combat targeting. Spectator Next and Previous changed the followed fighter and returned to the first subject. [Camera trace](out/release-camera.txt) · [orbit trace](out/release-orbit.txt) · [spectating](out/watch.jpg).

### Weapon and bot balance

The contact tests check damage, range, stamina, exact windup, knockback, recovery, shield direction and grab counters. A separate experiment rotated each kit across all eight bot slots for each of 20 seeds at the same difficulty. All 80 matches completed. Each kit had two bots per match. [Rotated loadout results](out/release-weapons.json).

| Kit | Starts | Wins | Credited KOs | Damage | Defenses |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fists | 160 | 26 | 155 | 17,631 | 646 |
| Club | 160 | 12 | 116 | 17,293 | 584 |
| Shield | 160 | 16 | 130 | 12,722 | 2,130 |
| Baton | 160 | 26 | 149 | 18,371 | 645 |

The club had fewer bot wins than fists or baton. Shield users recorded substantially more defenses. This sample combines positioning, bot tactics and survival mechanics. It does not establish equivalent human win rates. No weapon statistics were adjusted. Validate the club with experienced players before balance changes.


### Consecutive rematches and rendering

**Passed 10 consecutive rematches** after the opening Quick Play match in one Chrome tab at 960 × 600 on Low. No page reload between games. All 11 seeds were distinct. Each start had eight contestants, 100 HP and no stale spectator panel. Every finish had eight rows and one additional receipt. Cumulative totals reached 770 XP and 440 credits. There were no page errors, HTTP errors or WebGL context losses. [Per-match measurements](out/release-rematches.json).

| Measurement | Observations |
| --- | --- |
| Chrome JavaScript heap after forced GC | 11.72 to 12.64 MiB, last two readings equal at reported precision |
| DOM and events | 356–370 nodes, 35 listeners throughout |
| Renderer counters | 252 to 323 geometries, stable for the last three games. 44 to 53 textures, stable from game two. 133–201 calls at the sampled frames. |
| Native frame samples by game, FPS | 64.7, 68.1, 81.3, 90.0, 86.9, 85.5, 76.4, 90.0, 82.7, 69.1, 67.2 |

The harness advances full matches with synthetic 250 ms frames, hence the “4 FPS” overlay in the recorded render strings. The separate FPS column measures short native animation-frame windows at spawn, up to 42 intervals each, while other checks were running. Neither elapsed real match time nor GPU memory can be inferred from those counters. There was no sustained frame collapse. The retained heap grew by 0.92 MiB. This limited sample cannot rule out a slow leak. Repeat with a longer soak and heap snapshots if growth continues.

### Production build and browser matrix

**Build passed.** The final Vite run took 3.96 s. The server returned ok on /health and referenced index-CJLWyG_X.js (621.96 kB, gzip 178.55 kB) and index-D0AMNBUw.css (19.02 kB, gzip 5.92 kB). Package lock version 3. [Build log](out/release-build.txt). Gameplay fixes were in place for the rematch, room, win and camera runs. The last client edit only corrected singular and plural result text. The final bundle was retested with the guest journey, browser matrix, effects and graphics checks.

All three browsers passed settings persistence, help, solo pause/resume, movement, dodge, attack input, elimination, watching through the final, results, an eight-player rematch and return to the hub. An initial Edge navigation exceeded the 30-second timeout with other test processes active. The sequential rerun passed without a timeout increase. The frame samples below use real animation frames during play at a 1366 × 768 viewport. Full solo journeys also use accelerated frame advancement to reach later stages. [Browser log](out/release-browsers.txt) · [Chrome graphics log](out/release-profile.txt).

| Browser and preset | Sample | FPS | 95th percentile frame interval |
| --- | ---: | ---: | ---: |
| Chrome Low | 5.2 s | 120.2 | 8.5 ms |
| Edge Medium | 5.2 s | 104.0 | 16.7 ms |
| Firefox High | 5.2 s | 58.6 | 25.0 ms |
| Chrome Medium | 4.2 s | 92.8 | 16.8 ms |
| Chrome Low | 4.2 s | 120.0 | 8.5 ms |
| Chrome High | 4.2 s | 79.1 | 17.1 ms |
| Chrome Medium repeat | 4.2 s | 86.0 | 16.8 ms |

Chrome reported Intel UHD Graphics via ANGLE and Direct3D 11. Low used a 928-pixel drawing width, Medium and High 1366. All four Chrome quality passes retained the WebGL context. These are short local samples on one Windows computer. Differences in quality levels, browser and test conditions preclude a direct browser ranking. Safari, mobile browsers and low-end devices were not tested.

### Assets, audio and accessibility

Two fresh Chrome profiles reached Quick Play availability in 923 and 877 ms over loopback. The page, JavaScript, CSS and requested WOFF2 fonts all returned HTTP 200. The Web Audio context was running. At volume 64, master gain measured 0.448 and the analyser peak was 0.1533. At zero volume the signal was zero. With blood intensity set to 80%, the maximum observed counts were 24 droplets and 16 decals. With blood disabled, both stayed at zero and the intensity control was disabled. [Effects and asset evidence](out/release-effects.json).

The check exercised reduced-motion preferences, settings control labels and visible announcement text with speech off. Keyboard combat alternatives, sensitivity settings and fullscreen were exercised separately. Physical speaker output, installed speech voices, screen-reader traversal, every contrast state and formal accessibility conformance remain unverified.

### Rooms and public access

Two browser clients joined the same local server match on seed 1057619117. Both clocks read 42 seconds at the sample. The eliminated client sent no further gameplay inputs during the spectator check. Both clients reached results and entered rematch seed 1508388540 together. [Room log](out/release-room.txt). This covers local sockets, with no WAN latency or service load testing.

**Public signed-out check unavailable.** No exact deployed URL was identified in the project, deployment notes, local environment settings or repository metadata. The verified endpoint is [local only](http://127.0.0.1:4173/). Fresh guest contexts required no login, payment or installation to play. Public hosting, TLS, caching and WebSocket proxy behavior are unverified. No deployment was made.

## Reproduction

From the project directory, use Node 22.14 or compatible, installed Chrome and Edge, and the Playwright Firefox binary. Install locked dependencies with `npm.cmd ci` on a clean copy. Run the following in PowerShell.

```powershell
npm.cmd test
node tests/release-seeds.mjs
node tests/release-weapons.mjs
npm.cmd run build
npm.cmd start
```

Keep that local server running on port 4173. In a second terminal, run these checks sequentially. They use fresh browser contexts and write evidence under out. Room checks can create test guests in the local server database. Use a disposable local server for repeats.

```powershell
npm.cmd run browser
foreach ($check in 'release-quick','win','pacing','camera-play','camera-tabs','orbit','hub','fullscreen','tutorial','wardrobe','locker','room','release-rematches','release-effects','profile') {
  node "tests/$check.mjs"
  if ($LASTEXITCODE -ne 0) { throw "Failed $check" }
}
```

## Decision

**Local release candidate passed the tested functional gates. Public release remains unverified.** All three reproduced P1 defects and the P2 result text issue have fixes and regression coverage. No confirmed P0 or unresolved reproducible P1 remains in this sample. Priorities before a public launch are to verify the exact hosted URL with a clean guest, repeat the memory soak on target devices, and playtest longer rounds and club effectiveness. The local solo profile remains editable by its owner. Competitive progression depends on the authoritative server and persistent storage.

