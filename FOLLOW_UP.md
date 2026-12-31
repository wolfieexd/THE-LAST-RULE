# Release audit follow-up

[Camera update and recordings](CAMERA.md) · [Earlier audit](FINAL_RELEASE_AUDIT.md)

Three questions were retested against the same gameplay implementation. The two experimental changes only exist inside standalone test processes. The browser and server retain the original clocks, recovery, equipment and damage.

## Match pacing

**Confirmed.** The original 60 seeds reproduced the 29 long games exactly. All 29 included at least three protected breaks. Of those 29, 27 played a second Crush and two followed the usual three stages with an extra check. The base clocks total 121 seconds. Two 7 + 3 second breaks take that to 141. A full extra 14-second Crush with its break takes it to 165, before another possible recheck. The timer is working as designed.

| Active clocks in seconds, Yard / Crush / Final | Within 90–150 s | Under 90 s | Over 150 s | Mean | Range | Duels |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Current 46 / 44 / 31](out/check-pacing-46.json) | 31 | 0 | 29 | 147.19 s | 113.98–181.07 s | 59 |
| [Experiment 38 / 36 / 26](out/check-pacing-38.json) | 53 | 2 | 5 | 133.67 s | 84.00–160.80 s | 58 |

Twenty seeds per difficulty were used in both groups. Measurements run from the end of the opening countdown to victory and include protected breaks. All 120 simulations finished with valid winners and zones, preserving 420 recovery ticks and 180 warning ticks. Changing active clocks also changes bot decisions and the lever window. The shorter schedule is worth a human playtest before adoption, particularly because two matches then ran short.

## Club performance

**Confirmed in the bot sample.** For each of 100 seeds, four rotations gave every contestant slot each weapon once. Two bots carried each weapon per game. The following results cover 400 games per configuration, with 800 starts per weapon per configuration. The observations from repeated seeds are related.

| Kit | Current wins | Current credited KOs | Direct hits / swings | Wins with experimental club |
| --- | ---: | ---: | ---: | ---: |
| Fists | 111 | 712 | 14,062 / 21,083 (66.7%) | 79 |
| Club | 57 | 563 | 9,196 / 17,425 (52.8%) | 68 |
| Shield | 123 | 767 | 12,296 / 19,322 (63.6%) | 152 |
| Baton | 109 | 716 | 17,323 / 23,434 (73.9%) | 101 |

A swing is a started light attack. Direct hits exclude shield blocks and shoves. The club had the lowest direct-hit rate and fewest swings. Its 17-tick windup gives opponents the longest opportunity to dodge or interrupt. At 14 ticks, direct hits rose to 10,151 / 17,475 (58.1%) and KOs to 628. The club still won least often and shield wins rose substantially. The faster swing alone did not resolve the disparity. Check human spacing and counterplay before changing the item for all players. [Original](out/check-kits-17.json) · [Short windup](out/check-kits-14.json)

## Memory and state across rematches


**Passed one Quick Play match plus 50 consecutive rematches in Chrome.** One tab, 960 × 600, Low quality, no reload. All 51 seeds were distinct. Each game started with eight contestants, 100 HP and a hidden spectator panel. Each finish listed eight places and added a unique reward receipt. The profile finished with 3,570 XP and 2,040 credits. No page errors, HTTP errors or WebGL context losses were observed. [Per-game JSON](out/camera-soak.json) · [Run log](out/camera-soak.txt).

An [initial run](out/initial-soak.json) stopped at match 33 because the old test required the receipt array to grow forever. The game intentionally preserves the latest 32. The revised test tracks every receipt outside the game, rejects duplicates and compares the exact rolling sequence after each result. Save logic was unchanged.

| Chrome measurement | Result |
| --- | --- |
| JavaScript heap after forced collection | 11.75 MiB initially, 12.99 MiB at rematch 20 and 13.04 MiB at rematch 50. From rematch 20 through 50 it stayed between 12.99 and 13.08 MiB. |
| Event listeners and DOM | 35 listeners throughout, 359–374 nodes |
| Render resources from rematch 20 onward | 328–331 geometries, 53 textures |
| Short native spawn samples | 46.7–95.1 FPS, ending at 91.7 FPS. Other tests ran concurrently. |

No sustained heap increase was evident after warm-up. A small rise in geometry count still warrants watching. These results cannot exclude GPU leaks or issues after longer sessions. Accelerated 250 ms game frames explain the 4 FPS text in the renderer counters. The separate FPS samples used native animation callbacks. This run loaded the updated camera before the final corner-clearance adjustment. The corrected build then passed the camera suite and final-duel checks separately.

## Reproduce the follow-up

With dependencies installed, run these commands from the project root. The rematch check needs the production server running on port 4173.

```powershell
node tests/check-pacing.mjs
node tests/check-pacing.mjs --short
node tests/check-kits.mjs
node tests/check-kits.mjs --short-windup
$env:REMATCHES = '50'
node tests/release-rematches.mjs
Remove-Item Env:REMATCHES
```

The two check scripts call the shared simulation harnesses in tests/release-seeds.mjs and tests/release-weapons.mjs. The original release test entry points retain their original sample sizes.
