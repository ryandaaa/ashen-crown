# Ironhold assets — chapter 3, The Ferryman's Price

Owner: Kiro (art, Claude Sonnet 5.5). Consumers: Agy and Kiro (code). Generator: `python3 art/ironhold.py` from the project root. It writes only the 21 files listed below into `public/art/` and refuses to save any other name. `--sheet out.png` also writes a 2x contact sheet. The seed is fixed: two runs gave byte-identical files (md5 checked), and the hashes of all 46 other sprites in `public/art/` were the same before and after.

Beat source: `docs/CHAPTER_3.md`, sections "Peta Ironhold", "Alur", "Musuh baru", "Boss", "Aset". Interlude assets (`odile_cart`, `patrol_lantern`, `capital_gate`, `kael_gauntlet`) are not part of this batch.

**Status of every file: rendered, checked on the contact sheet at 2x to 5x zoom. Nothing has been seen in the running game and nothing is wired into `src/`.** The contact sheet for this run is `/tmp/ashen-ironhold-sheet.png`.

## Look

Ironhold is a wet harbour in cold daylight under drizzle. It is the same world as Emberfall and the woods, but the hue moved: Emberfall is warm plaster and amber, the woods are teal and violet, Ironhold is blue-grey slate, tarred timber, iron and mud-coloured sand. The only warm things are lamps, windows, candles and the Royal Guard bronze and plum, so loyalists and light sources pop out of the grey.

Carried over from the existing art: native pixels, no smoothing, light from the upper left (lit faces on the left, shade on the right), a near-black outline, 2:1 isometric faces drawn with the same `Face` / `rect` shear as `art/narrative.py`, the 144 px character cell with feet at about (72, 110), and the Guard bronze and plum from `guard.png`.

Choices made here, each tied to this place:

- Harbour stone is a blue slate, not the warm brick of Emberfall. Damp rises from the foot of every wall as a dither, rain weeps down in dark streaks, and slime sits at the base.
- Ferrywoman's coat is tarred oilskin in mustard. It is the one saturated warm colour among the stone, which makes Ilse easy to find in a crowd. Mira is green, Varric is white and gold, so she does not echo anyone.
- The Lockkeeper's shield is a lock paddle: oak planks, iron bands, a lifting slot and a rusted ring. He carries a ring of lock keys. This replaces a generic heraldic shield and is the object he loses in phase 2.
- The Royal Guard banner on the harbour office is plum with a bronze diamond, taken from the diamonds on Varric's armour. Nothing in this batch uses a gate shape, because the gate belongs to the twelve's rings. The Lockkeeper's breastplate carries a small cut crown, since he serves the king.

## Conventions

- Palettes (hex without `#`). Outline `161427` everywhere.
  - Stone, lit to dark: `c6d8dc 93a9b8 6a8096 4a5b72 343f55 242a3d`. Shaded faces: `44546b 36435a 2a3449 1d2236`.
  - Wet sand and mud: `aa9a89 8b7c70 6d6159 524a4a 3b363c 2a2630`.
  - Harbour water, light to dark: `d4efec 93c6c9 5a95a5 356c82 255068 1b3a50 14293d 0e1c2c`.
  - Iron: `d0cfd4 a3a1aa 7a7882 56545f 3b3a47 262531 14131d`. Rust: `d99a52 b36a38 8a4a2f 5d2d28 3d1f22`.
  - Tarred timber: `9a7656 7c5a45 5e4237 44302f 2e2028 1d1520`.
  - Guard bronze `885341 c48049 f2bc68 fff1ab`, plum `572158 853485 ba60ab`, copied from `guard.png`.
  - Lamp light `ff913b ffc46a ffe9a0 fff6d0` (Emberfall amber). Lightning `2e8fc0 56d0f0 aaf4ff f4ffff`, copied from the knock sheet. Net cord `7d6a4c b09c70 d8c898`.
