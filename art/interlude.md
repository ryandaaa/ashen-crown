# Interlude 1 assets — Bread Before Midnight

Owner: Kiro (art). Consumer: the interlude code (`src/interlude.js`, `src/interludeScene.js`). Generator: `python3 art/interlude.py` from the project root. It writes only `public/art/interlude_*.png`. `--sheet out.png` also writes a 2x contact sheet for review. The seed is fixed, so the output is stable.

Story source: `docs/CHAPTER_3.md`, section "Selingan 1", and `docs/WEST_GATE_NIGHT.md`. Bible rules that bind the art: Kael's face is never shown, the interlude never says "twelve", the agreement or the king, and the gate passage has no blood.

Status column: `verified` means the file is rendered, was checked at zoom in the contact sheet, and was composited on the ground and with the actors at the positions the code uses.

## Look, and why

The defaults to avoid here are a uniform blue night filter laid over daytime art, moonlight, and torch-carrying knights.

- **Night is made of lamps.** The ground and walls go to the plum-black of the Emberfall outline family (`201a30`), not to blue. Colour comes back only where a window, a lantern or a hearth throws it, and it falls off in dithered steps with a visible 2x2 pattern, like the other maps. After forty days of siege, lamp oil is the scarce thing, so most windows are dark and shuttered and a few are lit. That gives the street its rhythm and its alcoves for hiding.
- **Cold belongs to two things only.** Kael's blade and the river. Everything else is warm or neutral until dawn, so the blue glow on Kael's back and the blue spark under the cloaks are the only cool accents in their scenes.
- **Dawn is not night with the lights on.** The gate passage goes to a flat ash-lilac and slate with one thin peach band at the horizon, thick dithered fog, and no cast shadows (the sun is not up).
- **The patrol is the town watch, not the Royal Guard.** Different values, so they read apart at night when hue is lost: oiled-leather brown and grey wool, a plain kettle hat with no plume, a shorter cloak, tallow-yellow trim. They carry a **dark lantern** (tin, horn panes, a sliding shutter). The cone is the shutter opening: narrow and low while patrolling, wide when the guard comes to ask.
- **The cart has no apples.** Cart for 40 days of siege: flour-dusted boards, a grey bread cloth, loaves in two shapes (round boule scored with a cross, long batard) each slightly different. Under the cloth there are two lumps that are not bread.
- **Details that carry the story without text:** forty chalk strokes on the baker's door frame (the siege, a day per stroke, one stroke per ration), twelve wall pegs in the company kitchen with nothing on them but a child's coat, a wooden horse on the floor, a dark mark on the hearth stone where the cauldron stood. The pegs are the one place the number twelve appears. It is a picture, not a word. Remove the pegs if the owner wants the number kept out of the interlude entirely.

## Conventions

- Same as the other sheets: native pixels, no smoothing, draw at scale 1, light from the upper left, unless a light source in the picture says otherwise (then it says so in the table).
- Character sheets use 144x144 cells, feet at **(72, 110)** of the cell when the renderer centres them (`drawImage(im, frame*144, row*144, 144, 144, -72, -110, 144, 144)`). They face **right**. The renderer flips them for left.
- Backdrops are drawn at the exact size and position `src/interludeScene.js` uses. Do not resize them. The size and the world position are in the table.
- Edges: every backdrop except the kitchen fades to transparent over its outer 24 px with an ordered dither, and the ground colours match the code's night cobbles (`#141826 #1c2132 #23293c #3a4460`), so a viewport fill of the same cobbles or a flat `#0a0e1a` hides the seam. The kitchen is an interior and has hard walls.
- Warm light is baked into the PNGs as stepped, dithered pools (lamp, window, hearth, candle). The code may add animated flicker on top. It must not need to add the pools to be readable.
- Nothing has a ground shadow baked in except where a prop is part of a backdrop. The code draws the oval shadows under actors.
- Palettes: Emberfall `201a30 593037 a65336 ffc46a` plus the cottage tones, as in `narrative.py`; the knight palettes from `knight.py` for the guard and Kael; the Ironhold slate ramp for the river and the gate stone.

