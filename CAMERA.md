# THE LAST RULE · Third-person camera

## Playing

Click Quick Play or Resume, then move the mouse without holding a button. The game captures the canvas pointer directly. Esc pauses solo play and returns the cursor. Only a new Play, Resume or canvas gesture can request capture. In network matches, click the arena when play starts. The first unlocked click requests capture without throwing a punch. The wheel selects Near, Normal or Far.

If a host denies capture, solo play pauses. Select Retry mouse capture, open the game in a regular desktop browser tab, or choose Continue with keyboard. Use Q / F to turn and J / K to attack or grab. Unlocked mouse motion never changes the gameplay camera. [Capture notice](out/lock-denial.jpg).

[Settings screenshot](out/camera-settings.jpg) · [Live Chrome recording](out/Camera-demo.webm) · [Final duel](out/hub-final-orbit.jpg)

## Diagnosis and changes

The earlier camera already accumulated yaw without a horizontal clamp. There was one gameplay mousemove stream, no OrbitControls and no mouse delta-time multiplier. Character animation and assisted targeting did not normally write camera yaw. The investigation instead found several paths that interrupted motion. The exact permission state of the reported session was unavailable.

- **Capture.** When lock failed or a browser did not support it, the previous game silently derived camera rotation from changes to clientX and clientY. The free cursor eventually reached the edge, leaving no further displacement. The game also closed the pause menu before it knew whether reacquisition had succeeded. The browser sandbox test reproduced denial, and the new tests verify that no motion is accepted when unlocked.
- **Input.** One capture-phase mousemove listener reads movementX and movementY only while the gameplay canvas owns native pointer lock and the player is active. Capture is gesture-driven. The request token prevents duplicate requests while permission is pending. The game handles promise and event outcomes, returns the cursor on release and clears pending motion at focus or menu transitions. Only the first anomalous capture event is filtered. The solo countdown waits for permission, and Resume waits for confirmed ownership. In network rooms the server keeps running.
- **Heading.** Removed the optional alignment path and its dependency on forward movement, fighter velocity and facing. The look function receives mouse motion and deliberate Q/F input. Even old profiles with alignment enabled cannot rotate the camera by running. WASD uses the yaw-projected ground basis with normalized diagonals. The simulation and renderer still handle character facing and combat aiming separately.
- **Obstruction.** The existing padded lens sweep accounts for the perimeter, floor, intact rails and oriented timber, ignoring decorative props. It retracts immediately and returns smoothly. A newly tested corner exposed a vertical correction that decayed even when consecutive casts required the same lift. One Near sample at 30 FPS intercepted the padded corner 53% along the corrected sightline. The vertical offset now stays at least as high as the current clearance requirement. Collision never writes yaw.

## Controls and migration

| Control | Behavior |
| --- | --- |
| Mouse Sensitivity | One slider from 0.10× to 1.50×. At 1.00×, horizontal displacement is 0.0015 radians per browser movement unit and vertical displacement is 0.0012. A full turn takes about 4,189 units. No frame-time or device-pixel multiplier. |
| Camera Distance | Near 2.8 m, Normal 4.2 m, Far 5.8 m. The wheel steps between the same presets. These are the unobstructed orbit settings. Combat framing, obstacles and spectator framing can change the effective distance. |
| Invert Vertical Look | Reverses the vertical sign only. Pitch stays within −40° to +65° with an initial 18° downward view. |
| Camera Shake | Toggles position-only impact feedback. Reduced motion disables shake and the slight combat zoom. |

The reset button restores camera defaults only. Version 4 of last.settings keeps the previous horizontal sensitivity, uses the vertical value if horizontal is absent, converts pre-v3 units, selects the nearest distance and retains inversion, shake, sound, graphics, blood and aim-assist preferences. The old independent axis controls, capture and alignment toggles, offset, field of view and strength controls are gone. Internal defaults are 0.48 m right shoulder, 70° vertical field of view and 40% effect strength. Character and career data are separate. The actual physical travel required for a turn depends on mouse and operating system settings.

## Verification

