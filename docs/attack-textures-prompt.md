# Attack textures (Nano Banana Pro)

Two sheets for attacks that happen on or come out of the ground. The game adds their light on top of the stones, so **black means see-through**. That is why both sheets need a pure black background.

Attach the first icon sheet (`tools/icons/painted.jpg`) for the style, and a screenshot of the game's stone square so the light suits it.

## Sheet 1: marks on the ground, seen from straight above

Settings: aspect ratio **1:1**, **4K**. Save as `public/tex/ground_marks.png`.

```
Create ONE game effects texture sheet: a perfectly regular grid of 16 square cells, exactly 4 columns and 4 rows, on a 1:1 canvas. No lines between cells. Every cell shows one glowing ground effect seen from directly above, perfectly flat like a decal, with no perspective and no tilt. Each effect is centred, fills 86% of its cell and fades smoothly to pure black #000000 before the cell edge. Everything that is not light is pure black #000000.

Style: hand-painted anime action RPG spell effects with Newari ornament: crisp bright inner lines, soft coloured falloff, bold shapes that read at a glance. No stone, no floor, no texture behind the effects, no characters, no text, no letters, no numbers, no watermark.

Row 1, Lakhey's fire, white-hot core to orange to deep red, left to right:
1. star-shaped cracks filled with molten lava, thick in the middle and thin at the tips
2. a circular shockwave of flame, an even ring with small flame tongues pointing outwards, empty black centre
3. a round mandala of eight flame-shaped lotus petals with thin gold line work
4. one straight crack of lava running from the bottom to the top of the cell, jagged, with small side cracks

Row 2, Jakari's forest, white-green core to leaf green to dark green, left to right:
5. thick roots spreading outwards from the centre in all directions, with thorns, glowing along their edges
6. a circular shockwave of green sound, three thin rings close together with tiny leaves between them, empty black centre
7. a round mandala of vines and leaves around a small drum skin seen from above
8. one straight line of thorny roots running from the bottom to the top of the cell

Row 3, warnings, left to right:
9. a clean pink-red warning circle with a double rim and small notches, very faint fill
10. a clean pink-red warning lane, a tall straight rectangle with arrow notches pointing up, very faint fill
11. a clean pink-red warning fan, a 90 degree wedge opening towards the top, very faint fill
12. a clean leaf-green warning circle made of a thorny vine, very faint fill

Row 4, spirits and Kali, left to right:
13. a violet ghost-fire scorch: a ragged round pool of violet flame light
14. three parallel violet claw marks, curved, sharp at both ends
15. a pale moonlight ring with small stars and cat paw prints around the rim, empty black centre
16. a blue-white lightning burn: thin branching lines spreading outwards from the centre
```

## Sheet 2: bursts out of the ground, seen from the side

Settings: aspect ratio **3:2**, **4K**. Save as `public/tex/ground_bursts.png`.

```
Create ONE game effects animation sheet: a perfectly regular grid of 24 square cells, exactly 6 columns and 4 rows, on a 3:2 canvas. No lines between cells. Each ROW is one animation of six frames, read from left to right. In every frame the effect is seen straight from the side, stands on the same invisible ground line 8% above the bottom of its cell, is centred on the same vertical axis and stays inside its cell. The background is pure black #000000 everywhere.

The six frames of every row: 1 small first spark at the ground, 2 fast growth, 3 full height and brightest, 4 full width, beginning to break apart, 5 thin torn pieces, 6 last faint wisps, almost black.

Style: hand-painted anime action RPG effects, bold clear shapes, bright core, soft coloured falloff, same drawing style and same light in every frame. No ground, no stones, no characters, no text, no letters, no numbers, no watermark.

Row 1, fire pillar: a column of flame bursting upwards, white-hot core, orange and deep red edges, embers flying off
Row 2, thorn burst: glowing green light and sharp leaves thrown upwards in a fan, white-green core, with no solid thorns
Row 3, drum dust: a low, wide, warm golden dust wave rolling out to the left and right
Row 4, ghost fire: a twisting violet flame rising like a spirit, pale violet core
```

## If something comes out wrong

```
Keep this exact sheet, grid, sizes and style. Change only cell [5]: view it from directly above, and make everything around the effect pure black #000000.
```

Check these before sending the sheets: the grid is even, the rings are round and not oval, and the background is really black and not dark grey.
