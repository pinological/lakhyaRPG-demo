# Night plan, 25-26 December 2026

Work happens on the local branch `night-fixes`. `main` and the live site stay as they are until Prajwal says yes. Nothing is pushed.

| # | Step | Done when | If it fails |
|---|---|---|---|
| 1 | Close Kali's cracks (Blender) | no open edges along the coat, close-up shows no pale lines | old kali.glb is in git; draw a dark inner skin behind the cracks instead |
| 2 | Tail and rig weights | tail bends in a smooth curve in every pose | keep old weights, soften the bend in catrig.js |
| 3 | Kali's movement | spine, shoulders and head move in walk, trot, run, jump; paws do not slide | keep the old gait values |
| 4 | Lakhey clipping | fewer hand/leg points inside skirt and hair, Kali steps round him | revert that part only |
| 5 | Marigold garlands | made of flowers, same draw calls | revert |
| 6 | Sounds | own paw sound, run differs from walk, button sounds, pigeons | revert |
| 7 | Particles | spirits stay visible in a group of deaths | revert |
| 8 | Invisible walls | Lakhey can go where it looks free | revert |
| 9 | Small-text font | bundled, small, free licence | keep Segoe UI |
| 10 | Independent review | findings fixed or listed | list them |

Rules: one commit per step, build and a phone/tablet/PC check after each. A step that fails twice is put back and noted here, then the next one starts.

## Log
