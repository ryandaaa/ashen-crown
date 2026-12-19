# Ironhold assets — chapter 3, The Ferryman's Price

Owner: Kiro (art, Claude Sonnet 5.5). Consumers: Agy and Kiro (code). Generator: `python3 art/ironhold.py` from the project root. It writes only the 30 files listed below into `public/art/` and refuses to save any other name. `--sheet out.png` writes a 2x contact sheet of the first 21, `--scale-sheet out.png` one for the 9 scale-up files. The seed is fixed: two runs gave byte-identical files (md5 checked), and the hashes of all 87 other sprites in `public/art/` were the same before and after the scale-up batch.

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
| `ironhold_causeway.png` | 512x192 | 8 x 6 tiles of 64x32 | Row 0: cobbles `0-3`, large slabs `4-5`, wet cobbles `6`, cracked cobbles `7`. Row 1: wet sand `0-3`, sand with weed `4`, sand with shells `5`, mud `6-7`. Row 2: cobble-to-sand edges `0` NE, `1` SE, `2` SW, `3` NW (the sand strip lies along that diamond edge), then sand corners `4` top, `5` right, `6` bottom, `7` left vertex. Causeway body is rows 0 and 1, edges blend the road into the beach. Row 3 (added when the game was wired): timber planks `0-3` for the ferry steps and quay, dark wet slabs `4-7`. Rows 4-5 (flood-edge polish): multi-side edge tiles for road diamonds that touch sand on more than one side. Cell index = mask - 1, mask = NE 1 + SE 2 + SW 4 + NW 8, so row 4 holds masks 1-8 and row 5 masks 9-15; the 16th cell is plain cobble. The game picks the tile from the neighbouring sand diamonds, so the road edge runs on the 2:1 lattice. | rendered, zoom checked |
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
| `ironhold_wall.png` | 816x324 | 2 frames of 408x324. Anchor: near end ground point (388, 318). | The memorial wall as one long left face that runs up-left along the game's 2:1 diagonal, with a shaded return on the right. Heading plate `THE KING'S MARTYRS`, a slate with the 13 carved names in a single row 28 px apart so each name has its own reading spot, a plinth with about 30 candles. Frames `0` and `1` differ only in the candle flames (2 to 3 fps). `KAEL VEYR` is the only mark in bright off-white paint with a drip. Names are real text in a 3x5 font, sheared with the face, so they are only half readable at 1x. The game places the sprite and the name stand-points from `MEMORIAL_WALL` and `WALL_NAMES` in `src/ironhold.js`. Redrawn for the engine; the first version was a short wall with names in three rows. | rendered, zoom checked in game |
The plate carries only the names and `THE KING'S MARTYRS`. `THEY HELD THE WEST GATE` and `fell in the south` stay as UI text from the script.

| File | Size | Anchor | Notes | Status |
| --- | --- | --- | --- | --- |
| `ironhold_notice.png` | 72x116 | Foot of the near post (58, 109), anchor from bottom 7. Interact point at the board (35, 44). | Notice board on two posts with a little roof, three pinned papers, one torn, a plum wax seal. Lines of text are dashes. Faces the left (lit) side. | rendered, zoom checked |
| `ironhold_chain.png` | 272x104 | 2 frames of 136x104. Ground midpoint (68, 86); bollard bases (22, 86) and (114, 86). Strike point is the padlock (68, 74). | The sea-lock chain: two iron-banded bollards, a heavy chain held by a padlocked shackle with a Guard wax tag. Frame `0` intact, frame `1` cut: the ends hang from the rings, the slack lies in the mud, the shackle is bent open, the posts are scorched with a blue mark. One sprite serves all three places (warehouse, crane yard, east quay). | rendered, zoom checked |
| `ironhold_crane.png` | 808x300 | 2 frames of 404x300. Front foot of the near trestle (330, 262), anchor from bottom 38. | Harbour crane: a timber gantry on two braced trestles, treadwheel on the back edge, mast and jib carrying one long chain, and a wide stair at the high end. Frame `0` chain intact, frame `1` struck once: links blued and charred, a lightning crawl, soot at the sheave (pair it with `fx_conduct`). **Walkable deck polygon** at 100 px height: (330, 162), (160, 77), (188, 63), (358, 148). Stair foot (116, 149), stair top (164, 73). The chain hangs at x = 392 from y = 96 to the hook at about (392, 254), that is the strike target. The treadwheel and the posts for it sit on the back edge so the whole deck width stays clear. | rendered, zoom checked |

