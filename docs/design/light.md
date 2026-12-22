
## Reflection pictures
`public/tex/probe_night.webp`, `probe_day.webp`, `probe_court.webp`: six 256 px sides each, stored as the square root of the light (times 8). They used to be taken while loading, which cost up to 37 s on WebGPU.
After a visible change to the square, paint them again: in the dev server console, call `bake(__game, [__game.player.root, __game.kali.root])` from `src/game/light.js` and save the three canvases.
