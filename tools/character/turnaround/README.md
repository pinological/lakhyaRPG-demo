# A spirit from a three-view picture and a Tripo model

`<name>.json` next to these scripts holds the character's joints, skirt, and what is painted where. `W` is a working folder with `ref.jpg` (front, left, back) in it.

1. Model to `W/src.obj`: `node unpack.mjs` for a meshopt GLB, or `blender -b -P unpack_fbx.py -- W` for FBX.
2. `python pick.py W <copy 0-2> <height> <y|z>`: Tripo often returns three copies side by side; this takes one.
3. `TOOLS=.. WHO=Name blender -b -P prep.py -- W`: unwrap.
4. `python views.py W`: line the three views up with the model (check `W/views.jpg`).
5. `python bake.py W Name`: paint (check `W/look.jpg`).
6. `blender -b -P rig.py -- Name ../rig.py W <AnimationLibrary.gltf> W/name.glb`: skeleton, weights, cloth strips, motions.

Then `public/models/name.glb`, `public/tex/name_{albedo,orm,normal,emissive}.jpg`, and a row in `KINDS` and `LOOKS` in `src/game/spirits.js`.
