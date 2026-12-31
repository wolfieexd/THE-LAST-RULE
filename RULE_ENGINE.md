# One ring, three phases

A contestant is inside when the horizontal distance from their center to the deck center is at most the deck radius. Knockouts, ring-outs and the siren can all eliminate contestants. One living contestant wins immediately.

| Phase | Clock | Radius | Starting recovery |
| --- | ---: | --- | --- |
| The Yard | 46 s | 11 → 4.18 m | Full HP and stamina |
| The Crush | 44 s | 7 → 2.55 m | Up to 33 HP and full stamina |
| The Last Stand | 31 s | 5.4 → 0.51 m | Full HP and stamina |

The timer starts after three seconds. Two remaining contestants move to The Last Stand after the break. When a check or a decisive knockout leaves only one contestant, the results appear immediately.

The simulation resolves ELIMINATION on the final ACTIVE_ZONE tick, records the names and survivor count, then enters RECOVERY for 420 ticks. The old ring is hidden and the next destination has not been drawn yet. On WARNING the next ring is revealed and held still for 180 ticks. Both phases allow movement and disable attacks, grabs, damage and lever use. ACTIVE_ZONE resumes with the full clock. Change the two durations in [gameplay.js](src/gameplay.js). Solo pause freezes the simulation. Online matches keep the shared server clock running. A decisive knockout or siren can end play before a scheduled transition.

The center lever opens after four seconds and closes twelve seconds before the siren. One available contestant within 2.55 m can press E to reverse the destination across the arena center. The current deck position and size stay continuous. The PA, captions and radar announce the change. With five seconds left the deck locks, the clock changes color and the audible countdown continues. The check uses the final positions after that tick's movement and combat.

If more than two survive The Crush, the arena runs a tighter 14-second tiebreak with no fresh lever use. If everyone misses, the same locked ring returns after the break for a seven-second recheck, unless two remaining fighters are due to enter The Last Stand. Only one recheck is allowed per zone. If everyone misses again, closest to the center wins. When multiple players hold a tiebreak platform, the closest two advance from The Crush and only the closest wins The Last Stand.

If simultaneous hits would eliminate the entire remaining field, that tick's knockouts are voided before publication. The tied contestants enter sudden death on 20 HP. A second such tie is decided by position. Earlier eliminations remain final.

All center decisions use distance to the marked center, then more damage dealt, more knockouts, more HP and finally the lower starting number for an exact tie.
