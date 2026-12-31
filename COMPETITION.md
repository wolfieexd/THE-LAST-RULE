# THE LAST RULE · NO MERCY — Competition edition

Quick Play starts a solo contest against seven bots. Character includes the wardrobe. Profile combines progress, records and achievements. Loadout and Store remain separate. How to Play offers optional training. The seventh action is Settings.

[Menu](out/competition-menu-1366.jpg) · [Character](out/competition-character.jpg) · [Store](out/competition-store.jpg) · [Profile after two matches](out/hub-competition-profile.jpg) · [How to Play](out/competition-help.jpg)

## Local release checks

The [production build](out/competition-build.txt) ran over plain HTTP on 127.0.0.1:4173 from dist. No room service was running for these browser tests. The scripted full matches accelerated the browser frame clock.

| Check | Observed result |
| --- | --- |
| [Automated tests](out/competition-unit.txt) | 62 passed, zero failed or skipped. |
| [Navigation](out/competition-competition.txt) | All seven actions, back navigation, fullscreen, menu cursor, gameplay capture and release, persistent settings and character edits passed. No WebSocket requests or asset failures. Checked 1024×600, 1280×720, 1366×768, 1440×900 and 1920×1080. |
| [Customization](out/competition-wardrobe.txt) | All 24 presentation and costume pairs passed with unlocked test inventory. Standard, Stocky and Lean saved and reloaded. Checked locked previews separately and browsed 16 store items. |
| [Defeat](out/competition-quick.json) | Fought, survived the Yard, watched the final duel and received 100 XP and 47 credits. Bought and equipped the club, reloaded with 7 credits and started again with eight contestants. |
| [Victory](out/competition-win.txt) | Four eliminations, 276 damage, 255 XP and 86 credits. Profile after two matches showed one win, 325 XP and 86 credits after spending 40. Purchased and equipped Athlete. Rematch started with eight contestants. |
| [Training](out/competition-tutorial.txt) | Optional lesson and exit passed. Fixed a stale training label by refreshing the HUD before showing the new match. Retested training exit followed immediately by Quick Play. |
| [Browser smoke checks](out/competition-smoke.txt) | Chrome, Edge and Firefox entered combat. FPS readings are short samples. Full flow tested in Chrome. |

## Repeat

Run `npm.cmd test` and `npm.cmd run build`. Serve dist on 127.0.0.1:4173. With the test browsers installed, run these scripts from the project directory.

```powershell
node tests/competition.mjs
node tests/release-quick.mjs
node tests/win.mjs
node tests/tutorial.mjs
node tests/wardrobe.mjs
node tests/smoke.mjs
```

The optional multiplayer client compiled separately. Network matches, Docker deployment and public HTTPS hosting were outside the competition checks. Browser saves are local to the site origin. See [deployment](DEPLOYMENT.md).