- Props paint only lit pixels. The game adds the light, so register the points under "Light points" in `lights`. No ground shadows are baked in except where noted.
- Anchor rule for single props: the foot point listed in each entry. All coordinates are PNG pixels, origin top-left, in the cell for sheets.
- Iso tiles are 64x32 diamonds on the game's 2:1 grid, painted so that neighbouring tiles join (the noise is periodic).
- Character sheets use the 144x144 cell, 8 frames per row, and the row layout of `guard.png` where one exists: row 0 idle, row 1 move, row 2 attack, rows 3 to 5 the same seen from behind. The engine adds 3 to the row when the actor faces away.
- Sprites load through `spriteURL(name)` with the file name without `.png`. Add the names to `loadArt` in `src/scene.js`.

## Ground and water

| File | Size | Layout | Use | Status |
| --- | --- | --- | --- | --- |
| `ironhold_causeway.png` | 512x96 | 8 x 3 tiles of 64x32 | Row 0: cobbles `0-3`, large slabs `4-5`, wet cobbles `6`, cracked cobbles `7`. Row 1: wet sand `0-3`, sand with weed `4`, sand with shells `5`, mud `6-7`. Row 2: cobble-to-sand edges `0` NE, `1` SE, `2` SW, `3` NW (the sand strip lies along that diamond edge), then sand corners `4` top, `5` right, `6` bottom, `7` left vertex. Causeway body is rows 0 and 1, edges blend the road into the beach. | rendered, zoom checked |
| `ironhold_tide.png` | 256x96 | 4 frames across, 3 levels down, 64x32 each | Translucent water over any ground tile. Row 0 level 1 ankle (alpha about 118, cobbles show through), row 1 level 2 knee (about 168), row 2 level 3 waist (about 214, near opaque, crests only). Frames scroll the ripples by a quarter period, so play `0 1 2 3` at 5 to 6 fps and it loops. Level = chains cut. | rendered, zoom checked |
| `ironhold_puddle.png` | 672x112 | 6 puddles across, 2 rows, cells 112x56 | Row 0 still, row 1 the same with a rain ring. Ground centre of every cell is (56, 30). Visible sizes in px: 17x9, 12x7, 30x12, 41x17, 56x23, 28x10. The third puddle holds a broken lamp reflection. The decals are translucent and 2:1, so they sit on any ground. Puddle logic (which enemies stand in which puddle) belongs to the game, the art carries no hit area. | rendered, zoom checked |

## Buildings and set pieces

| File | Size | Anchor and layout | Notes | Status |
| --- | --- | --- | --- | --- |
| `ironhold_buildings.png` | 1024x240 | 4 cells of 256x240. **Front corner foot of every cell is (142, 238)**, bottom row, same rule as `cottage.png` (anchor from bottom 2). | `0` harbour office: two storeys, banner, three lit windows, lantern. `1` warehouse: long and low, two big plank doors (the right one ajar), hoist beam with a hook. `2` ferry house: stone footing, tarred timber, shingle roof, oars on the wall, a net on a peg. This is Ilse's house. `3` narrow three-storey house with a plain door: this is the door that gets Mira's chalk. | rendered, zoom checked |

Per building (cell pixels, add `cell * 256` to x for the sheet):

| Building | Footprint centre | Collision radius | Door ground point | Light points |
| --- | --- | --- | --- | --- |
| 0 harbour office | (128, 193) | 88 | (90, 212) | lantern (64, 155), windows (128, 169) and (128, 202), right face (198, 164) |
| 1 warehouse | (111, 192) | 92 | big doors (106, 220) and ajar one (56, 195) | the gap of the ajar door |
| 2 ferry house | (135, 202) | 66 | (120, 227) | window (87, 177), lantern (104, 183) |
| 3 narrow house | (138, 207) | 58 | (109, 222) | window (92, 149) |

Chalk on building 3: place `narrative_chalk` by eye on the lit left face beside the door, about 30 px above the ground, the same way the cottage chalk is placed in `art/narrative.md`. No chalk is baked in, and per the doc the chalked door gets no comment.

