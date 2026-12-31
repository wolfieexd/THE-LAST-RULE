# THE LAST RULE · NO MERCY — Deep core engineering audit

**29 December 2026 · Competition edition · index-Clk92yW0.js / index-C8dNR7SL.css**

See [the latest timing, Firefox and memory results](PACING_PERFORMANCE.md) for the follow-up build. The results below refer to the earlier bundle.

Release status is recorded at the end. Browser and simulation evidence are separated below. There is no public deployment URL in the project documentation. Previous audits and screenshots from other builds are excluded from pass counts.

## Scope and evidence

Windows desktop, Intel UHD and RTX 3050 Laptop GPU reported, approximately 8 GB physical memory. Node 22.14.0 and npm 11.4.2. No Git metadata was present. The Vite fingerprint identifies the tested client. Static HTTP via Python and Vite preview on 127.0.0.1:4173. Separate WebSocket host on 45317 for opt-in network checks. No external accounts or payments.

[Production build](out/deep-build.txt) · [Dependencies](out/deep-deps.txt) · [Dependency audit](out/deep-npm.json) · [Node tests](out/deep-unit.txt) · [Seed log](out/deep-seeds.json) · [Native mouse trace](out/deep-lock-native.txt) · [Frame-rate sweeps](out/deep-camera-turns.txt) · [First network attempt](out/deep-network.txt)

## Inventory and evidence boundaries

VERIFIED applies only to the stated test coverage. PARTIAL includes source review, missing runtime evidence or unresolved risk. BROKEN records a reproduced failure, with fix and verification state separately identified. NOT IMPLEMENTED means no corresponding mechanic in this edition.

| Area | Status | Evidence and boundaries |
| --- | --- | --- |
| Build and static entry | VERIFIED | index.html imports src/main.js. Vite 7.3.8, relative base. Three.js 0.180.0 WebGL 2. Build succeeded without chunk warnings. Static Quick Play and native lock launched. No framework or game server required for solo. |
| Simulation and interpolation | VERIFIED | 60 Hz accumulator, 250 ms catch-up cap. Inputs sampled at ticks, pose interpolation reads previous transforms. Identical 14-second scenario at synthetic 30, 60 and 120 Hz. No simulation clock cost for pending solo pointer permission. Below 4 FPS the cap deliberately slows game time. |
| Camera and controls | VERIFIED | One application mousemove stream, owned canvas only. Native Chrome movement ±20,944 px produced ∓31.416 rad. Returned to start after five turns each way, hidden cursor, Esc and reacquisition confirmed. Synthetic locked sweeps at 30/60/120 Hz, rim, strafe, run, club and grab passed. Unit coverage for drift, capture spikes, assist, pitch, recoil, lens clearance, zoom and WASD. |
| Locomotion, collision, melee | VERIFIED | Kinematic XZ travel, 7.65 m/s top speed, normalized diagonals, 20 m/s dodge, gravity after launches, timber line tests and perimeter rails. Four weapons tested at and beyond reach, to side and rear, guard direction, wind, stamina and cooldown. Trade, grab, escape, cover, ring out and death cases in Node. Shield brace is contextual. |
| Separate walk/sprint toggle, manual jump, manual block, terrain stairs or slopes | NOT IMPLEMENTED | Flat yard. Normal run, dodge, shove launch and automatic shield brace are the available behaviors. No tests claimed for nonexistent actions. |
| Match lifecycle | VERIFIED | Preparation uses negative ticks. ACTIVE_ZONE → atomic ELIMINATION → RECOVERY → WARNING → ACTIVE_ZONE or immediate VICTORY. Last Stand uses the same phases. All 326 complete breaks measured 420 then 180 ticks. No attacks in protected snapshots. Sudden total KO tested in 12 additional duel fixtures. |
| AI | PARTIAL | All seven roles observed, all eight slots won, every CPU slot tested against an isolated opponent. Retreat, defense, zone seeking, attack, dodge and lever use observed. Identical combat controller. [24-match obstruction sample](out/deep-bots.txt) found no unsafe bots stalled 2 seconds against boards. Longest flagged window 48 ticks. This detector cannot rule out every circular path or poor decision. |
| Economy and customization | PARTIAL | Name and ownership validation, 24 presentation/costume combinations, equal hitboxes, XP, levels, duplicate and unaffordable purchase rejection, equip and receipt replay covered in Node. Rigid meshes on articulated groups, no weighted skinning. No claim of perfect hair or weapon alignment across every combination. |
| Persistence | PARTIAL | Local last.survivor, last.settings and legacy last.stats. Schema version 1 for profile, camera version 4. Whitelist validation and single-key writes. Session warning on quota failure. Clearing storage loses local progress. Invalid JSON falls back to defaults with no backup recovery. Browser rewards are editable. |
| VFX and sound | PARTIAL | Procedural particles, optional blood droplets and decals, restrained impact and ragdoll solver. Collapse unit test passed. Web Audio oscillator/noise effects, local optional speech and captions. No sampled music. No subjective audio quality certification. |
| Presentation and accessibility | PARTIAL | Main hub, embedded wardrobe, separate store/loadout, profile, how-to, practice, pause, watch and standings routes reviewed. Text plus radar and ring convey danger. Buttons use native focus, reduced motion suppresses shake. No formal contrast, screen-reader or exhaustive clipping sign-off. Highlights use simulation events. |
| Optional multiplayer | PARTIAL | ws 8.23.4, Node SQLite, server advances the same simulation, snapshots at 20 Hz. Only the multiplayer build includes room/queue UI. Two separate Chrome processes created and joined a five-character room, shared seed 447813038, reproduced 2,781 identical snapshots including countdown, positions, health, KOs, combat and zones. Winner slot 4 and eight standings agreed. No spectator input sent. Shared rematch seed 3288089477. Ranked clients joined seed 1253519664 and reached results. The initial concurrent run stalled at the ranked screenshot and private disconnect check. Both passed in separate retries below. No public network assurance. |
| Licensing and dependency review | VERIFIED | First-party generated art and audio per CREDITS.md. MIT notices for Three.js and ws, OFL notices for Russo One and Space Grotesk (Fontsource 5.3.1). npm audit reported zero advisories in the project graph. Temporary checker tools are separate. |
| Build security | PARTIAL | No credential literals identified in reviewed source. Optional VITE_ROOM_URL in Vite environment. Local names normalized and restricted, escaped in results and editor, labels use text nodes. Server owns network actions and settlement. Local seed override and F3 stats retained for reproducibility. No guarantee against browser-local edits, denial of service or hostile clients. |

