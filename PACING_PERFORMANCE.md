# THE LAST RULE · NO MERCY — Pacing, Firefox and rematch stability

Competition build `index-COg1TUyU.js`. Static client tested locally. The [earlier audit](DEEP_CORE_AUDIT.md) covers a different build. The revised bundle's SHA-256 is `109FAE39AFBDCDD4E28A41D3FC6A2BEBBAF144FECFD05B2DB3406D565A44BAEC`.

## Match timing

| Seed set | Mean after countdown | Longest after countdown | Longest with entry | At least 150 s including entry |
| --- | ---: | ---: | ---: | ---: |
| Previous 120 | 145.29 s | 182 s | 185 s | 55 |
| Same 120, revised | 121.67 s | 144 s | 147 s | 0 |
| Expanded 240, revised | 121.82 s | 144 s | 147 s | 0 |

The original audit counted from zero, with 55 of 120 strictly over 150 seconds. For all 120 paired cases the seed, difficulty, equipment and first-action time matched. The expanded run had 80 matches at each difficulty. One ended in 89.95 seconds after countdown. All 240 finished with one survivor, one victory event and a consistent ranking. 228 reached a duel. All 7,822 route checks passed with at least 522 ticks to spare. All 717 protected breaks lasted 420 recovery and 180 warning ticks. [Previous data](out/deep-seeds.json) · [Revised data](out/pacing-seeds.json) · [Timing tests](tests/limits.test.mjs)

The Yard remains 46 s. The Crush runs 22 s, Last Stand 21 s and overtime 8 s. All three normal rounds still have a lever window and a five-second zone lock. The clock changes also shorten the time available for repositioning while the ring moves. No new combat rules, stat, stamina, kit, movement, AI or save changes were made.

The normal long path uses 46 + 10 + 22 + 10 + 8 + 10 + 21 = 127 seconds after countdown. One 7 s recheck plus its 10 s break brings it to 144. A repeat miss or simultaneous knockout gets an extra round only when the full interval and any required duel fit inside 146 s from zero. Otherwise the existing center-first tiebreak decides on the check tick. No running round is truncated. Tests exercise the last possible overtime ending at 149 s with the entry countdown, and a trade one tick too late for that retry. Pauses, permission prompts and time suspended by the OS are outside the simulation clock. Very slow frames can still stretch wall time because the fixed-step accumulator accepts up to 250 ms per frame.

## Firefox rendering

The renderer retains vertex indices through opaque batching and indexes shared rounded shapes once. Static scenery keeps its local transforms, with gates and moving objects updated normally. Drawing expensive opaque ground layers behind foreground geometry allows depth rejection. HUD nodes avoid redundant visibility and phase writes. Cached shape buffers survive actor replacement. Resolution, antialiasing, shadows, lights, textures, character design, animation and effects use the same settings. [Geometry regression test](tests/geometry.test.mjs)

Firefox 162.0.1, headless, 1366 × 768 Medium, seed 7. Three live 4.3 s movement and attack samples averaged 38.17 FPS before and 40.71 FPS after, a 6.7% increase. Median frame intervals stayed near 25 ms. Individual p95 intervals ranged from 33.3 to 50.0 ms after the changes. These are short samples on one machine. [Before](out/ff-before.txt) · [After](out/ff-after.txt)

A separate fixed-route comparison advanced 25 ms per drawn frame on real browser animation callbacks. The measurement uses 160 real frame intervals per run. In-game F3 reflects the synthetic clock. At the comparison frame every run had 2,477 ticks remaining, 246 draw calls and 86,802 triangles.

| Firefox comparison | Old mean FPS | Revised mean FPS |
| --- | ---: | ---: |
| [Initial three runs each](out/ff-compare.json) | 59.78 | 56.53 |
| [Six runs each in alternating pairs with upload counters](out/ff-repeat.json) | 56.14 | 61.99 |
| All nine runs each | 57.35 | 60.17 |

The combined mean rose 4.9%. The average of per-run p95 intervals stayed around 27.77 ms in both builds. The opposite directions in the first and second comparisons show normal run variation may be substantial. Neither a universal speedup nor a 60 FPS minimum is established.