## Lock basin, platforms, boat and ship

| File | Size | Layout | Notes | Status |
| --- | --- | --- | --- | --- |
| `ironhold_lock.png` | 2880x680 | 3 x 2 cells of 960x340. Row = entrance gate (`0` closed, `1` open), column = sea gate (`0` closed, `1` half open, `2` open). Shell origin in the game: (480, 84) on the cell. | The sea-lock basin as a **floorless shell**: back walls, rim, gates and the entrance door only. The game paints the floor (cobbles, and water by level) itself, so the shell is drawn over it and actors stand inside. Floor 448 x 448 ground units on the game's 2:1 diamond, walls 44 high with an iron-railed rim, near walls low so the floor stays visible. Sea gate: two timber leaves with three chain eyes in the far-right wall. Entrance: a door in the near-left wall that the game walks through as a ramp (`inBasinApproach`). | rendered, zoom checked in game |
| `ironhold_platform.png` | 880x250 | 4 cells of 220x250. Ground point (110, 226). Deck elevation while hung: 56. | The hanging platform with its gallows, for the Lockkeeper phase 2. `0` level on four chains, `1` struck (blue crawl up the chains), `2` falling (one side let go, spray), `3` sunk (a tilted corner above the water). The gallows stands on the floor in every frame so the platform never floats. The game lifts the Lockkeeper by `PLATFORM_ELEVATION` while he stands on one. Replaces the platforms that used to be row 1 of `ironhold_lock.png`. | rendered, zoom checked in game |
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

## Chapter 3 scale-up (19 December 2026)

Source: `docs/CHAPTER_3.md`, "Skala naik". Nine new files, all in the Royal Guard palette and the same 144 px cell for characters, and the same projection as the crane for structures (`u` runs up-left, `v` up-right, light from the upper left). Nothing here is wired into `src/` yet. **The names differ from `SCALE_SPRITES` in `src/ironholdart.js` on purpose**: that list expects single images drawn whole, but these are frame sheets, so a sprite dropped under the old name would draw all its frames at once. Contact sheet: `python3 art/ironhold.py --scale-sheet /tmp/ashen-scale-sheet.png`. All of it was checked on the sheet at 2x and on crops at 3x to 4x. Not seen in the running game.

### New enemies

All three are complete sheets built like `netter` and `hookman` (patched `art/knight.py` body, so pose, cape, bob and feet match `guard.png`). Anchor (72, 110), 8 frames per row. The engine adds 3 to the row when the actor faces away, except where noted.