## Defects and changes

[Original fault reproductions](out/deep-before.txt) · [Regression tests](tests/deep.test.mjs)

- **P0 BROKEN before fix — blank startup.** Force getContext('webgl2') to return null. Three threw during renderer creation and the body contained no visible instructions. index.html and src/main.js now retain a startup message on asset failure, offer a reload link, display WebGL guidance and stop rendering on context loss.
- **P0 BROKEN before fix — Quick Play blocked by audio.** Make the AudioContext constructor throw, then press Play. The action failed before starting the game. src/sound.js now isolates device setup and proceeds silently on initialization failure.
- **P1 BROKEN before fix — keyboard navigation.** Focus Hub on the results panel and press Enter. The global rematch shortcut replaced the focused button action. src/main.js now respects native buttons and summaries. It also rejects key repeats after clearing input on pause.
- **P1 fixed and unit verified — covered grab.** Tick 109, seed 0, opponents at ±0.8 m with an intact board between them. Bot choice previously requested a grab even though collision would reject it. src/sim.js now tests the contact segment before committing to grab. Punching destructible wood remains legal.
- **P1 hardening.** src/main.js bounds frame timestamps without inventing time on duplicate callbacks, avoids lost ticks from floating-point subtraction and freezes the presentation clock on solo pause. src/progress.js adds explicit versioning. A newer save is protected from downgrade. DOM checks and type annotations in src/main.js, progress.js, ui.js, arena.js, parts.js, surfaces.js and view.js address the initial checkJs diagnostics.
- **P2 pacing risk.** 55/120 exceeded 150 seconds. Mean 145.29 s, range 100–182 s from simulation zero. Overtime and a full recovery extend matches. Durations and rule balance remain unchanged. No assumption that simulations measure fun.

## Deterministic evidence

71/71 Node tests passed, including nine new cases in tests/deep.test.mjs. TypeScript checkJs and focused ESLint rules passed. The configured lint checks are in tests/deep-lint.mjs. JS inference is not strict TypeScript coverage.

120/120 complete AI contests across three tiers with alternate starting angles, radii and kits. 1,067,663 ticks, 118 final duels, 276 redirects. Latest first contact 9.47 s. Every match settled to one survivor with a matching ranking, one victory highlight and seven outs. Checked protected actions, grip consistency, finite values, zone bounds, no resurrection, receipt reuse and clean fresh games. Additional simultaneous trades exercise the sudden-death branch. The first harness incorrectly checked deliberately varied loadouts against defaults. Those rejected fixtures were corrected and the entire run repeated.

