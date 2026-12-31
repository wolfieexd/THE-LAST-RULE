# Opponents

Seven bots fill unused starting slots. Disconnected players become bots. Every four to eight simulation ticks a bot updates its movement direction, facing and action buttons. Humans and bots use the same combat resolver, stamina costs, acceleration, reach, recovery and collision constraints.

Individual styles vary pursuit, threat response and willingness to leave the deck for the lever. Bots target weakened opponents when there is time, dodge telegraphs, try to break holds and aim throws away from safety. Close to the siren they converge on the ring, reserve stamina and look for a last shove. Threats near the rim and standing timber affect their routes. All steering uses the current deck after a rewrite.

The benchmark runs both sides of combat through the simulation. It supplies no scripted elimination order or winner. Local decisions can still be beaten by feints and late changes of direction.

## Solo selection

The initial tier is Rookie at levels 1–2, Contender at 3–7 and Veteran from 8 onward. Average placement across the last five finishes can shift the tier by one. Average third or better raises it. Average sixth or worse lowers it.

Rookies fight barehanded, re-evaluate every eight ticks and delay lever attempts. Contenders mix in a shield and club. Veterans choose from all kits, readjust every four ticks, lead the moving ring, steer around barriers sooner, judge whether a reversal disadvantages a nearby rival and grab more often against shields. All start with 100 stamina and HP. Ranked uses a separate rating and standard bot logic.

## Positioning

Bot decisions record their current tactic. During recovery they spread out without access to the next destination. On warning they move toward the revealed ring and route around intact timber ends. A shield carrier can stop to brace against an incoming blow. Fighters can break contact when injured or exhausted, and rookies leave longer openings between attack opportunities. All commands go through the same movement, stamina, range and cooldown checks.
