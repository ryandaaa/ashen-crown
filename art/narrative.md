# Narrative assets — chapters 1 and 2

Owner: Claude (art). Consumer: Kiro (code, story). Generator: `python3 art/narrative.py` from the project root. It writes only `public/art/narrative_*.png`. It does not touch any other sprite. `--sheet out.png` also writes a 2x contact sheet for review.

Beats covered: *The King's Road · Who is still outside?* (the sixth door) and *The Broken Oath · The man Varric buried* (Kael's own grave). Shared motif: **the knock** (hilt on a door, blade on blade).

All ten files are rendered and were checked by eye in a contact sheet and at 5x zoom (grave, patch, windows). They are loaded by `src/scene.js` and appear in the build.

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
- Regenerating overwrites only these ten files. The script has a fixed seed, so the output is stable.
