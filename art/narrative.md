# Narrative assets — chapters 1 and 2

Owner: Claude (art). Consumer: Kiro (code, story). Generator: `python3 art/narrative.py` from the project root. It writes only `public/art/narrative_*.png`. It does not touch any other sprite. `--sheet out.png` also writes a 2x contact sheet for review, `--preview-new DIR` writes composites of the two after-the-raid layers (sword, shutter) over the sprites they belong to.

Beats covered: *The King's Road · Who is still outside?* (the sixth door) and *The Broken Oath · The man Varric buried* (Kael's own grave). Shared motif: **the knock** (hilt on a door, blade on blade).

All twelve files are rendered and were checked by eye in a contact sheet and at 5x zoom (grave, patch, windows). They are loaded by `src/scene.js` and appear in the build.

## Conventions

- Same as the existing sprites: native pixels, no smoothing, draw at scale 1 (props may use `scale` like the cottage).
- Light comes from the upper left. Lit faces are on the left, shade on the right.
- Palettes are reused: Emberfall (`201a30 593037 a65336 ffc46a` plus the cottage plaster and roof tones) for chapter 1, the woods and ruins palettes for chapter 2.
- Prop anchor rule: **bottom-centre of the PNG is the ground point**, unless an "anchor from bottom" is listed. That is how `scene.js` uses `anchors[name]`: `ay = height - anchor * scale`.
- Sprites load through `spriteURL(name)` with the name without `.png`. Add the names to the `loadArt` list in `scene.js`.
- Coordinates below are PNG pixels, origin top-left.

## Chapter 1 — the sixth house

All five `narrative_house*` and `narrative_window*` files share **one canvas, 208 x 232**, and are drawn at the **same position**. Draw `narrative_house` first, then at most one door overlay and at most one window overlay on top, at the same x and y. Overlays are transparent outside the changed area, so any combination of one door state and one window state is valid.

Same placement rule as `cottage.png`: bottom row is the front corner foot, `anchor 0`. The front corner foot is at **(114, 230)**, so the footprint is not centred on the PNG. Footprint centre is (100, 185). Suggested collision radius **90** (`size.cottage` is 97).

| File | Changed area | Use | Status |
| --- | --- | --- | --- |
| `narrative_house.png` | whole house, bbox (0,10)-(206,230) | Sixth house, shut and cold: crooked door with a hairline slit, shuttered windows, no smoke. Default state. | verified |
| `narrative_house_gap.png` | (48,150)-(104,231) | Overlay. Door cracked a hand wide, a sliver of warm light, bread on the step. Mira slides the bread through. | verified |
| `narrative_house_open.png` | (48,150)-(104,231) | Overlay. Door swung inward, lit room, stippled warm light on the step and ground. Replaces `gap` once the bar slides. | verified |
| `narrative_window_peek.png` | (12,117)-(52,167) | Overlay. Shutters folded back, the bandaged courier at the sill. Use while the bell is ringing. | verified |
| `narrative_window_open.png` | (12,117)-(52,167) | Overlay. Shutters thrown wide, a dark figure leaning out against the lantern, one hand on the sill. Someone calls Kael by name. | verified |
| `narrative_chalk.png` (16x18) | whole image | Mira's knock mark: three short lines fanning off a dot. Already sheared to a left face (slope -0.5). Put it on the five cottage doors she knocked. The sixth house never gets one. | verified |

Points in the 208x232 canvas:

| Point | Position |
| --- | --- |
| Door centre at ground | (82, 214) |
| Where a hilt knock lands (door centre, 24 px up) | (82, 190) |
| Step, front edge centre (where Mira stands to hand over bread) | (73, 219) |
| Window centre | (32, 140) |
| Lantern behind the window | (36, 135) |
| Door glow (open state) | (82, 196), radius about 60, warm `#ff913b` |
| Window glow | (32, 140), radius about 50, warm |

Chalk placement on the existing cottages is by eye: centre it on the left (lit) wall about 10 px from the front corner post and 30 px above the ground. It is decoration only.

Colour of the courier in the window follows `survivor.png`: teal cloak, brown hair, linen bandage.

