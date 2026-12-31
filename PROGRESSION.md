# Progress and ownership

The shared rules live in src/progress.js. Each completed active match earns 70 XP, plus the following bonuses.

| Event | XP | Per-match cap |
| --- | ---: | ---: |
| Survived phase | 20 | 3 |
| Victory | 45 | 1 |
| Elimination | 13 | 7 |
| Timed dodge, escape or successful brace | 6 | 4 |
| Hold the ring through a successful check or win inside | 10 | 3 |
| Survive inside after pulling the lever | 14 | 3 |

A successful rewrite requires reaching safety at the end of that phase. Dodges count when an eligible strike would have hit. Spending stamina in empty space earns no defense bonus. Completion rewards require at least one second of movement or combat input, damage dealt, a successful defense or a qualifying rewrite. Idle profiles can still record a finish with zero rewards. Repeated settlement of the same current match is ignored.

An active finish awards 40 Survival Credits plus one credit per four bonus XP, rounded down. The next level requires 70 XP initially and 18 more per level, capped at 260. Twenty active matches with only the base reward reach level 10 and grant 800 credits. At 115 XP per match, twenty finishes reach level 14. The catalog costs 1,370 credits in total. Levels give access to purchases. They never add damage or health.

## Data boundaries

Guest XP, credits, ownership, cosmetics, personal bests and the last five placements live on this device. They can be edited outside the game and carry no competitive authority. The earlier wins, podiums and best time are imported when a new survivor profile is created. Earlier builds did not track every match or knockout, so detailed counts start with the new profile.

The Node service stores guest rating, ranked match count, ranked wins and ranked KOs in SQLite. It ignores client-supplied ratings, item stats, HP and kills. The profile displays the most recent server report and refreshes it on joining ranked play. A new guest starts at 1,000. Rating changes use average pairwise human placement against expected score, with a factor of 32. Leaving a live ranked game costs 16 points. Bots fill unused slots and do not count as rating opponents. The search begins within 150 points, widening to 300 after 25 seconds. A full lobby starts immediately. A partial lobby starts after four seconds with at least two human participants.

The server accepts known appearance choices and filters paid slots through the online locker. Free appearance choices carry over from the editor. Choose weapons and paid gear for private rooms under Equipment store → Online. Ranked guests can borrow any weapon for the current match. The loan changes no inventory.

## Settlement

Online games calculate awards from the final server fighter records. Each connected participant's online XP, credits, purchases, equipped slots and statistics are persisted in the lockers table of ratings.sqlite. The server verifies ownership, price, level and balance. The browser submits only the item ID and action. A guest credential is required to recover the locker. Clearing the browser profile loses access. Treat this credential as private.

Completed online matches also contribute to the device career. This local copy has no authority over the server. Solo matches advance the device career only. Each profile retains the 32 most recent settlement IDs to prevent duplicate results. A practice run or unfinished match grants no reward.

## Cosmetic unlocks and repeatable goals

Rookie, Street Fighter and Scrapyard Worker are included. Arena Athlete costs 35 credits at level 2, Underground Contender 55 at level 3, Stealth Runner 70 at level 4, Survival Veteran 80 at level 5 and Champion 120 at level 8. Outfit presets set colors and shoes, which can be customized in the local editor.

An active finish can record each of six badges once. Win with fists, survive a siren, win untouched, defend twice, earn two eliminations or improve an existing survival best. They track repeat performances without paying additional currency. A comeback means a win immediately following a loss. The last credited eliminator becomes a rival. Rival names can coincide or change, so these records are for personal context only.