| File | Size | Anchor | Notes | Status |
| --- | --- | --- | --- | --- |
| `ironhold_tower.png` | 144x312 | Bottom centre foot (72, 310), anchor from bottom 2. Footprint centre (72, 285), radius about 50. | Lock tower, square stone shaft, timber hoarding with a windlass drum and a spoked crank wheel on the lit face, slate pyramid roof, open belfry with a bronze bell (the alarm), plum pennant. Door ground point (47, 298). Crank handle (36, 167), wheel centre (47, 155). Bell (72, 80). A chain runs from the drum down the lit corner to the ground. Light point: slit window (47, 221). | rendered, zoom checked |
| `ironhold_wall.png` | 504x252 | 2 frames of 252x252. Near end ground point (232, 246); the wall runs up-left to (8, 134), 224 wall units long, 120 high plus coping. | The memorial wall, a left face with a shaded return on the right. Heading plate `THE KING'S MARTYRS`, a slate with 13 carved names, a plinth with about 30 candles. Frames `0` and `1` differ only in the candle flames (use 2 to 3 fps). Kael's name `KAEL VEYR` is the only mark in bright off-white paint with a drip, the rest is chisel work. The names are real text in a 3x5 font, sheared with the face, so they are only half readable at 1x. Light points (candle rows): (192, 202), (120, 166), (48, 130). | rendered, zoom checked |

Wall name positions in the cell (centre of each name, for `F · Read the name`). The order and the reading order on screen match the doc: left to right, top to bottom.

| # | Name | Centre | # | Name | Centre |
| --- | --- | --- | --- | --- | --- |
| 1 | ODILE BRANNOC | (58, 79) | 8 | HADDA LUSK | (128, 136) |
| 2 | LORD VARRIC | (126, 113) | 9 | MATHIS ORRIN | (188, 166) |
| 3 | ILSE KORDO | (192, 146) | 10 | OLD BRASK | (66, 116) |
| 4 | DANEK OSK | (66, 94) | 11 | LUCAN THEL | (128, 147) |
| 5 | SABIN RUEL | (128, 125) | 12 | ALED FENN | (194, 180) |
| 6 | BROTHER ISIDOR | (184, 153) | 13 | KAEL VEYR | (66, 127) |
| 7 | CORVIN DAAL | (62, 103) | | | |

The plate carries only the names and `THE KING'S MARTYRS`. `THEY HELD THE WEST GATE` and `fell in the south` stay as UI text from the script.

| File | Size | Anchor | Notes | Status |
| --- | --- | --- | --- | --- |
| `ironhold_notice.png` | 72x116 | Foot of the near post (58, 109), anchor from bottom 7. Interact point at the board (35, 44). | Notice board on two posts with a little roof, three pinned papers, one torn, a plum wax seal. Lines of text are dashes. Faces the left (lit) side. | rendered, zoom checked |
| `ironhold_chain.png` | 272x104 | 2 frames of 136x104. Ground midpoint (68, 86); bollard bases (22, 86) and (114, 86). Strike point is the padlock (68, 74). | The sea-lock chain: two iron-banded bollards, a heavy chain held by a padlocked shackle with a Guard wax tag. Frame `0` intact, frame `1` cut: the ends hang from the rings, the slack lies in the mud, the shackle is bent open, the posts are scorched with a blue mark. One sprite serves all three places (warehouse, crane yard, east quay). | rendered, zoom checked |
| `ironhold_crane.png` | 808x300 | 2 frames of 404x300. Front foot of the near trestle (330, 262), anchor from bottom 38. | Harbour crane: a timber gantry on two braced trestles, treadwheel on the back edge, mast and jib carrying one long chain, and a wide stair at the high end. Frame `0` chain intact, frame `1` struck once: links blued and charred, a lightning crawl, soot at the sheave (pair it with `fx_conduct`). **Walkable deck polygon** at 100 px height: (330, 162), (160, 77), (188, 63), (358, 148). Stair foot (116, 149), stair top (164, 73). The chain hangs at x = 392 from y = 96 to the hook at about (392, 254), that is the strike target. The treadwheel and the posts for it sit on the back edge so the whole deck width stays clear. | rendered, zoom checked |

## Lock basin, platforms, boat and ship