3,995 route probes used an isolated copy of each living contestant, normal movement and obstacle resolution, at initial reveal, warnings and redirects. Each could reach the announced destination before the siren. Minimum reserve 523 ticks (8.72 s). This checks the full time available through the active phase. It does not guarantee arrival within the three-second warning. Future attacks and moving opponents are excluded.

Default camera gain is 0.0015 horizontal rad/px and 0.0012 vertical rad/px at 100%, adjustable 10–150%. Pitch −40° to +65°. Orientation integrates relative pixels once, without multiplying by dt. Anchor and arm easing are separate. Native tests found one app listener plus Playwright instrumentation. No sensitivity or yaw change was justified by the evidence.

## Production measurements

Vite reported 618.20 kB JS (176.73 kB gzip), 20.67 kB CSS (6.29 gzip), 2.87 kB HTML (1.20 gzip). Two local WOFF2 files total approximately 20.18 kB with WOFF fallbacks. These are build sizes. Build times varied from 3.65 to 14.26 s under load. Browser concurrency on this machine coincided with serious stalls. The host restarted between runs. Causation has not been established.

## Browser evidence

The client screenshots [room in play](out/room.jpg) and [room results](out/room-end.jpg) are from the local network run. The results showed the correct winner Bolt, eight rows, 70 XP, 40 credits and a level-up. This is separate from the static solo test.

### Static browser tests on the audited build

- **PASS** [Solo route](out/competition-quick.json) and [results](out/competition-quick-result.jpg). Chrome seed 14, real pointer lock, scripted WASD and combat, survived the Yard, fought in the Crush, spectated Last Stand and saw eight standings. +100 XP, +47 credits. Focused Hub and pressed Enter. Saved Ash with Scrapyard Worker, bought and equipped club for 40, checked profile, refreshed with 7 credits, started again at 8/8, reloaded during gameplay and confirmed credits. No page errors or unexpected socket. Scripted matches accelerate the frame clock.
- **PASS** [Recovery, warning and pause](out/deep-pacing.txt) with [recording](out/Round-transition.webm). The Chrome run fast-forwarded the approach and exercised the breaks with pause. Recovery and warning preserved their frozen states, then consumed 12 ticks each on a 200 ms resume (321→309 and 152→140). Attacks, grabs and lever inputs stayed disabled while movement worked. The first sampled countdown showed 417 and 177 ticks respectively. Node tests established exact lengths. Reviewed [recovery](out/pace-recovery.jpg) and [combat](out/pace-active.jpg) visually. The out list and 6/8 count agree, the safe platform returns for combat and the grab prompt is readable. P2 — a nearby fighter can briefly obscure part of the local actor in a crowd.
- **PASS** [Fault injection](out/deep-deep-faults.txt). Disabled WebGL and aborted JS show instructions rather than an empty canvas. The two expected console errors are logged. Quota errors leave the old name intact. Malformed local data can be replaced by a valid profile, invalid names are rejected and a disabled AudioContext no longer prevents play. Also exercised rapid pause/resume, blur, reload and navigation back from a blank page. The initial test accidentally injected localStorage access into about:blank. Restricted the fixture to the game origin and reran all cases.
- **PASS** [Audio and blood](out/release-effects.json). Web Audio running, gain 0.448 at volume 64, nonzero peak 0.168. Muting yielded zero. Blood on produced at most 24 simultaneous drops and 16 marks in this sample. Disabled produced zero of both. No failed assets or unlabeled controls in the settings probe.
- **PASS** [Movement and settings](out/deep-camera-play.txt), [fullscreen](out/deep-fullscreen.txt), [pointer lifecycle](out/deep-lock-lifecycle.txt). Warp rejection, slow input, fast reversal, strafe, diagonal, dodge, rotating attacks, airborne tracking after a shove and landing, near/far zoom, pause and reset. Chrome, Edge and Firefox passed native capture, denial, pending request, cancellation and re-entry checks.
- **PASS** [Hub checks](out/deep-competition.txt). Navigation at 1024×600, 1280×720, 1366×768, 1440×900 and 1920×1080, fullscreen, settings, character, 16 store items, profile, training exit and Quick Play.
- **PASS** [Eleven-match soak](out/release-rematches.json). Initial Quick Play followed by ten rematches in one Chrome page, 960×600 low. Eleven different seeds, 11 distinct reward receipts, 770 XP and 440 credits total, no lost context or recorded page errors. CDP forced GC after each match. Heap 11.84→12.69 MiB, 35 listeners throughout, 383→372 DOM nodes. Registered geometries 248→324 and textures 42→53 as kits varied. Last three samples held at 324/53. The F3 4 FPS in this accelerated harness is from synthetic 250 ms ticks. Real short frame samples ranged 73.1–112.1 FPS. Resource counts are not VRAM byte measurements. This duration cannot exclude a slow leak.