The production client was served from [loopback](http://127.0.0.1:4173/?lock=5). [Build log](out/lock-build.txt) · [62 passing tests](out/lock-tests.txt).

| Check | Result and evidence |
| --- | --- |
| Trusted mouse events beyond viewport | Chrome at 960 × 600 recorded 100 browser-generated movements totaling +20,944 units and another 100 totaling −20,944. Continuous yaw went from −0.3675 to −31.7835 and back to −0.3675. The canvas retained native lock and its cursor style was none. The two registered listeners were traced to one game handler and one Playwright input interceptor. [Event trace](out/lock-lock-native.txt) |
| Permission and lock lifecycle | Chrome, Edge and Firefox acquired lock, paused after browser release and resumed at the same orientation. A simulated unresolved or rejected permission request kept the clock frozen. Extra Resume clicks did not queue requests. Returning home canceled stale results. [Browser logs](out/lock-lifecycle.txt) |
| Five consecutive revolutions, then five in reverse | Passed at simulated 30, 60 and 120 FPS. Each sequence went from 0 to −31.416 radians and back to 0. Each rendered sample was checked against integrated input, including events delivered to the HUD. [Turn log](out/lock-camera-turns.txt) |
| Movement and attacks | Passed running, sideways motion, diagonal, dodge, punches, club, grab input, shove, landing and the outer fence. A full orbit during the club test reported combat on 45/45 sampled frames. [Play log](out/lock-camera-play.txt) · [Fence](out/camera-fence.jpg) |
| Final survival stage | A keyboard replay reached The Last Stand on seed 229. While alive and locked, the player turned 6.30 radians over 60 frames. This test stops after the rotation. [Final log](out/lock-final.txt) |
| Native mouse and capture | After two simulated lock denials, Chrome acquired real lock on the third attempt. A Playwright mouse movement of 250 pixels changed yaw from 0 to −0.375. Menu and capture changes kept the heading. [Retry log](out/lock-camera-retry.txt) |
| Focus, menus and fallback | Passed switching browser tabs, returning to play, fullscreen, settings, sensitivity, inversion, reset, old profile migration and a sandboxed iframe that denies capture with keyboard fallback. [Focus](out/lock-camera-tabs.txt) · [Fullscreen](out/lock-fullscreen.txt) · [Iframe](out/lock-orbit.txt) · [Hub](out/lock-hub.txt) |
| Obstruction and zoom | Automated checks cover intact and broken boards, narrow lanes, ground, distance easing, corner sweeps at all three distances and three frame rates, and an 18.85 m lens boundary. Chrome checked zoom, fence and low-angle behavior. [Low view](out/camera-low.jpg) |
| Real-time play | Recorded Chrome play with a full sweep, movement, combat, pause, sensitivity change and resume. [Recording log](out/lock-camera-live.txt) |

The controlled sweeps send known mouse events to a real browser with a stepped animation clock. Native lock and actual browser mouse input are checked separately. The recording uses real frame timing with scripted mouse deltas. These checks do not reproduce every mouse driver, host permission policy or monitor refresh rate. The movement suite used Chrome on Windows. The lock lifecycle suite also ran in Edge and Firefox. Tab switching and blur were exercised. The browser tests check native lock ownership and cursor style. OS cursor visibility and physical Alt-Tab were not independently observed. The Codex in-app browser helper could not start due to an invalid directory, so its host permissions are unknown. The existing game uses Space to dodge or escape. Airborne testing used knockback because there is no separate jump action.

## Changed files and reproduction

- The latest pointer-lock correction changes src/main.js and src/style.css. Camera calibration, follow and collision from the earlier pass remain in src/camera.js and src/rig.js.
- New tests are tests/lock-native.mjs and tests/lock-lifecycle.mjs. The retry, iframe, dodge and airborne checks were updated.
- tests/camera.test.mjs, camera-turns.mjs, camera-retry.mjs, camera-play.mjs, orbit.mjs, win.mjs and hub.mjs cover the new behavior. fullscreen.mjs, profile.mjs, release-effects.mjs and release-rematches.mjs no longer depend on the removed capture checkbox.
- The [timing, equipment and memory follow-up](FOLLOW_UP.md) lists additional test scripts and findings. No changes to the live rules, combat statistics, economy or bots were made.

Run `npm.cmd test`, `npm.cmd run build` and `npm.cmd start`. From a second PowerShell terminal in the same directory, with Chrome, Edge, Playwright Firefox and project test dependencies installed, run

```powershell
foreach ($check in 'lock-native','lock-lifecycle','camera-turns','camera-retry','camera-play','orbit','camera-tabs','fullscreen','hub','camera-live') {
  node "tests/$check.mjs"
  if ($LASTEXITCODE -ne 0) { throw "Failed $check" }
}
node tests/win.mjs --orbit
```
