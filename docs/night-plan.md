# Night plan, 25-26 December 2026

Work happens on the local branch `night-fixes`. Prajwal said (25 Dec, late evening): commit and push when done, he plays it in the morning. Push to main only after the full checks pass.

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
| 7b | Graphics: soft shadows, anti-aliasing, a little motion blur | looks better, phones no slower (blur and soft shadows only where the device can take it) | revert |
| 6b | Research free SFX packs (helper) | shortlist with licences; no downloads without his OK | use sounds we have |
| 10 | Independent review | findings fixed or listed | list them |

Rules: one commit per step, build and a phone/tablet/PC check after each. A step that fails twice is put back and noted here, then the next one starts.

## Log
- Step 1 done 22:00: Kali rebuilt as one closed skin (0 open edges, was 16,572), textures baked again. Ten tail bones on a smooth curve.
- Steps 2 and 3 done 22:15: tail, looser walk/run, real eyes with slit pupils.
- Step 4 (skirt) done 22:35: eight cloth strips instead of two bones, legs push the cloth out.

User feedback 22:45 on the pictures: Lakhey looks too smooth/wet (raise roughness); Kali has diagonal stripes (code-drawn hair: remove, use the real texture) and does not look good enough yet (real face normals, fur, clean collar).
Second player comment (22:55, Instagram): too hard to read, too many things to look at. Do with step 7: fewer things on the HUD, clearer damage numbers (keep them, he likes them), calmer effects.
- Steps 1-4 polished after feedback, step 5 (marigold garlands and hoops) done 23:10. Clip uploads/kali-moves.mp4 sent.
- Step 6 (sounds) done 23:25: own paw and foot sounds, run differs from walk, buttons, coos, wings, shrine bell. No packs downloaded (sites blocked the helper, and downloads need his OK).
- Step 7 done 23:40: smaller death effects and blasts, damage numbers add up per spirit, HUD quieter.
- Step 8 done 23:55: invisible stuck spots in the square 128 -> 11, round corners, trunk only when up on a tree bed.
- Step 9 (graphics) done: softer shadow edges at the same sample count, dash-only blur on PC (off on phones), 4x AA was already on. Jakari mode, death fall tested OK.
- Jakari's side tasks reworded. Production build passes. Step 10 (review) running; after it: final checks, then merge to main and push (approved by him), then the live check.
- Step 10 done: 8 findings, 3 were false alarms, real ones fixed. Found by the test fights: camera went into his hair with a wall behind him (also in the live game); it now rises over him.
- Step 11: merged and pushed to main (he approved the push before sleeping).