| File | Size | Rows | Notes | Status |
| --- | --- | --- | --- | --- |
| `tarshield.png` | 1152x1728 | `0` idle, `1` walk, `2` bash, `3` to `5` the same from behind, `6` shield knocked aside, `7` stagger, `8` hit, `9` to `11` rows 6 to 8 from behind | Big tower shield of oak planks, a tar pour over the top with long drips, the Guard diamond half buried, iron rim and two straps, a bite out of the lower right corner. No sword. The shield covers chin to shin, so only the helm and the feet show from the front. Row 2: frames `0` to `3` wind up (shield pulled back and up, body leans away, the 0.8 s), `4` and `5` the bash (the shield and the hips thrust to the right, dust under the rim), `6` and `7` recover. Row 6: the shield hangs flung to the lower left, tilted, blue sparks crawling on the rim and smoke rising, a hand up at the face, 8 frame loop for the 2 s. Row 7: the parry stagger, shield knocked up and back over the shoulder, body reeling, ringing stars in the first 4 frames, settles by frame 7 for the 1.5 s. Row 8: one flinch, tar spits where the blow lands, back to guard by frame 4. Rows 3 to 5 and 9 to 11: from behind the shield is on the far side of the body and only its bare oak back, strap and edges show. The engine adds 3 to rows 0 to 2 as usual, and **adds 3 to rows 6 to 8 too**, which lands on rows 9 to 11. | rendered, zoom checked |
| `rodbearer.png` | 1152x864 | `0` idle, `1` walk, `2` plant, `3` to `5` the same from behind | Guard body with an iron lightning rod in two hands (idle: upright at the right; walk: carried slanted), an earthing chain from the belt to a spike dragging at the left foot, two spare rods peeking over the left shoulder, a wire wrap on the forearm. From behind a rack of four rods is strapped across the back. Row 2 is the 1.2 s plant: frames `0` to `3` raise the rod overhead, `4` to `6` drive it down, dust at `5` and `6`. **Frame `6` is the contact: the spike is at cell point (98, 113).** Frame `7` has no rod in the sheet, because the planted rod is `ironhold_rod_anim`: spawn it at that point on frame `6`. | rendered, zoom checked |
| `crossbowman.png` | 1152x1152 | `0` aim, `1` warning, `2` shot, `3` to `5` the same from behind, `6` hit, `7` hit from behind | Guard body, bandolier of bolts, a flat quiver over the near shoulder, a crossbow in profile aimed a little downward (he shoots from a height). **He is a standing figure, the perch is not in the sprite**: lift him by the perch elevation. Row 0 is a breathing loop, row 1 is the 0.7 s warning (frames `0` to `7`: the weapon comes up, he leans in, a glint grows on the bolt tip, the string is drawn), row 2 is the shot (frame `0` flash and kick with the string slack, `1` smoke, `2` and `3` recover, `4` and `5` lower the crossbow to span it, `6` bolt on the track, `7` ready). From behind the prod is a wide bar at the far end. Row 6 is a 8 frame flinch. Rows 6 and 7 are explicit, no +3 rule. | rendered, zoom checked |

### The planted rod

| File | Size | Layout | Notes | Status |
| --- | --- | --- | --- | --- |
| `ironhold_rod_anim.png` | 1248x896 | Cells of 208x224. Ground point of the spike (104, 172), finial (104, 63) in every cell. Row 0: 6 frames planted and waiting. Row 1: 6 frames, a bolt lands. Row 2: 6 frames, the overload. Row 3: 4 cells, charge 0 to 3. | The rod stands in a ring of three stones on a mud mound, banded with forged collars and a three prong finial. Row 0 loops at 6 fps, only static pinpricks change. Row 1: `0` the bolt hits (white, with a flare at the finial), `1` thinner, `2` the charge runs down the shaft, `3` to `5` it drains, the collars stay lit. Row 3 shows the same rod with the top 0, 1, 2 and 3 collars lit blue, so the three absorbed bolts need no HUD pips: pick the cell by `absorbed`. Row 2, one-shot at 10 fps: `0` the rod flares white, `1` to `4` a ring runs out to the damage radius (the 2:1 ellipse reaches 96 px wide at its half, a radius of 90 ground units) with forks of lightning from the foot to the ring, `5` is what is left, a bent scorched rod in the mud, hold it or fade it. The ring is translucent. | rendered, zoom checked |

### Structures

Positions are cell pixels. A "deck polygon" is the walkable top at the given height, **corners listed clockwise from the front corner**. Every structure is drawn with the shaded side to the right, like the buildings.