| File | Size | Layout | Notes | Status |
| --- | --- | --- | --- | --- |
| `ironhold_lock.png` | 1620x576 | Row 0: 3 frames of 540x376. Row 1 (y = 376): 4 parts of 160x200. | **Basin, row 0.** Same canvas and same position in all three frames. `0` dry: wet cobbles. `1` knee-deep: water plane 12 px above the floor, drawn over the cobbles. `2` the inner gate half open, water 15 px up and streaking toward the inner gate with foam. Walls are 44 px high with an iron-railed rim. The floor is 288 x 192 ground units with corners (192, 118) top, (480, 262) right, (288, 358) bottom and (0, 214) left. The near walls are low curbs so the floor stays visible. Sea gate (two timber leaves, three chain eyes) in the far-right wall: centre (328, 164), eyes (364, 182), (328, 164), (294, 147). Inner gate in the far-left wall: centre (112, 136). The sprite is a prop: it includes the floor, so draw it before actors. **Platforms, row 1.** `0` level on four chains, `1` struck (blue crawl up the chains), `2` falling (one side let go, spray), `3` sunk (a tilted corner above the water with ripple rings). Deck top centre is (80, 126) in `0` and `1`, (80, 144) in `2`, (80, 182) in `3`. The beam and the chain tops sit at y = 4 to 8. For the phase 2 chain strike, swap `0` to `1` for a moment, then `2`, then `3`. | rendered, zoom checked (basin states at 2x, platforms at 3x) |
| `ironhold_boat.png` | 736x116 | 4 frames of 184x116 | Clinker rowing boat, bow to the lower right, two oars shipped, a lantern on a pole at the stern, a tight ring of ripples painted under the hull. The frames are a bob cycle, play `0 1 2 3` at 3 fps. Hull centre (90, 62 + bob). **Rowing:** put cell point (72, 110) of the `ilse` rowing frames on boat point (88, 66), and draw her above the hull. This was checked in a mock composite and she sits on the thwart. | rendered, zoom checked |
| `ironhold_ship.png` | 576x176 | 2 frames of 288x176 | The king's ship, far off in the weather: a navy silhouette of a three-master facing left, furled yards, a plum and bronze pennant, a high stern. The hull dissolves into the mist at the waterline by dither. The **three stern lanterns** are at (214, 82), (229, 82), (244, 82); frame `1` breathes the glow. Waterline about y = 132. Use at distance, below the fog. | rendered, zoom checked |

## Characters

| File | Size | Rows | Notes | Status |
| --- | --- | --- | --- | --- |
| `ilse.png` | 1152x864 | `0` idle, `1` walk, `2` rowing, `3` to `5` the same from behind | Ilse Kordo. Tarred mustard oilskin coat over a linen shirt, rope belt, a rope coil on her shoulder and a net bag on her back, dark hair with a grey streak, a ring in her ear. Her left hand has the short little finger (1 px, not readable at sprite scale). In the rowing rows she is seated and the two oars sweep through the stroke, with water flecks on the blades. The oars are part of her sprite, the boat is not. Anchor (72, 110). | rendered, zoom checked |
| `ilse_portrait.png` | 48x48 | | The dialogue portrait. It is crop (49, 43, 48, 48) of idle frame 0, the same recipe `scene.portrait` uses for Mira. `scene.portrait` needs `name === 'ilse'` to use offset (49, 43). | rendered, zoom checked |
| `lockkeeper.png` | 1152x1296 | `0` idle, `1` walk, `2` hook thrust, `3` to `5` the same from behind, `6` net throw, `7` net throw from behind, `8` sitting beaten | The Lockkeeper, boss. Kettle hat with a plum cockade, grey grizzled beard, Guard bronze breastplate with a plum sash, tarred apron, a ring of lock keys on his belt, the lock-paddle shield on the left and a boat-hook with an iron hook on the right. Row 2: frames `0 1 2` wind up, `3` pulls back, `4 5` full thrust, `6 7` recover. Row 6: the net is in hand for `0 to 3`, released at `4` (spawn `fx_net` here), follow-through `5 to 7`. In the net rows the pole is slung on his back. Row 8: 8-frame breath loop, sitting in the water against the cracked shield, hat off, hook snapped, keys at the waterline, ripples painted in, water line at y = 112. The engine would add 3 to row 6 for a back view, so use row 7 for it explicitly. Drawn at the same size as the guard. | rendered, zoom checked |
| `netter.png` | 1152x864 | guard.png layout | Loyalist with a rolled net on the near shoulder, a bandolier of lead weights, a fat net bundle in the off hand. In rows 2 frames 4 to 7 the bundle is thrown. Sword unchanged. | rendered, zoom checked |
| `hookman.png` | 1152x864 | guard.png layout | Loyalist with a rope bandolier and a rope coil on the shoulder. **The sword is replaced by a tarred boat-hook** whose hook leads the thrust (row 2 frames 4 to 6). | rendered, zoom checked |
| `guard_sergeant.png` | 1152x864 | guard.png layout | Loyalist with a tall plum and bronze crest, a plum sash with a bronze fringe, three chevrons on the pauldron and a gorget chain. **Idle and walk hold the blade straight up in front of the face**, the high guard from the doc. Row 2 swings as normal. | rendered, zoom checked |

