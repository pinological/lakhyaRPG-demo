# Lakhya: Fire Dancer Playground

A playable, destructible Kathmandu square in Three.js (WebGPU) and React.

    npm install
    npm run dev        # http://localhost:5179

| Input | Action |
|---|---|
| WASD, Shift, Space | Move, sprint, jump |
| Mouse, wheel | Look, zoom |
| Click or F | Fireball (every third one is bigger) |
| Q | Earth Splitter: leap slam with lava cracks |
| E | Ember Rush: fire dash that smashes through props |
| R | Agni Tandava: ultimate, needs a full charge (break things to fill it) |
| T, G, H | Rebuild the square, change quality, hide help |

## Where things live
- `src/game/pipeline.js`: SSGI, stochastic reflections, TRAA, bloom, grade
- `src/game/world.js`: arena, materials, damage, baked destruction
- `src/game/player.js`: animation, subsurface material, spring hair and cloth
- `src/game/fx.js`: flipbook fire and smoke, sparks, lava decals, fire column
- `src/game/engine.js`: skills, camera, input. Tuning: `CD` and `COST` at the top
- `source/`: TextureCraft project, rigged .blend (Mixamo bone names), props .blend
- `tools/`: scripts that made the textures, rig, props and flipbooks

## Destruction
Each prop is pre-fractured and its collapse baked at 15 FPS into `shatter.bin`. The GPU plays it back and blends frames, so breaking things costs no CPU physics.

## Credits
Animations: Quaternius Universal Animation Library (CC0). Textures: Poly Haven (CC0). Font: Rakkas (OFL). Sounds are synthesised in code.