## Characters

Directions: the interlude renderer draws every actor facing right and mirrors it for left (`scale(dir, 1)`), and it has no up or down facing. So the sheets hold **one direction, right, plus the mirror**. A back-facing cart sheet would need the renderer to pick it, so it was not drawn. Kael's and the watch's back frames are the exception because the market scene uses them.

| File | Size | Layout | Use | Status |
| --- | --- | --- | --- | --- |
| `interlude_cart.png` | 864x1008 | 6 columns x 7 rows of 144x144. **Row = loaves left, 0 to 6.** Columns are the walk cycle, column 0 is also the standing pose. | Odile pushing the cart, facing right. Odile's feet are at cell x 58, the cart is ahead of her. The renderer places the cell at `x + 14*dir`, so she stands on the player position. Loaves go from the back first: row 5 is row 6 with the last loaf gone. | verified |
| `interlude_cart_hide.png` | 288x1008 | 2 columns x 7 rows, same rows as above. | Space held in shadow. Odile crouched against the cart, cloth pulled forward, breathing frame pair. Not wired yet. The current code only offsets the walk frame down. | verified |
| `interlude_odile.png` | 576x288 | 4 columns x 2 rows of 144. Row 0 idle (front three-quarter, face visible, breathing), row 1 crouched. Cell 0 of row 0 is the **dialogue portrait**: `scene.portrait` crops (50, 33, 48, 48), so the head and shoulders sit there. | Portrait for the speaker `Odile` (`main.js` maps it to this name), and an idle pose. Odile: kerchief over a black braid, flour to the elbows, quartermaster's satchel with tally sticks, apron over a company wool coat. | verified |
| `interlude_patrol.png` | 1152x432 | 8 columns x 3 rows of 144. Row 0 walk with the lantern low (**the row the code plays**). Row 1 look: lantern up, head turning. Row 2 ask: shutter open, free hand out. | Town watch patrol. Measured from the feet point: the lamp glass is at about (+18, -21) in row 0, (+18, -40) in row 1 (lantern raised) and (+16, -20) in row 2. The glass is the brightest pixel group (`fff6c8` and `ffe971`). | verified |
| `interlude_watch.png` | 1152x864 | Same 8x6 layout as `guard.png` (row 0 idle, 1 run, 2 slash, 3 to 5 the same seen from behind). | The marching watch soldiers behind Kael, in watch colours instead of Royal Guard bronze and plum. No lantern. Not wired yet, the market code reads `guard.png`. | verified |
| `interlude_cone.png` | 192x192 | 2 rows of 192x96. Row 0 patrol cone, row 1 ask cone (wider, hotter). Origin (6, 48) at the left edge, pointing right. | Optional replacement of the gradient cone: stepped, dithered light on the ground, flattened to the iso ratio. Not wired yet. | verified |

Reused, not redrawn:

- **Kael from behind.** `kael.png` row 4 (back run) is used as it is by the market code. All 16 back frames (rows 3 and 4) were checked: the helmet is closed from behind, the red cape sits over the neck, and the blade glints over the right shoulder. No face shows in any of them. With the code's blue glow added, the cold light is the only cool thing in the market. No new art needed.
- **Varric at the river gate.** `varric.png` row 0, graded for the night. The horned helm is closed, so his age does not show. A younger, bare-headed Varric would need a new 8x6 sheet and the owner's call on his look. Not done.

## Backdrops

World position is the top left corner where `interludeScene.js` calls `drawImage`.