## Chapter 1 — after the raid

Two layers from `docs/WEST_GATE_NIGHT.md`, section 9, items 2 and 3. Both are overlays on sprites that already exist, transparent everywhere else, so nothing underneath changes.

### `narrative_sword_door.png` — Odile's sword at the bakehouse door

208 x 232, the **same canvas and position as `narrative_house`**. One static frame. bbox (80,174)-(102,224).

A plain company sword in its scabbard, leaning into the hinge-side half of the door (the right half on screen, where the straps end). The scabbard is blue-black leather, a lit left edge and a stitched seam on the shaded side: the cold side of Kael's own steel, so it reads against the warm planks at 1x. Fittings are plain steel: a bright worn chape, a throat, a straight crossguard that follows the wall slope, a cord-wrapped grip, a round pommel. **A strip of bakehouse linen is tied above the guard**, a pinch of a knot with one long tail hanging over the guard and a short one on the lit side. It is the same linen (`f4ead2 c9bfa8 8a7a68`) as the courier's bandage in `narrative_window_peek`. A soft contact shadow sits on the step and a thrown shadow falls to the right onto the door leaf (the only baked shadows in these files, besides the grave).

| Point | Position (canvas px) |
| --- | --- |
| Chape tip, resting on the step top | (84, 221) |
| Crossguard centre | (91, 186) |
| Linen knot | (92, 181) |
| Pommel top | (93, 175) |

Wiring:
- Condition: `swordLeft` is true. Draw nothing before it. No animation, no fade needed, but a 0.3 s alpha ramp the moment the prompt is taken reads well.
- Layer order: `narrative_house`, then door and window overlays, then **`narrative_sword_door` last**, same x, y, w, h as the house (`c.drawImage(imgs.narrative_sword_door, -ax, -ay, w, h)` next to the existing overlay loop).
- It is drawn for a **shut door**. `houseOverlays()` returns `narrative_house_open` and `narrative_window_open` for the stages `bridge`, `captain` and `orders`, which is the stage where the sword is left, and the story says the door stays shut. So when `swordLeft` is true, draw the house with no door overlay and no window overlay, then the sword. (Leaning on the open leaf would also put the sword on the lit room.)
- Depth: it is part of the house, so it needs no sorting of its own. The player stands at the step front (73, 219) to knock; the sword is 11 px to the right of that and does not cover it. The knock effect at (82, 190) overlaps its left edge a little, which is fine.
- Load name: add `narrative_sword_door` to `narrativeFiles` in `src/scene.js`.

### `narrative_shutter_close.png` — the window that closes

920 x 275: **4 frames of 230 x 275 side by side**, each the **cottage canvas** (`cottage.png`, 230 x 275). It is drawn exactly like the cottage, inside the same flip and scale transform: `c.drawImage(imgs.narrative_shutter_close, frame * 230, 0, 230, 275, -ax, -ay, w, h)`.

Which window: the cottage has three lit windows (the gable window and a small one in the door on the door face, with the chalk, and a large one on the right face with a flower box). The layer covers the **large one on the right face**. The chalked cottages are placed with `flip = true`, so on screen that window faces the well and the village, which is where Kael comes from. It only paints glass pixels of that window (the glass, its lead and its mullion). The flower box, the frame, the sill and the wall stay as they are, so the flowers stay in front of the figure and the leaves.

| Point | Position (cottage px) |
| --- | --- |
| Glass, lowest left pixel | (153, 220) |
| Glass, 23 px wide, 28 px tall, top edge rises 1 px per 2 columns | top y = 193 - (x - 153) // 2 |
| Window centre | (164, 201) |
| Mullion | x 163 to 165 |

| Frame | What it shows |
| --- | --- |
| 0 | A dim figure at the glass: hood, shawl, face turned to the left, one hand on the right leaf's edge. The leaves are folded back as thin edges at both jambs. |
| 1 | The right leaf swings across (planks, two battens, lit free edge). The figure leans in, the pale cheek turns to follow the hand. |
| 2 | Both leaves nearly meet. A hood and a hand in a 5 px slit of lamp. |
| 3 | Shut: two plank leaves, a thread of lamp in the seam, a small iron hook across it. |