| File | Size | Layout | Notes | Status |
| --- | --- | --- | --- | --- |
| `ironhold_toll.png` | 1056x256 | 6 frames of 176x256 | The causeway toll post: a stone gatehouse with a lit door and window and a plum banner, a timber watch deck at height 54 under a merlon parapet and a plum pennant, a **west stair** on the up-left end, a winch on the front (a drum wound with rope and a crank wheel that turns one step per frame) and a hinged boom in plum and bronze bands with a stone counterweight. **Frame `0` the barrier is down and rests on the catch post, `5` it stands straight up**, `1` to `4` the rise (12, 30, 52, 74 and 88 degrees). Ground corner of the gatehouse (122, 186), the same in every frame. Deck polygon (122, 132), (78, 110), (118, 90), (162, 112). Stair foot (52, 137), stair top (90, 102). Boom pivot (132, 147). Boom nose frame `0` (20, 203), `5` (128, 37). Catch post foot (16, 249). Door ground point (98, 174). The gatehouse stands at the up-right of the boom, so for a road that runs along the screen the post goes north of it. | rendered, zoom checked |
| `ironhold_loft.png` | 344x280 | 1 frame | The warehouse loft: a timber gallery at height 62 on pilings with cross braces, a tarred wall behind it with a hoist door, a shuttered hatch, a hoist beam and hook and a slate eave, rope rails on the front and the up-right end, a few crates, sacks and barrels at the back of the deck, a **west stair** on the up-left end, a lantern at the stair head. A dark shadow is baked under the deck, the only baked shadow in this batch. Ground corner (254, 266). Deck polygon (254, 204), (78, 116), (142, 84), (318, 172). Stair foot (43, 144), stair top (93, 106). | rendered, zoom checked |
| `ironhold_gantry.png` | 808x300 | 2 frames of 404x300, **the same coordinates as `ironhold_crane.png`** | The crane yard gantry with two stairs: frame `0` chain intact, `1` struck, everything of the crane unchanged (the old stair at the up-left end, the chain at x = 392, the hook) plus a **second stair** that leaves the front of the deck between the trestles and comes down to the viewer's left, with a rope rail on its open side. It could not go at the sea end because the chain and the hook hang there. Second stair foot (206, 262), top (266, 132). A drop-in for `ironhold_crane.png`. | rendered, zoom checked |
| `ironhold_moored.png` | 1900x292 | 5 frames of 380x292 | The king's ship at the east quay, a broad cog: tarred strakes with a plum wale and bronze studs, a high stern castle with three lit transom windows, bulwarks, a bow that curves in, an anchor on the cathead, a mast with a yard, a furled sail and a plum pennant, a hatch grating, a capstan. The water in the gap and a ring round the hull is painted. **The gangplank** is hinged at the rail, hauled by a rope from a derrick on the quay with a windlass at its foot: frame `0` raised (72 degrees), `1` 54, `2` 30, `3` level, `4` lowered, resting on the quay at the foot of the derrick. The windlass handle turns one step per frame. The bulwark is open at the gangway (u 111 to 131). Ground point of the stern, near corner (290, 254). Main deck polygon at height 26: (242, 200), (56, 107), (104, 83), (290, 176). Stern castle deck at 54: (292, 199), (238, 172), (292, 145), (346, 172). Hinge (170, 166), plank end on the quay when lowered (136, 210), derrick foot (127, 206). The hull lies along the up-left diagonal with its lit side to the quay, so the quay edge is about 14 ground units off the hull, at cell point (155, 200) in front of the gangway. The quay itself is the game's. | rendered, zoom checked |
| `ironhold_sluice_gate.png` | 1040x176 | 5 frames of 208x176 | The small sluice for the warehouse yard: a stone head wall with a slot, a three-plank gate in iron guides with a tar-weeping top, a lifting stem to a hand winch under a timber frame. Frame `0` closed, `1` and `2` opening (the gate climbs 11 and 22 px), `3` and `4` open with water spilling out in a translucent fan, two frames of foam, play them at 4 fps. Wall front corner (122, 150). Slot centre on the ground (91, 114), the spill reaches about (67, 146). Winch wheel centre (88, 66), it turns by 17 degrees per frame. | rendered, zoom checked |

What was not drawn: a death or fall frame for the three new enemies (the engine already fades the guard), the sluice yard water as tiles (the game's tide polygon does it), and a quay under the moored ship.

## Notes for the code agents

- Sizes were set against the 144 cell and then checked in the game at 1280x800 (deviceScaleFactor 2) against Kael. The cottage door in `narrative_house` is about 57 px high. The Ironhold doors run from 30 px (ferry house, no arch) to about 55 px (harbour office and tower).
- The Lockkeeper is drawn in game at scale 1.2 (the boss scale 1.45 was too big next to Kael).
- Not drawn, on purpose: a broken-shield variant of the Lockkeeper for phase 3, an inset picture for `F · Look at her hands` (a 96x72 inset like `narrative_patch` would show the short finger properly), a wall frame without Kael's name. Say if you want any of them.
- Water and fog (the tide, puddles, drizzle and ship) were checked on a flat grey ground only. They have not been seen under the game's lighting and glow pass.
- `ironhold_lock.png` is 2880x680 because it holds six shell variants.
- Regenerating overwrites only the 30 files above and in the scale-up section. The script is deterministic.
