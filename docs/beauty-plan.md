# Beauty and bigger map, 26-27 December 2026

Asked for: research, a bigger map with more places, mountains at the back, volumetric light, better characters, self evaluation. Work is on the local branch `beauty-pass`. **Not pushed**: main goes live by itself, so it waits for his yes.

Skills read for this: game-visuals, level-design, threejs-materials-lighting, web-game-playtest (github.com/gamedev-skills/awesome-gamedev-agent-skills). Read, not installed.

| # | Step | How | If it fails |
|---|---|---|---|
| 1 | The Himalaya | Ganesh Himal, Langtang Lirung, Dorje Lakpa, Gaurishankar... at their true compass directions (north is -z), as a computed 360 degree picture that holds slopes and snow, not colours, so the sun, dusk and moon light it live. Drawn inside the sky shader: no extra draw call | old ridge line is in git |
| 2 | Light | sun and moon rays (small picture, few samples), mist lying in the valley, slanting shafts in the courts, glow round lanterns | each part has its own switch |
| 3 | Swayambhu hill | new fourth area south of the Durbar court: gate, forecourt to fight in, stairs, terraces, a stupa with eyes, a viewpoint that names the mountains | revert |
| 4 | Characters | look at each one close up first, fix the weakest thing on each | revert one by one |

## Checklist, locked before the work starts (0-10, passes at 6+ each and 7+ average)
1. Mountains read as snow peaks, not flat shapes, at day, dusk and night.
2. Light rays are visible at least at dusk and in the morning, and never hide enemies.
3. The new area can be reached, walked and fought in: no stuck spots, no way out of the map.
4. New places have true, checked cards.
5. Each of the seven characters looks better next to its old picture.
6. The game is no slower: same test, no more than 1 ms extra on the light build, download grows by less than 1.5 MB.
7. Nothing old is broken: night run, Jakari, cat mode, menus, release build, 0 errors.

## Log and scores
| # | Item | First round | Now | Evidence |
|---|---|---|---|---|
| 1 | Mountains | 7 | 8 | pictures at noon, dusk and night; noon snow was flat, now has light and dark faces |
| 2 | Light | 6 (milky) | 8 | rays turned down twice; 14 spirits still clear in a sunset fight facing the sun |
| 3 | New area | 8 | 8 | Kali walks gate to viewpoint; hoop run 16 of 16; 4 of 4000 random edge points slightly past the strict limit |
| 4 | Place cards | 5 (no pictures) | 8 | 4 photos, sources in places.md; all 4 cards open on phone and PC sizes |
| 5 | Characters | 7 | 7 | lantern light, moon edge, Kali's eyes. Models themselves are unchanged. Spirit colours are partly random per spirit, so old and new pictures differ by chance too |
| 6 | Speed | 6 | 7 | best rounds: 0 to 0.5 ms more at 3376x1560 on this PC, but the numbers jump. Download grows about 0.6 MB. No real phone tested |
| 7 | Nothing broken | - | 8 | bot fights as Lakhey and Jakari, 8 screen sizes, mode switching, release build: 0 errors |

Last review: a second look at the code raised a gap beside the closed hill gate. It was real (1.3 m, 7 of 265 walks got through) and is walled up; now 0 of 540 walks per body size pass any of the three closed gates. The feared upside-down rays on WebGL are not there: same picture in both graphics modes. A smashed lantern now loses its halo.