`netter`, `hookman` and `guard_sergeant` are **not transparent overlays**, they are complete sheets on the same 8 x 6 grid as `guard.png`. Reason: a finished guard frame always has the sword in it and an overlay cannot erase it. The hook pole and the sergeant's high guard both need that blade gone or moved. The body is the real guard body: the script patches a copy of `art/knight.py`'s source in memory and redraws every frame, so pose, cape, bob and feet are the same pixels as `guard.png`. `knight.py` and `guard.png` are never touched. In `scene.js` that means picking the sheet by enemy kind in the same line that already picks `guard` or `warden`.

## Effects

| File | Size | Layout | Notes | Status |
| --- | --- | --- | --- | --- |
| `fx_net.png` | 896x80 | 8 frames of 112x80, ground point (56, 58) | The thrown net. `0 1` a bundle with trailing cords, `2 3` open and falling with a growing ground shadow, `4 5` flat on the ground, `6 7` lying and fading by dither. Lead weights on the rim. Fly it from the Netter's hand to the target, play `2` to `5` on arrival. The flat frames look a bit like a spider web, the lead weights on the rim are what say net. | rendered, zoom checked |
| `fx_drizzle.png` | 1024x272 | 4 frames of 256x256 tiles, then 4 splashes of 16x16 at y = 256 | Seamless rain, light blue-grey streaks leaning with the wind, a few mist specks. Tile it over the screen and scroll it, or swap frames at about 12 fps. Splashes: draw `0` to `3` as a one-shot on the ground. Alpha is low, so it can go over lit scenes. | rendered, checked in the mock scene on the contact sheet |
| `fx_conduct.png` | 768x96 | Row 0: 6 frames of 128x64, centre (64, 34). Row 1 (y = 64): 6 frames of 64x32, centre (32, 18). | Lightning crawling across standing water, white core, cyan glow, a dotted ring where it spreads, a few sparks. Large cells for a puddle or the shallow pool, small cells for an arc between two enemies' feet. One-shot, about 12 fps, no loop. The arcs are the same shape in every frame, only their reach grows. Pair it with the struck crane and platform frames. | rendered, zoom checked |

## Notes for the code agents

- Sizes were set by eye against the 144 cell. Nothing was compared with the game at its real zoom, so the scale of buildings, doors and the boat against Kael is untested. The cottage door in `narrative_house` is about 57 px high. The Ironhold doors run from 30 px (ferry house, no arch) to about 55 px (harbour office and tower).
- The Lockkeeper is drawn at the guard's size and is a little stockier. The engine scales bosses by 1.45 and the warden by 1.18. I would start with about 1.25 for him and look at it.
- Not drawn, on purpose: a broken-shield variant of the Lockkeeper for phase 3, an inset picture for `F · Look at her hands` (a 96x72 inset like `narrative_patch` would show the short finger properly), a wall frame without Kael's name. Say if you want any of them.
- Water and fog (the tide, puddles, drizzle and ship) were checked on a flat grey ground only. They have not been seen under the game's lighting and glow pass.
- `ironhold_lock.png` is large (1620x576, about 190 KB) because the floor is part of it.
- Regenerating overwrites only the 21 files above. The script is deterministic.
