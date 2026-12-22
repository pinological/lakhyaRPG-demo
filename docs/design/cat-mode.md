# Cat mode

Sections follow the design-system skill from Claude-Code-Game-Studios. Values are what the code uses today.

## Overview
You play Kali the Cat in the same square, by day. Nothing attacks and nothing can be lost.

## Player fantasy
Being a real cat somewhere beautiful. A quiet tribute to the real Kali, so she looks like herself: black, solid, no glow, no name floating over her.

## Rules
- She starts at a walk, breaks into a trot after about a second, and gallops while Run is held.
- Jump springs to the ledge ahead when one is within 3 m across and 3.1 m up. Otherwise it is a plain leap.
- Holding Jump at a taller wall climbs it. At the top she hops onto the roof.
- Swat breaks pots, urns and crates only. Houses are safe from her.
- Rest cycles sit, lie down, stretch. Left alone for 7 s she sits, and 16 s later she lies down. She purrs while resting, and the screen controls fade.
- 16 marigold garlands sit on walls, shrines and roofs. There is no timer.
- Pigeons fly when she comes close, sooner if she runs. Lakhey dances in the middle and turns to her if she sits by him.

## Tuning
| Value | Now | Where |
|---|---|---|
| Walk, trot, run (m/s) | 1.15, 3.35, 7.4 | `cat.js` update |
| Jump reach across, up (m) | 3, 3.1 | `cat.js` jump |
| Climb speed (m/s) | 3.1 | `cat.js` update |
| Step she walks over (m) | 0.36 | `STEP` |

## Edge cases
- Under eaves she walks through. Only a wall that reaches her height stops her.
- Letting go during a climb drops her back off the wall.
- She cannot leave the ring of houses.

## Done when
- A few minutes of random running and jumping never drops her out of the world or leaves her stuck.
- Paws stay planted at every speed.
