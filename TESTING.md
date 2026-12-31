# Release verification

Run `npm.cmd ci`, `npm.cmd run build`, then `npm.cmd start`. The browser scripts expect a server at http://127.0.0.1:4173. Chrome and Edge use local desktop installations. Firefox and FFmpeg use Playwright's browser packages. No game client account is needed.

## Current verification

See [GAME_AUDIT.md](GAME_AUDIT.md) for this upgrade. New checks include tests/upgrade.test.mjs, tests/locker.test.mjs, tests/wardrobe.mjs and tests/locker.mjs. The old-server switch in locker.mjs is for migration testing only. Run the default test with the current server.

## Historical results before the wardrobe and spectator upgrade

| Check | Result |
| --- | --- |
| Production bundle | Built with Vite. Local fonts, four license notices and code served with the game. |
| Automated suite | 40 passed, zero failed, including combat, cover, stamina, elimination, transitions, camera, bot routing, awards and room authority. |
| Solo session in real time | Chrome input automation using the visible HUD, 142 s, third place, 132 XP and 55 CR. Rematch started with full health and eight entrants. Refresh preserved the save. |
| Solo win and store | Accelerated browser clock with keyboard inputs from a separate deterministic run. Victory at 133 s, 3 KOs, 304 damage, 248 XP, 84 CR. Bought and equipped the 40 CR club. Reload, second match and rematch passed. |
| Browser matrix | Chrome, Microsoft Edge and Firefox completed the solo match, spectating and rematch sequence with an accelerated simulation clock. Short normal-clock samples at 1366×768 measured 113.8 FPS on Chrome Low, 88.0 FPS on Edge Medium and 61.2 FPS on Firefox High. Presets differ, so these are not comparative browser benchmarks. |
| Onboarding | In a clean context, skipped the tutorial, returned, completed all six drills, launched a default guest, edited the name, refreshed and checked the main menus. No missing asset requests or page errors. |
| Recovery | 420 protected ticks and 180 preparation ticks. Pausing at 321 ticks froze the clock. After resuming for 200 ms it showed 309. |
| Camera | Pointer capture, escape, recapture, inverted look and saved sensitivity passed. In a sandbox without capture, a 240 px sweep changed reported yaw by about −0.303 rad at simulated 30, 60 and 120 FPS. Zoom extremes and movement were checked at multiple viewport sizes from 1024×600 to 1440×900. |
| Multiplayer | Two independent browser contexts on localhost with six bots. Private room clients saw 41 s at the same sample, identical placements and the same fresh rematch seed. Another pair entered ranked play, completed the match, received 1016 and 984 ratings and requeued. Both sessions had bot winners. |
| Deployment | Local HTTP and WebSocket validation only. Docker Desktop engine unavailable. No public HTTPS endpoint supplied. |

These tests check mechanics and rendering. They cannot establish how enjoyable or balanced the game feels for people.

## Deterministic all-bot matches

Twenty seeds per tier completed without timeouts. Combat equipment, rewrites, rechecks and the timing of the final duel vary by run. Overtime can extend the original target of 90–150 seconds.

| Tier | Mean duration | Range | Within 90–150 s |
| --- | ---: | ---: | ---: |
| Rookie | 153.6 s | 131.5–178.2 s | 8/20 |
| Contender | 145.6 s | 112.2–166.0 s | 10/20 |
| Veteran | 147.7 s | 112.4–182.0 s | 10/20 |

## Profile

Headless Chrome on Intel UHD Graphics via ANGLE D3D11, 1366×768. Four short active-combat samples switched presets in a single tab. Frame intervals are from requestAnimationFrame. These rates describe this machine and scene only.

| Preset | FPS | 95th percentile interval | Draw calls sampled | Reported JS heap |
| --- | ---: | ---: | ---: | ---: |
| Medium | 95.3 | 16.8 ms | 277 | 44 MiB |
| Low | 111.9 | 16.5 ms | 300 | 47 MiB |
| High | 80.2 | 16.9 ms | 324 | 37 MiB |
| Medium again | 95.6 | 16.8 ms | 327 | 45 MiB |

Texture counts stabilized at 52 and the last two passes reported 294 geometries. No WebGL context loss occurred. A separate Node sample over 171,260 simulation steps averaged 0.0124 ms per step. This short check does not establish long-session memory behavior or performance on other GPUs.

## Reproduce

- `npm.cmd test` and `node tests/tiers.mjs` verify the core systems and 60 matches.
- `node tests/tutorial.mjs`, `node tests/live.mjs` and `node tests/win.mjs` exercise browser onboarding, real-time input and progression.
- `node tests/hub.mjs`, `node tests/orbit.mjs` and `node tests/pacing.mjs` exercise mouse capture, the embedded fallback and the [recorded transition](out/Round-transition.webm). The recording fast-forwards the approach and plays the countdown at normal speed.
- `node tests/profile.mjs` measures preset changes and `npm.cmd run browser` runs the browser matrix.
- `node tests/room.mjs` and `node tests/ranked.mjs` use independent clients. Point GAME_URL at an isolated QA service with its own GAME_DATA directory to keep test ratings separate from live records.