| File | Size | World position | Content | Status |
| --- | --- | --- | --- | --- |
| `interlude_kitchen.png` | 420x260 | (0, -140) | The company kitchen, interior, three-quarter view. Back wall from y -140 to -52, floor y -48 to 78, front wall below. Hearth at x 48 to 130 (low embers, cauldron mark), shelf and bread rack x 150 to 242, door to the street at x 308 to 356 with cold street light coming in, twelve pegs on the back wall, a long table with stools pushed back, barrels, flour sacks, candles at (156,-118), (240,-118), (294,-52). Walkable floor x 46 to 330, y -30 to 52 stays clear. | verified |
| `interlude_street.png` | 1020x320 | (0, -220) | **Transparent PNG, drawn over the code's cobbles.** Night Emberfall frontage along the north edge: three houses from the night-graded set below (cottage, bakehouse with the chalk strokes, tavern), a lean-to cart shed in the fourth alcove with a handcart in the dark, two lit lamps and one dead lamp between the houses, a rain barrel, a crate and a second barrel by the tavern, and warm pools on the ground under the lit lamps and doors. Most windows are dark (lamp oil ran out first). Upper floors dissolve into the dark with a dither, because the image is only 190 px tall above the walls. Wall base is at y -44. The four alcove zones (x 145 to 241, 365 to 461, 585 to 681, 795 to 891, y -56 to -4) each have something dark above them: the cottage door and porch, the bakehouse door, the tavern door, the open cart shed. The last 190 px of the left and right ends are bare so the code's cobbles show. | verified |
| `interlude_street_b.png` | 1020x320 | (0, -220) | **Alley 2, the cooper's lane.** Same format as `interlude_street`: transparent, wall base at image y 176, the same four alcove zones (x 193, 413, 633, 843), the same fade at the top and bare ends. No bakehouse and no chalk strokes. The fronts are drawn for this strip, not regraded from the day sprites, in the four tones the night houses end up in (`1a1424 271d33 372a41 4e3a4c`). Left to right: **193** the cooper's workshop, open to the lane under a lean-to, with iron hoops on the back wall, a drawknife bench, shavings on the floor and a half-raised barrel (staves flared round an iron hoop) over a coal basket, the only low red fire on the street; **413** the cooper's house, one window lit, an iron hoop nailed over the door as his sign, a rain barrel; **633** **a house with a covered passage through it**: a tall arch in the gable face, a second paler arch far inside, the upper floor framed on two corbels over it, a dead lantern on an iron arm; **843** a roofed stave store with four bound stave bundles standing like tents and hoops stacked on the beam. Lamps at x 96 (dead), 550 and 958 (lit); three barrels and a crate on the ground. | verified |
| `interlude_street_c.png` | 1020x320 | (0, -220) | **Alley 3, the chandlers' row.** Same format, no bakehouse, no chalk. **193** a shuttered two-storey chandlery: every shutter closed, one seam of lamp light between the leaves of an upper one, the door barred with a blank paper slip nailed on it, a bundle of dips hung from an iron arm as the sign, and a dipping rack by the door with two rows of drying candles; **413** a long garden wall of coursed stone with a roofed well in front of it and a crate (the roof is the dark over the alcove); **633** the rendering house: low, a huge chimney, an open doorway showing a cauldron over banked coals (dim embers only, so the alcove stays dark), tallow cakes stacked at the wall; **843** a hay barn with the loft door open on a heap of hay, a hoist beam out of the gable, shut double doors and three bales along the wall. Lamps at x 96 and 550 (lit) and 958 (dead); a crate and a barrel. | verified |
| `interlude_shadow.png` | 96x52 | each alcove zone, `SHADOW_ZONES` | Alpha only: a stepped dark pool, denser at the wall side. The code draws it at 0.72 alpha over the radial gradient. | verified |
| `interlude_market.png` | 620x420 | (-40, -240) | Market crossing at night. Cobbled ground with the cross street 116 px wide, centred on world x 278, running the full height. Corner buildings: tavern (left, behind x 20 to 202), tower (345 to 490), cottage (370 to 535), lamps at x 206 and 358 with warm pools, a closed market stall with its awning rolled and tied, crates and a barrel at x 110 to 190, wheel ruts in the street. No actors. The code draws the watch, Kael and the bell ripple. | verified |
| `interlude_river.png` | 560x380 | (-30, -210) | River gate. Stone quay on the west, a wooden landing stage projecting east, black water with cold ripples, the gate arch and water stair in the north wall (x 228 to 380), a lantern post at x 329 with a warm pool on the planks, the waiting rowing boat at (414, 20) with its bow towards the landing, three hooded shapes already sitting low. The boat is static in the PNG. Varric is drawn by the code at (288, 6). | verified |
| `interlude_gate.png` | 540x380 | (-40, -230) | West-gate passage at dawn. The gate tunnel mouth at x 190 to 422, a tower foot on the left, ash-lilac cobbles with dew, fog bands baked in as dither, a raised portcullis, dropped pike shafts, a kettle hat, a knocked-over lantern with a dead flame, straw. **No cloaks, shields or the heap**: the code draws those at fixed positions, and the heap at (296, 12). No blood, no bodies. | verified |
| `interlude_cloak.png` | 44x24 | drawn at `(dx-22, dy-12)` | One folded watch cloak, grey-green wool, seen on the ground. | verified |
| `interlude_shield.png` | 36x22 | drawn at its centre | One round watch shield lying face up, a tallow-yellow stripe. Not wired yet, the code draws shields as ovals. | verified |
| `interlude_gauntlet.png` | 56x40 | drawn at `(hx-28, hy-28)` | Kael's steel gauntlet, fingers half curled, palm down, with a pin of blue spark at the knuckles. This is frame 0 of the strip below. | verified |
| `interlude_gauntlet_spark.png` | 224x40 | 4 frames of 56x40 | The spark rising from the gauntlet: knuckle spark, short arc, long arc, fading. Not wired yet. | verified |

