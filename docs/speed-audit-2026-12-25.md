# Speed audit, 25 December 2026

Nothing here is published. All of it is on this PC only.

## The short answer

On a slow phone the game was held back by the processor, not by the graphics chip. In a fight with 12 spirits, each picture now takes about a quarter less work than in the live version, and players download 19.4 MB before the first game instead of about 21.5 MB (it would have been 22.6 MB with the new music).

The times come from a PC browser slowed down six times to act like a weak phone. **None of this has been tried on a real phone yet.** Single runs jitter, so read the numbers as "about".

| Fight with 12 spirits, two runs each | Live now | Tonight |
|---|---|---|
| Game logic per picture | 10.0 and 11.5 ms | 6.1 and 5.6 ms |
| Preparing the drawing | 23.3 and 30.9 ms | 21.8 and 22.7 ms |
| Together | about 38 ms | about 28 ms |
| Download before play | about 21.5 MB | 19.4 MB |

60 pictures a second allows 16.7 ms each. A phone as slow as the simulated one still will not reach 60 in a big fight. The game then lowers its sharpness, but that helps the graphics chip and not the processor.

## What was slow, and what changed

| Found | Changed | Effect |
|---|---|---|
| The glow drew 12 pictures one after another, every frame | Own glow with 5 small ones (`src/game/glow.js`), light graphics only | 16 to 20% less drawing work on WebGPU, 5 to 12% on WebGL. Looks the same side by side |
| Every flame, spark, smoke puff and scorch mark was drawn twice | Drawn once | About 6 fewer draws per picture |
| Each spirit was checked against every building in town | Only the ones near it (`near()` in `src/game/world.js`) | Same answers in 60,000 random tests, apart from 0 to 5 per run |
| Tree trunks had 9,700 triangles each | 3,900 near, 1,600 for those behind the houses | About 30,000 fewer triangles in view, and closer to the original shape |
| The buttons and bars were laid out again 8 times a second even when nothing changed | Only when something changes | About a third less in a fight, nothing when idle |
| Everyone waited for the music to download | It comes after the game starts, and never if music is off | 2.7 MB less waiting |
| The flame picture was a 1.2 MB PNG | WebP with exactly the same pixels, 0.6 MB | 0.6 MB less. The original is in `source/` |

Agni Tandava was made faster earlier, in `src/game/fx.js`.

## Also fixed and added

- The golden "hold this ground" light in the Temple Court covered most of the screen when you stood in it. It is still a beacon from far away and fades as you come close.
- Music on iPhones: a player must be started by a tap, so a blink of silence starts inside the tap and the music follows. Works in a PC browser. **Needs a check on an iPhone.**
- A **Share your night** button on the end screen. It opens the phone's share sheet, or copies the text where there is none.

## Checked and fine

- No leaks: memory stayed at 107 to 108 MB over six rounds of night, ultimate and cat.
- Light graphics on WebGPU and WebGL, and Ultra, run without errors. The build passes.

## What could come next, biggest first

1. Fewer draws. There are still about 105 to 145 per picture, and that is most of what is left. Joining the wood, stone and brick parts of each building into one mesh would help most, but it touches how houses break, so it needs care.
2. The recordings of collapsing houses are 2.1 MB to download. They could be fetched during the first wave.
3. A lighter mode for very weak phones that holds a steady 30.