Wiring:
- Which cottage: the one at (127, -125), scale 1.12. It is the chalked cottage nearest to the well at (-110, 140), 355 units against 519 for the one at (-438, -262). The tavern is nearer still but is not a cottage.
- Condition and timing: after the raid is over, play it **once, the first time Kael comes within about 120 px of the window** (use the window centre (164, 201) mapped like the chalk: world x = cottage.x + flipSign * (164 * k - ax), world y = cottage.y + (201 * k - ay), where `k` is the prop scale and `flipSign` is -1 for a flipped prop). Frame 0 for 0.50 s, then 1 for 0.20 s, 2 for 0.20 s, then frame 3 and stay on frame 3 for good. Fade frame 0 in over about 0.25 s so the figure does not pop. Before the trigger draw no layer at all: the window is the plain lit one.
- Save: a flag such as `shutterClosed` set when the animation reaches frame 3 keeps it shut on reload. Without it the window simply opens again, which also works.
- Layer order: cottage image, then this layer, then the chalk mark (they do not overlap, the chalk is on the door face).
- Light: the cottage's warm window light is baked into the sprite and into the game's light list. When frame 3 is showing, drop or halve the light the cottage window casts, if the scene has one for it.
- Load name: add `narrative_shutter_close` to `narrativeFiles` in `src/scene.js`.

Palette: the figure uses the plum and wine of the cottage roof (`6b3a35 4a2530 2b1b30`), one skin tone (`c9825f`) on the cheek and the hand, the leaves the plank tones of `narrative_house` (`5a2e32 6b3a35 7a4137`) with `ff983c` on the free edge where the lamp catches it.

## Shared — the knock

| File | Size | Layout | Use | Status |
| --- | --- | --- | --- | --- |
| `narrative_knock.png` | 384x96 | 6 frames of 64x48 per row, 2 rows. Row 0 warm gold (door, hilt knock). Row 1 cold cyan (steel on steel, Varric's salute). Ground ring is an ellipse 2:1. Frame centre of the ring is (32, 34), the impact flash sits at (32, 27). | One-shot at about 12 fps, no loop. Put (32, 34) of the frame on the ground point under the knock. | verified |

## Chapter 2 — Kael's grave

Both grave files are **120 x 96** with the **ground point at (60, 64)**, so the anchor from bottom is **32**. Same canvas, same position. The earth patch is a decal about 104 px wide with a ragged grass rim, drawn to sit on the teal forest floor.

| File | Use | Status |
| --- | --- | --- |
| `narrative_grave.png` | Field stone reading KAEL with a cold iron lantern on a hook (Varric's six months of lanterns), roots lifting the earth, the shell and torn lining of a pauldron half in the soil with the mender's patch in the lining. | verified |
| `narrative_grave_pulled.png` | Marker and lantern gone, a dark empty socket and loose stones. Pauldron and lining stay. Save state after pulling the marker. | verified |
| `narrative_patch.png` (96x72) | Close-up inset shown when Kael inspects the coat: the quilted lining and the crooked blue-grey patch in orange thread. Flat image, not a world prop. Transparent outside the dome. | verified |

Points in the grave canvas:

| Point | Position |
| --- | --- |
| Marker front, interact point | (54, 66) |
| Pauldron and patch, inspect point | (86, 66) |
| Lantern hook | (33, 35) to (41, 52) |

Both interact points need the marker and the coat to be separate prompts if you want the pull-the-marker choice to happen after inspecting the coat. The pulled sprite leaves the coat visible.

## Notes for Kiro

- Not delivered, on purpose: new Kael or Varric poses (lowered sword, training salute). They would need new rows on the 144 px knight sheets. Use the existing guard pose and the knock sheet as the cue.
- Nothing has a shadow baked in except the grave ground. Draw the usual oval shadow under the house.
- The PNGs paint only the lit pixels. The game adds the light, so register the glow points above in `lights` / `forestLights`.
- The name KAEL is the only text in any file. It is 4x5 pixel capitals cut into the stone.
- Regenerating overwrites only these twelve files. The script has a fixed seed, so the output is stable.