### Performance profile

[Chrome 159.0.8154.113, Windows, 1280×720](out/deep-deep-perf.txt). Menu ready after 3.819 s in this run. Resource Timing returned 176,731 B JS, 6,287 B CSS, 12,840 B and 7,344 B fonts. Short real requestAnimationFrame samples during combat. Scene counts come from the on-screen stats at the end of each sample.

| Quality | Drawing buffer | FPS | Median / p95 frame ms | Calls | Triangles | Geometry / textures |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Low | 870×489 | 109.78 | 8.3 / 16.6 | 233 | 82,476 | 286 / 50 |
| Medium | 1280×720 | 75.85 | 8.6 / 24.9 | 227 | 81,538 | 287 / 51 |
| High | 1280×720 | 72.72 | 16.5 / 24.7 | 235 | 83,472 | 287 / 51 |

Node microbenchmarks after warm-up, median of 20 batches of 1,000 iterations. Eight bot decisions 9.148 μs, stationary eight-fighter combat and physics 12.437 μs, live simulation tick including bot cadence 21.205 μs. Separate samples, not additive. No graphics downgrade was made.

### Retests and evidence boundaries

- **PASS** [Tab switch](out/deep-camera-tabs.txt). The first cold load exceeded the test's 8 s limit before gameplay. Increased only the harness timeout to 30 s and repeated it. Chrome paused and unlocked on opening a second tab. Returning and resuming restored the angles and native lock. The headless document still reported hidden=false. The fully hidden OS path was not independently forced.
- **PASS** [Controls and spectator](out/deep-deep-extras.txt). While the browser owned native lock, injected five full turns during movement/dodge and five in reverse while moving and attacking. All 11 dodge ticks and 45 combat frames retained the requested yaw to within 0.00002 rad. Tab switched from living Flint to living Halo, Shift+Tab returned to Flint. Web Audio scheduling recorded countdown, swing, hit, siren and final cue envelopes. Double activation of the same Rematch button yielded one fresh roster and no extra receipt. See [spectator](out/deep-watch.jpg).
- **PASS** [Victory and follow-up matches](out/deep-win.txt). Seed 229 used normal controls driven by a scripted route. [Last Stand](out/hub-duel.jpg), [victory](out/hub-finish.jpg) and [event timeline](out/hub-timeline.jpg) showed 132 s, four KOs, 276 damage, +255 XP and +86 credits. Save/reload verified the [club](out/hub-club.jpg) and 40-credit debit. [Profile](out/hub-competition-profile.jpg) then showed 325 XP, 86 credits, one win and two matches. Arena Athlete purchase survived reload, a third match finished and Rematch started with 8/8. The [initial follow-up failure](out/deep-win-first.txt) came after the driver held W, J and F across results, causing repeated key events to be ignored. The test now releases physical keys and waits for lock after reload. No eligibility threshold changed.
- **PASS** [Training](out/deep-tutorial.txt), [Character](out/deep-wardrobe.txt) and [cross-browser smoke](out/deep-smoke.txt). All six lessons, voluntary exit and replay. Three builds and 24 presentation/costume pairs with a separate unlocked visual fixture. Real purchases covered by the match tests. Chrome, Edge and Firefox medium samples were 84, 95 and 37 FPS respectively. The Firefox result needs hardware-specific follow-up. These short samples are not minimums.
- **PASS in separate local trials** [Private Room disconnect](out/deep-disconnect.txt). The first two-process run verified the shared match through standings and rematch, then stalled. To isolate the missing check, two isolated browser contexts joined a new real server match on seed 3011056983. After the guest closed, the same match advanced from tick 27 to 303 and the replacement bot accumulated 274 action ticks.
- **PASS locally** [Ranked retry](out/deep-ranked.txt). Two clients on seed 2071051773 displayed matching clocks and identical standings. Each recorded one played game. Their ratings were 1016 and 984. Starting another match did not duplicate the ratings. These are actual server sessions on loopback. The optional tests now run sequentially with throttled client animation loops. The authoritative server clock is unchanged. Internet performance and hosted reliability remain unverified.
- **PASS** [Isolated route rerun](out/deep-isolated.json). Copied obstacles, rail health and statistics into each travel probe. The entire 120-match log matched the first successful run byte for byte. This is the same set of seeds. A [fresh production build](out/deep-repeat-build.txt) on 31 December 2026 matched all 11 files of the 29 December build by SHA-256.

### Source and verification notes

