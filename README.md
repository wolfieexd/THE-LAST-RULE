# THE LAST RULE · NO MERCY

**Competition edition · Eight enter. One leaves.**

[Play The Last Rule: No Mercy in your browser](https://the-last-rule.vercel.app/)

Choose **Quick Play** to face seven AI opponents. Be inside the yellow ring when the siren sounds. Punch, dodge or throw opponents through the timber rails. The last contestant standing wins.

## Play or host the competition build

Serve the contents of `dist/` or extract `The-Last-Rule-web.zip` into a static host's document root. The archive contains index.html at the top level, the client bundle, fonts and licenses. Use HTTP or HTTPS and a desktop browser with WebGL 2. Opening the HTML directly from the filesystem is unsupported. The game needs no account, database, WebSocket or game server.

For development from source, use Node.js 22.14 or newer. From the project directory run

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd exec -- vite preview --host 127.0.0.1 --port 4173
```

Open [the local game](http://127.0.0.1:4173/). The [competition checks](COMPETITION.md) document browser verification. See the [timing and performance results](PACING_PERFORMANCE.md) for the latest build.

## Survivor hub

**Quick Play** starts immediately with a guest name or your saved contestant. No tutorial is required.

**Character** includes the wardrobe. Pick a presentation and build independently. The Costume list previews owned and locked outfits. Select an owned outfit to save. Scroll to change face, hair, colors, headwear, accessories, gloves and footwear. Drag the preview or use the rotation and zoom buttons. Names use 2–16 allowed characters. Appearance never changes combat statistics.

**Loadout** equips owned weapons or switches back to bare fists. **Store** previews equipment and cosmetics with prices and level requirements. Confirm purchases with earned credits, then equip the item.

**Profile** combines level, XP, credits, wins, matches, eliminations and survival statistics. Scroll the records to see achievements and unlock milestones. **Settings** controls graphics, sound, camera, aim assist and blood effects. **How to Play** includes the optional Combat Tutorial. Press T to leave practice. Training grants no match rewards.

A finished active match earns at least 70 XP and 40 Survival Credits. Your first active match unlocks access to the club and gloves. Rewards settle at the final standings. Restarting early forfeits the pending rewards. Credits have no cash value. Guest progress is stored in this browser on this origin. Clearing site data resets the guest.

## Controls

| Input | Action |
| --- | --- |
| WASD or arrows | Move and aim relative to the camera |
| Left click or J | Use the equipped attack. Hold to repeat |
| Right click or K | Grab, then steer the automatic shove with WASD |
| Space | Dodge in your movement direction or break a grab |
| E | Pull the center lever while available |
| Mouse · scroll wheel | Orbit the survivor · zoom in or out |
| Q / F | Alternative camera controls |
| Esc | Pause the match |
| Enter | Start solo or restart after elimination |
| Tab / Shift + Tab or right / left arrow | Skip the short elimination recap or switch between survivors |
| Rematch / Hub | Restart solo immediately or leave spectating. Finish watching for match rewards |
| Alt + Enter or the top-right fullscreen button | Toggle fullscreen |
| F3 | Show frame rate and rendering statistics |

Watch the dotted circle on the radar for the destination. The solid ring stops moving with five seconds left. Approach the center lever to reverse the destination once per phase. After a siren, survivors get seven seconds to reposition with combat disabled. The ring then appears for a three-second warning. If everyone misses, the same ring gets a seven-second recheck after this break unless the last two are due for their duel or the retry would exceed the match budget. When a retry cannot fit or everyone misses the recheck, the closest contestant wins.

The Yard runs for 46 seconds, The Crush for 22 and The Last Stand for 21. Overtime lasts eight seconds. A match takes at most 149 seconds of simulation time including the entry countdown. Pausing stops the solo clock.

Play and Resume request mouse capture. Move the mouse to orbit and use the wheel for Near, Normal or Far. Esc pauses solo play and releases the cursor. Settings offers a shared sensitivity slider (0.10×–1.50×), camera distance, vertical inversion and camera shake. If the browser blocks capture, select Retry mouse capture or Continue with keyboard. Q and F turn continuously. The mouse only controls the game view while the canvas holds native pointer lock. See [camera controls and verification](CAMERA.md).

Keep 14 stamina in reserve to break a grab. The shrinking bar under the grab prompt shows your remaining time. The Settings menu includes camera shake, aim assist, graphics, blood effects and intensity, volume and loudspeaker voice. Captions remain available without an installed English voice.

## Optional network edition

The multiplayer source and server are preserved. To build the network UI separately, use `npm.cmd run build -- --mode multiplayer` followed by `npm.cmd start`. That replaces dist with the network edition. Rebuild with plain `npm.cmd run build` before packaging for the competition. See [deployment](DEPLOYMENT.md) for WebSocket hosting. The two editions share local saves on the same origin. Online lockers are separate.

[Combat](GAME_DESIGN.md) · [Ring rules](RULE_ENGINE.md) · [Bots](BOTS.md) · [Camera](CAMERA.md) · [Credits](CREDITS.md)