In the instrumented runs, cumulative WebGL vertex and element bufferData payloads dropped from 17,186,124 to 7,576,812 bytes (55.9%). This measures buffer allocation and upload requests through the sampled route, excluding textures and bufferSubData. Average application work per measured frame dropped from 7.27 to 6.93 ms. The WebGL-only comparison frame differed in two of 1,049,088 pixels, with no visible change on inspection. [Old frame](out/ff-old.png) · [New frame](out/ff-new.png)

## Extended Chrome memory test

**Passed 76 complete accelerated games in one tab.** One Quick Play and 75 rematches, without page reload, at 960 × 600 Low. Every match started with eight contestants and 100 HP, produced eight result rows and a unique reward receipt, and kept the exact last 32 receipts. All 76 seeds differed. The final profile recorded 5,320 XP and 3,040 credits. No lost WebGL context, page error or HTTP error was observed. [All samples](out/pacing-soak.json) · [Console](out/pacing-soak.txt)

| Metric | First match | Final 20 range | Last match |
| --- | ---: | ---: | ---: |
| Post-GC JS heap, MiB | 12.33 | 13.67–13.69 | 13.69 |
| JS event listeners | 48 | 48 | 48 |
| DOM nodes | 384 | 371–394 | 383 |
| Registered geometries | 248 | 330 | 330 |
| Registered textures | 42 | 53 | 53 |

Chrome DevTools Protocol forced collection after each match. The heap reached 13.63 MiB by match 30 and rose another 0.06 MiB over 46 matches. No continuing listener or texture growth was observed. This lifecycle test cannot exclude a slow leak. GPU bytes, full process working set and multi-hour ordinary play were not measured.

The log covers 568 wall seconds including two Windows standby intervals (Kernel-Power 506/507, 12:34:38–12:35:36 and 12:35:36–12:38:36 local time). Samples 32 and 33, zero-based, include these interruptions. All raw values remain in the log. Short real-time frame samples at the start of each match showed no sustained decline. The F3 overlay reports 4 FPS during synthetic 250 ms steps and cannot be used to evaluate real rendering speed.

## Regression checks

- **78/78 automated tests passed.** [Node output](out/pacing-unit.txt). TypeScript checkJs for the client and server entry points and the existing ESLint checks passed. Vite production build succeeded.
- **Chrome defeat path passed.** Quick Play, combat, zone survival, spectating, final duel and results awarded 100 XP and 47 credits. The club purchase, look and balance persisted after reload. A rematch started with eight contestants. [Result](out/competition-quick.json)
- **Chrome victory path passed.** Seed 50, 124 seconds displayed, three KOs, 235 damage, +256 XP and +86 credits. Subsequent store, customization, reload and rematch checks passed. [Playthrough](out/pacing-win.txt)
- **Pause and resume passed.** Recovery resumed from 321 to 309 ticks and warning from 152 to 140 after 200 ms of game time each. The next active phase started with 1,317 ticks at the sampled frame, three ticks into the 22 s phase. [Clock trace](out/pacing-pacing.txt) · [Video](out/Round-transition.webm) · [Active screenshot](out/pace-active.jpg)
- Production browser tests were local, with scripted controls and accelerated sections. No public deployment was tested.

## Reproduction

Use Node 22 and Playwright with installed Chrome and Firefox. Build the static bundle with `npm.cmd run build` and serve it on localhost port 4173. Run browser suites sequentially. For the paired Firefox test, set `BASELINE_DIR` to the extracted previous web archive or retain the original build under `out/deep-repeat-build`. The source archive includes measurements and screenshots. It excludes the old executable bundle.

```powershell
npm.cmd test
node tests/release-seeds.mjs out/pacing-seeds.json 240
$env:REMATCHES='75'
node tests/release-rematches.mjs
node tests/firefox-perf.mjs
node tests/firefox-compare.mjs
node tests/release-quick.mjs
node tests/pacing.mjs
node tests/win.mjs
```
