# Combat in Compound 09

The server and solo client run the same 60 Hz simulation. Each fighter starts with 100 HP and 100 stamina. Spending pauses recovery for 32 ticks. Recovery then restores 15.6 stamina per second while free.

| Action | Stamina | Timing | Effect |
| --- | ---: | --- | --- |
| Punch | 15 | Hits after 8 ticks, cooldown 28 ticks | 5 damage and a short stagger in a forward cone up to 2.43 m |
| Grab | 27 | Catches after 10 ticks, up to 2.05 m | Holds one rival for 31 ticks before an automatic shove |
| Shove | Included | Turn during the hold | 4 damage and a launch in the chosen direction |
| Escape | 14 | Press Space while caught | Break contact and gain temporary grab immunity |
| Dodge | 23 | Cooldown 68 ticks | Evade a strike and travel about 3.7 m |

Steer attacks with movement. Aim assist selects a nearby opponent before a strike. A punch hits the nearest eligible fighter in its cone. Simultaneous punches can trade. Hit recovery protects against repeated stun, while subsequent hits can still deal damage. A third fighter can punch the grabber to interrupt a throw.

The four interior timber barriers block movement and attacks. Two punches or a sufficiently forceful impact break the wood. Eighteen outer rail sections guard against ring-outs. A strong outward launch can smash a rail and eliminate the victim. Walking into a gap alone does not count as a ring-out. A hard knock off the moving deck costs 3 HP in the early phases or 7 HP during the duel.

Character bruises, ragdolls, debris effects and camera motion are visual feedback. Blood intensity controls optional particles and temporary surface marks independently of combat. The WebSocket server resolves hits, costs, movement, knockback, eligibility and eliminations from player inputs.

## Equipment

| Kit | Damage | Startup ticks | Reach | Stamina | Knockback | Attack interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fists | 5 | 8 | 2.43 m | 15 | 12 | 28 ticks |
| Club | 8 | 17 | 2.88 m | 26 | 18 | 49 ticks |
| Shield | 4 | 11 | 2.22 m | 17 | 15 | 34 ticks |
| Baton | 4 | 6 | 2.65 m | 14 | 8 | 24 ticks |

A ready shield facing an incoming strike automatically spends 10 stamina and reduces the hit to 1 damage. The brace has a 22-tick cooldown. Grabs bypass it. The long club windup gives opponents time to evade and retaliate. The fast baton sacrifices impact. Grab, escape and dodge rules are shared by all kits. The authoritative server reads a fixed kit ID for each fighter and looks up these values in src/progress.js.
