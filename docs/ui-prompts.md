# Health bar and game UI (Nano Banana Pro)

Two sheets. The centres stay **empty** because the game fills the bars and writes the numbers and words itself, in any language and at any size.

Nano Banana cannot make see-through pictures, so everything sits on flat magenta. Claude removes that and cuts the sheet up.

Attach to both: the Lakhey artwork, the Jakari artwork, and the first icon sheet (`tools/icons/painted.jpg`) for the style.

## Sheet 1: life and boss bars

Settings: aspect ratio **4:3**, **4K**. Save as `public/ui/bars.png`.

```
Create ONE game UI sprite sheet of six long horizontal bars, stacked in 6 equal rows on a 4:3 canvas, one bar per row. Every bar is perfectly horizontal, centred in its row, 92% of the canvas width, with clear empty space above and below it. The background, and the inside of every empty channel, is one flat solid magenta #FF00FF.

Style: Newari paubha painting and gilded copper repousse from Kathmandu, mixed with a modern action RPG interface. Thin, elegant frames, fine dark outline, aged antique gold, small lotus and flame details only at the ends, never along the middle. Straight-on flat view, even light, crisp clean edges. No text, no letters, no numbers, no drop shadow, no glow spilling onto the magenta.

Row 1, player life frame: a slim gold frame with a long, straight, EMPTY channel of even height. At its left end a round medallion with the attached Lakhey mask, fierce, seen from the front. At its right end a small gold flame tip.
Row 2, Jakari life frame: the same frame and the same channel size as row 1, but in dark carved wood wound with a thin green vine. At its left end a round medallion with the attached Jakari's face. At its right end one green leaf tip.
Row 3, boss frame: a wider, heavier, symmetrical gold frame with a long EMPTY channel, a small fierce horned guardian face in the exact middle of the top edge, and a trident-shaped tip at each end.
Row 4, life filling: a solid rectangular strip with no frame, deep crimson at the bottom edge to bright ember orange at the top edge, with soft painted flame texture. Even from left to right so it can be cut at any length.
Row 5, forest filling: the same solid strip in deep forest green to bright leaf green, with soft painted leaf vein texture. Even from left to right.
Row 6, shield filling: the same solid strip in pale jade to clear blue-green, with soft painted water ripple texture. Even from left to right.
```

## Sheet 2: buttons, rings and panels

Settings: aspect ratio **4:3**, **4K**. Save as `public/ui/kit.png`.

```
Create ONE game UI sprite sheet: a perfectly regular grid of 12 pieces, exactly 4 columns and 3 rows, on a 4:3 canvas. Every cell is the same square size, with no lines between cells. Each piece is centred and fills 84% of its cell. The background, and every area described as EMPTY, is one flat solid magenta #FF00FF.

Style: Newari paubha painting and gilded copper repousse from Kathmandu, mixed with a modern action RPG interface. Thin, elegant frames, fine dark outline, aged antique gold, dark plum enamel. Ornament only at corners and tips, so the middle stays calm. Straight-on flat view, even light, crisp clean edges. No text, no letters, no numbers, no drop shadow, no glow spilling onto the magenta.

Row 1, left to right:
1. joystick base: a wide, very thin gold ring with four tiny lotus petals at top, right, bottom and left, EMPTY centre
2. joystick knob: a solid round dark plum disc with a gold rim and a simple engraved lotus
3. skill button ring: a thin gold ring with a small flame at the very top, EMPTY centre
4. ultimate ring: a thicker gold ring of twelve small flames pointing outwards, EMPTY centre

Row 2, left to right:
5. map frame: a round gold frame with a tiny pagoda roof at the top marking north, EMPTY centre
6. pause button: a solid round dark plum disc with a gold rim and two upright gold bars
7. counter plate: a wide, low, solid dark plum plaque with a thin gold edge and rounded ends, plain empty surface
8. combo badge: a solid eight-pointed gold and crimson star burst with a plain dark round centre

Row 3, left to right:
9. panel: a solid square of dark plum with a thin gold border and a small lotus in each of the four corners, straight plain edges between the corners, plain empty surface
10. gift card: a solid tall rectangle of dark plum with a thin gold border, a small arched temple window shape at the top and a plain empty surface below
11. main button: a wide, solid ember orange plaque with a thin gold edge and a small flame at each end, plain empty surface
12. Jakari button: the same plaque shape and size as piece 11, in deep forest green with a small leaf at each end, plain empty surface
```

## If a piece comes out wrong

```
Keep this exact sheet, layout, sizes, style and background. Change only piece [3]: its centre must be completely empty and filled with flat magenta #FF00FF.
```

If the bars in sheet 1 are uneven, ask again rather than accept it: rows 1 to 3 need straight channels, because the game slides the filling along inside them.