## Night house set

| File | Size | Use | Status |
| --- | --- | --- | --- |
| `interlude_night_cottage.png` | 230x275 | `cottage.png` regraded for night. Same pixels, same anchor. | verified |
| `interlude_night_tavern.png` | 301x384 | `tavern.png` regraded. | verified |
| `interlude_night_bakehouse.png` | 208x232 | `narrative_house.png` regraded, with the forty chalk strokes on the door frame. Anchor as in `narrative.md` (front foot at (114, 230)). | verified |

How the regrade works: every pixel is mapped by its luminance onto a night ramp (plum-black to dusty rose to straw), roofs and plaster lose most of their saturation, and the window pixels (the bright yellow-orange the cottage uses for glass) are kept warm and pushed brighter, so they become the light of the street. A window is lit or dark by a seeded pick. Lit windows get a dithered warm pool on the wall beside them.

## Notes for the integrator

- **Alley strips b and c (wiring).** `drawStreets` in `src/interludeScene.js` draws `interlude_street` for all three alleys at `(ax, -220, 1020, 320)`. Use `interlude_street` for alley 1, `interlude_street_b` for alley 2 and `interlude_street_c` for alley 3, for example `const strip = imgs[['interlude_street', 'interlude_street_b', 'interlude_street_c'][i]] ?? imgs.interlude_street`, and add the two names to `INTERLUDE_OPTIONAL_FILES`. Nothing else changes: the alcove zones (`ALLEY_LOCAL_SHADOWS`), the lamps at 1065, 1345 and 1615 and the wing houses (`alleyWings`, which already leave the bakehouse out of alleys 2 and 3) fit as they are. A composite of each alley as the code draws it: `python3 art/polish_preview.py DIR`.
- **Generation order matters.** `interlude_street` and `interlude_market` read the three night house PNGs back from `public/art/`, so the generator writes them first (the order of `OWNED`). `--only` with a backdrop name needs those files to exist already.
- **Reused sprites are not copied.** `interlude_watch`, the cart and the patrol are the only new bodies. Kael (back frames) and Varric come from `kael.png` and `varric.png` at runtime.

- The kitchen, market, river and gate branches in `interludeScene.js` skip the cobble fill when the PNG is present, so the viewport outside the image is not painted. Fill it first with `#0a0e1a` (or the cobble pattern) or the previous frame shows through.
- `interlude_cart.png` is read with `rows = round(height / 144)` and `row = min(rows - 1, loaves)`. It needs 7 rows. The file has them.
- The portrait crop for `interlude_odile` is fixed at (50, 33). Do not replace it with a sheet whose first cell is a full-body idle drawn lower or higher.