The engine runs in src/sim.js and src/combat.js. src/gameplay.js holds break durations. src/camera.js and src/rig.js isolate orientation, interpolation and collision from facing. src/main.js binds input, pointer permissions, match flow and saves. src/view.js, model.js, fall.js, parts.js, arena.js, surfaces.js and impacts.js render the world, avatars and physical reactions. src/practice.js handles drills. src/progress.js owns loadouts and rewards. src/hub.js, ui.js and CSS own navigation, HUD and results. src/sound.js synthesizes effects. src/edition.js, vite.config.js, server.mjs, package scripts and Dockerfile define the packaging boundary. The default static ZIP contains no host or database.

New and extended checks are in tests/deep*.mjs, release-seeds.mjs, release-quick.mjs, win.mjs, camera-tabs.mjs, room.mjs and ranked.mjs. [Exit history](out/deep-checks.txt) keeps the two initial failures followed by the successful reruns. The [older tab failure](out/deep-tabs-first.txt) is retained. Legacy reports elsewhere in the project refer to different builds. Live inputs were automated with Playwright and screenshots reviewed manually. No independent human playtest or public-site test was performed.

## Reproduction

PowerShell from the project root. Node and the Playwright test browsers are required. Checkers were installed under ignored out/checkers, outside the game dependencies. Launch one preview in a separate terminal. The original Python server and the Vite preview ran at different times. Run browser scripts sequentially. The optional network test builds into its own directory.

```powershell
npm.cmd ls --depth=0
npm.cmd audit --json --fetch-retries=1 --fetch-timeout=15000
npm.cmd install --prefix out/checkers --ignore-scripts --no-audit --no-fund --prefer-offline typescript@5.9.3 eslint@9.39.4 @types/three@0.180.0 @types/node@22 @types/ws@8
node out/checkers/node_modules/typescript/bin/tsc --noEmit --allowJs --checkJs --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --typeRoots out/checkers/node_modules/@types src/main.js server.mjs node_modules/vite/client.d.ts
node out/checkers/node_modules/eslint/bin/eslint.js --config tests/deep-lint.mjs src server.mjs vite.config.js tests
node --test tests/deep.test.mjs
npm.cmd test
node tests/release-seeds.mjs out/deep-seeds.json 120
node tests/release-seeds.mjs out/deep-isolated.json 120
node tests/deep-bots.mjs
npm.cmd run build
# Original static host
python -m http.server 4173 --bind 127.0.0.1 --directory dist
# Production preview after restart
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort
# In another terminal
foreach ($spec in 'lock-native','camera-turns','release-quick','deep-faults','pacing','release-effects','release-rematches','deep-perf','release-quick','camera-play','camera-tabs','fullscreen','lock-lifecycle','competition','tutorial','wardrobe','win','smoke') {
  node "tests/$spec.mjs"
}
npm.cmd run build -- --mode multiplayer --outDir out/deep-network/dist
node tests/deep-network.mjs
# Individual follow-up runs
node tests/camera-tabs.mjs
node tests/deep-extras.mjs
node tests/win.mjs
node tests/deep-network.mjs deep-disconnect
node tests/deep-network.mjs ranked
npm.cmd run build -- --outDir out/deep-repeat-build
```

## Release recommendation

**Recommend a staging trial for the static competition edition. Public release has not been verified.** No unresolved P0 was reproduced in solo after the fixes and sequential retests. Both win and loss paths completed in Chrome with persistent equipment and progression. The default client excludes Ranked and Private Room. The production JS SHA-256 is `278E93DF20A9094255E5799181CC4E03304C55E18857BDB2A2E213491210FEC8`. Direct inspection found none of the WebSocket, Private room, Ranked kit, Online locker, VITE_ROOM_URL or wss:// markers in that bundle.

- **P1 residual performance risk.** Browser stalls under heavy concurrent load interrupted the initial audit. No causal attribution to one game instance. Sequential solo tests passed. Repeat the soak on the intended competition hardware, especially Firefox and low-memory devices. Measure a longer session before concluding memory is stable.
- **P2 pacing and readability.** The longest match was 32 seconds beyond target and 55/120 exceeded 150 seconds. Changing phase lengths or overtime rules would affect established gameplay. Watch for occasional obstruction by close contestants and overlapping nameplates.
- **Release checks outside this local run.** Test the exact HTTPS deployment signed out, confirm caching and permissions and conduct a hands-on playtest for fairness, comfort and subjective enjoyment. No public URL was supplied or discovered. No independent hardware accessibility review or asset provenance audit beyond project notices. Optional network services remain separate from this recommendation.
