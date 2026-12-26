# Lakhey: Fire Dancer Playground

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
- `src/game/fx.js`: eight fluid and flame animations on one sheet (`tools/build_flipbooks.py`), sparks, lightning, lava decals, fire column
- `src/game/engine.js`: skills, camera, input. Tuning: `CD` and `COST` at the top
- `source/`: TextureCraft project, rigged .blend (Mixamo bone names), props .blend
- `tools/`: scripts that made the textures, rig, props and flipbooks

- `src/game/landmarks.js`, `tools/build_landmarks.py`: the Basantapur monuments, sculpted by script in Blender 5.2 with contact shading baked into the corners
- `src/game/places.js`: the twelve places to find, and what is told about them. Sources: [docs/places.md](docs/places.md)
- `src/game/kali.js`: Kali at night. She finds the house under attack and fights beside Lakhey (10% of his punch at first, 60% at level five)
- `src/game/cull.js`: draws only what the camera can see and no building hides

To rebuild the monuments:

    blender -b --factory-startup -P tools/build_landmarks.py -- <empty folder>
    node tools/pack_glb.mjs <folder>/landmarks.glb public/models/landmarks.glb public/models/landmarks.bin

Copy `landmarks.json` from that folder to `public/models/` too.

## Destruction
Each prop is pre-fractured, and four different collapses are recorded at 15 FPS into `shatter.bin` by `tools/record_collapses.py` (Blender): it falls forward, drops straight down, leans over, or is blown out. The graphics card plays them back and blends the frames, so breaking things costs no CPU physics. Distant spirits die the same way, from four falls recorded while the game loads.

## The night and its enemies
- Twenty waves by night, at dawn, in sunshine and in rain, then Jakari (`src/game/run.js`). `src/game/jakari.js` holds his vines, thorns, leaves, drum and green shield.
- `src/game/asjakari.js`: playing as Jakari, eight waves against the fire dancers and Lakhey.
- `LOOKS` in `src/game/spirits.js`: tints, painted markings and eye colours, chosen per spirit on the graphics card. A new enemy needs its own rows there and one in `KINDS`.
- `tools/character/jakari/`: how his texture and skeleton were made.
- `steep` in `src/game/engine.js` builds shaders in the background behind the loading film, so the first frame does not freeze.

## Credits
Animations: Quaternius Universal Animation Library (CC0). Textures: Poly Haven (CC0). Mountains (`tools/build_himal.py`): contain Copernicus DEM © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved; and modified Copernicus Sentinel data 2020-2026. Pigeon: [“Low-poly pigeon”](https://sketchfab.com/3d-models/low-poly-pigeon-1707cf074a7e45fbbf621a886b4fb74e) by [TenderMeatPopsicle](https://sketchfab.com/salvation188), [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/), repacked with moving wings by `tools/build_pigeon.py`. Font: Rakkas (OFL). Sounds are synthesised in code.

## Night, weather and nature

- **Sky:** Poly Haven HDRI `kloppenheim_07_puresky` (CC0), stored as a cube-root encoded 4K JPEG (`public/tex/night_sky.jpg`) and also used as the environment light.
- **Trees:** Poly Haven `jacaranda_tree` (CC0), reduced from 3.9M faces by `tools/build_tree.py`; instanced, wind in the vertex shader. Fire burns the leaves off and they grow back.
- **Grass:** 130,000 instanced blades (64,000 in Light). Bends with the wind, parts around Lakhey, burns to stubble and regrows.
- **Weather** (`src/game/weather.js`): Clear, Mist, Rain, Storm. Changes by itself; press V to switch.
- **Particles** (`src/game/fx.js`): fire, smoke and sparks are ring buffers. The CPU writes a particle once; the vertex shader moves it.
- **Shared wind and wetness:** `src/game/env.js`.

The houses around the square break too. `source/lakhya.tcraft` (86 MB) is not in the repository.

Spirit image prompts: [docs/spirit-prompts.md](docs/spirit-prompts.md), and three more: [docs/spirit-prompts-2.md](docs/spirit-prompts-2.md)

Icon sheet prompts: [docs/icon-prompt-2.md](docs/icon-prompt-2.md), [docs/icon-prompt-3.md](docs/icon-prompt-3.md)
