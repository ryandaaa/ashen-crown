"""Interlude 1 sprites, Bread Before Midnight. Contract: art/interlude.md.

Run from the project root: python3 art/interlude.py [--sheet preview.png] [--only name,name]
Writes public/art/interlude_*.png and nothing else. The seed is fixed, so the output is stable.
"""
import inspect
import sys
from math import atan2, cos, floor, pi, radians, sin, sqrt
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[0] / "public/art"
sys.path.insert(0, str(HERE))
import knight as _knight  # noqa: E402  (read only, needs the path line above)

# ------------------------------------------------------------------ palette
K = "201a30"  # the Emberfall outline plum-black
# Night ground and stone: plum-black to dusty rose. No blue in the dark, the cold is kept for the river and Kael.
NIGHT = "0e0b16 1a1424 271d33 372a41 4e3a4c 6b4f58 8d6c69".split()
# Moss and ivy in the dark, dull olive.
NMOSS = "11150f 1b2a20 2b3b2c 405238".split()
# Night cobbles as the code draws them (interludeScene.js drawCobbles) so the edges blend.
COB = "141826 1c2132 23293c 3a4460".split()
# Wet slate for the river quay and the gate, the Ironhold ramp.
SL = "161427 242a3d 343f55 4a5b72 6a8096 93a9b8 c6d8dc".split()
# Water at night: the one big cold thing.
WT = "0a1220 10202e 183244 21485c 2f6378 4e8a9c 8cc0c8".split()
# Dawn at the gate: ash, lilac, one band of peach.
DW = "2c2a3e 3f3b52 56516a 746d86 9a93a6 bdb6bc d9cfc8 efd2bd f6b99a".split()
# Tallow and window light.
LAMP = "7a3a2a a65336 ed803e ff983c ffc46a ffe971 fff6c8".split()
# Timber, as in the Emberfall carts.
WOOD = "201a30 3a2431 593037 7c4540 a65336 c77341 edac65".split()
# Wood and linen after dark, for things seen only by lamp light from a distance.
NWOOD = "0a0810 150f1a 24171f 3a2429 54363a 6e4a44".split()
NLIN = "120f1a 231e2e 3b3448 574f66 786f88".split()
# Flour, linen, chalk.
FLR = "6e6070 a09aa5 cfc6c4 efe6d4 fffaee".split()
# Kael's cold lightning, as in the knock sheet.
ZAP = "2b3a63 2e8fc0 56d0f0 aaf4ff f4ffff".split()
# Town watch: oiled leather, grey wool, tin, tallow trim (not the Royal Guard bronze and plum).
WATCH_PAL = "0d0b14 1d1a24 453a34 6c5a48 94806a bba88a e4d3b0 242a26 3a443a 5a6656 7e8c74 d8c36a b8962e 6a7d8a c8d4d8".split()
GUARD_PAL = "100e19 251d29 503333 885341 c48049 f2bc68 fff1ab 301531 572158 853485 ba60ab fa9985 e94327 ffa335 fffec9".split()
KNIGHT_SRC_PAL = "090d19 141928 252d43 414f68 778da6 b3d2df f1fdff 460f29 891630 c82137 fa413b ffbb69 0983b4 34f5ff ecffff".split()

# The night houses come first: the street and the market read them back from disk.
OWNED = (
    "interlude_night_cottage interlude_night_tavern interlude_night_bakehouse "
    "interlude_cart interlude_cart_hide interlude_odile interlude_patrol interlude_watch interlude_cone "
    "interlude_kitchen interlude_street interlude_shadow interlude_market interlude_river interlude_gate "
    "interlude_cloak interlude_shield interlude_gauntlet interlude_gauntlet_spark"
).split()

im = d = rnd = None
ASSETS = {}


def begin(w, h, seed):
    global im, d, rnd
    im = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(im)
    rnd = Random(seed)


def r(a, b):
    return rnd.randint(a, b)


def pick(seq):
    return rnd.choice(seq)


def px(x):
    return floor(x + 0.5)


def rgb(c, a=255):
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)


def poly(c, *pts):
    d.polygon([(px(x), px(y)) for x, y in pts], "#" + c)


def line(c, w, *pts):
    d.line([(px(x), px(y)) for x, y in pts], "#" + c, w)


def dot(c, x, y):
    d.point((px(x), px(y)), "#" + c)


def box(c, x0, y0, x1, y1):
    d.rectangle((px(x0), px(y0), px(x1), px(y1)), "#" + c)


def oval(c, x, y, a, b):
    d.ellipse((px(x - a), px(y - b), px(x + a), px(y + b)), "#" + c)


def put(x, y, c, a=255):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((int(x), int(y)), rgb(c, a) if isinstance(c, str) else c)


def save(name, image=None, write=True):
    image = image or im
    if write:
        assert name in OWNED, f"{name} is not one of this script's files"
        OUT.mkdir(parents=True, exist_ok=True)
        image.save(OUT / (name + ".png"))
    ASSETS[name] = image
    print(name, image.size, "bbox", image.getbbox())
    return image


# ----------------------------------------------------------------- dither + light
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def bay(x, y):
    return (BAYER[y & 3][x & 3] + 0.5) / 16


def over(img, x, y, col, alpha):
    """Composite a colour with an alpha over one pixel, keeping what is under it."""
    if not (0 <= x < img.width and 0 <= y < img.height) or alpha <= 0:
        return
    p = img.getpixel((x, y))
    a2 = alpha
    a1 = p[3] / 255
    ao = a2 + a1 * (1 - a2)
    if ao <= 0:
        return
    c = tuple(int(round((col[i] * a2 + p[i] * a1 * (1 - a2)) / ao)) for i in range(3))
    img.putpixel((x, y), c + (int(round(ao * 255)),))


def light(img, cx, cy, rx, ry, col, strength=0.5, steps=3, only_opaque=False, skew=0.0):
    """A warm pool in `steps` dithered levels. The edge of each level is a 4x4 ordered pattern."""
    c = rgb(col)
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            if not (0 <= x < img.width and 0 <= y < img.height):
                continue
            nd = sqrt(((x - cx) / rx) ** 2 + ((y - cy - skew * (x - cx)) / ry) ** 2)
            if nd >= 1:
                continue
            if only_opaque and img.getpixel((x, y))[3] == 0:
                continue
            v = (1 - nd) ** 1.3 * steps
            lvl = floor(v) + (1 if v - floor(v) > bay(x, y) else 0)
            if lvl > 0:
                over(img, x, y, c, strength * min(lvl, steps) / steps)


def veil(img, box_, col, strength, steps=4, direction="down", only_opaque=True):
    """A dithered fade of a colour across a band: used for fog and for the dark that eats the tops of houses."""
    x0, y0, x1, y1 = box_
    c = rgb(col)
    for y in range(y0, y1):
        t = (y - y0) / max(1, y1 - y0 - 1)
        t = t if direction == "down" else 1 - t
        for x in range(x0, x1):
            if only_opaque and img.getpixel((x, y))[3] == 0:
                continue
            v = t * steps * strength
            lvl = floor(v) + (1 if v - floor(v) > bay(x, y) else 0)
            if lvl > 0:
                over(img, x, y, c, min(1.0, lvl / steps))


def fade_alpha(img, box_, edges, band, steps=6):
    """Fade the alpha of a picture to nothing at the chosen edges with an ordered dither."""
    x0, y0, x1, y1 = box_
    px_ = img.load()
    for y in range(y0, y1):
        for x in range(x0, x1):
            a = px_[x, y]
            if a[3] == 0:
                continue
            m = 1.0
            if "l" in edges:
                m = min(m, (x - x0) / band)
            if "r" in edges:
                m = min(m, (x1 - 1 - x) / band)
            if "t" in edges:
                m = min(m, (y - y0) / band)
            if "b" in edges:
                m = min(m, (y1 - 1 - y) / band)
            if m >= 1:
                continue
            m = max(0.0, m)
            if m * steps - floor(m * steps) <= bay(x, y):
                lvl = floor(m * steps)
            else:
                lvl = floor(m * steps) + 1
            if lvl >= steps:
                continue
            if lvl <= 0:
                px_[x, y] = (0, 0, 0, 0)
            else:
                px_[x, y] = a[:3] + (int(a[3] * lvl / steps),)


def lum(p):
    return 0.30 * p[0] + 0.59 * p[1] + 0.11 * p[2]


def ramp_pick(ramp, v):
    """Pick a ramp entry by 0..1 brightness."""
    return ramp[max(0, min(len(ramp) - 1, int(v * len(ramp))))]


# ------------------------------------------------------------------ night houses
GLOW = {(0xFF, 0xE9, 0x71), (0xFF, 0x98, 0x3C), (0xED, 0x80, 0x3E), (0xED, 0x78, 0x3C)}


def components(img, pred):
    """4-connected components of the pixels that satisfy pred, as lists of (x, y)."""
    w, h = img.size
    seen = set()
    out = []
    pix = img.load()
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or pix[x, y][3] == 0 or not pred(pix[x, y]):
                continue
            stack, comp = [(x, y)], []
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and pix[nx, ny][3] and pred(pix[nx, ny]):
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            out.append(comp)
    return out


def night_grade(src, seed, lit_share=0.4, always_lit=(), always_dark=()):
    """The same pixels, regraded: luminance maps onto the night ramp, greens go to dull moss, and each
    window pane is lit or shuttered by a seeded pick. Lit panes keep their warm colours and throw a pool."""
    rr = Random(seed)
    out = Image.new("RGBA", src.size)
    sp, op = src.load(), out.load()
    w, h = src.size
    def pane(c):
        xs, ys = [x for x, _ in c], [y for _, y in c]
        bw, bh = max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
        # a window pane is compact: roof trim and sign edges in the same orange are long and thin
        return len(c) >= 14 and 4 <= bw <= 34 and 6 <= bh <= 40 and len(c) >= 0.35 * bw * bh

    panes = [c for c in components(src, lambda p: p[:3] in GLOW) if pane(c)]

    def bbox(c):
        xs, ys = [x for x, _ in c], [y for _, y in c]
        return min(xs), min(ys), max(xs), max(ys)

    # panes split by a mullion belong to one window: merge boxes that sit within 3 px of each other
    groups = [[c] for c in panes]
    merged = True
    while merged:
        merged = False
        for i in range(len(groups)):
            for j in range(i + 1, len(groups)):
                bi = [bbox(c) for c in groups[i]]
                bj = [bbox(c) for c in groups[j]]
                x0 = min(b[0] for b in bi + bj); y0 = min(b[1] for b in bi + bj)
                x1 = max(b[2] for b in bi + bj); y1 = max(b[3] for b in bi + bj)
                near = any(a[0] - 4 <= b[2] and b[0] - 4 <= a[2] and a[1] - 4 <= b[3] and b[1] - 4 <= a[3] for a in bi for b in bj)
                if near and x1 - x0 < 36 and y1 - y0 < 44:
                    groups[i] += groups[j]
                    del groups[j]
                    merged = True
                    break
            if merged:
                break
    groups.sort(key=lambda g: (min(bbox(c)[1] for c in g), min(bbox(c)[0] for c in g)))
    lit = []  # (pixels, on, cx, cy, box)
    for g in groups:
        pts = [p for c in g for p in c]
        bx = (min(x for x, _ in pts), min(y for _, y in pts), max(x for x, _ in pts), max(y for _, y in pts))
        cx, cy = (bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2
        if any(abs(cx - ax) < 7 and abs(cy - ay) < 7 for ax, ay in always_dark):
            on = False
        elif any(abs(cx - ax) < 7 and abs(cy - ay) < 7 for ax, ay in always_lit):
            on = True
        else:
            on = rr.random() < lit_share
        lit.append((pts, on, cx, cy, bx))
    lit_px, dark_px, frame_px = set(), set(), set()
    for pts, on, cx, cy, bx in lit:
        (lit_px if on else dark_px).update(pts)
        if on:
            for yy in range(bx[1] - 1, bx[3] + 2):
                for xx in range(bx[0] - 1, bx[2] + 2):
                    frame_px.add((xx, yy))
    for y in range(h):
        for x in range(w):
            p = sp[x, y]
            if p[3] == 0:
                continue
            if (x, y) in lit_px:
                op[x, y] = p
                continue
            if (x, y) in dark_px:
                v = lum(p) / 255
                op[x, y] = rgb(NIGHT[1] if v < 0.8 else NIGHT[2])
                continue
            v = lum(p) / 255
            if (x, y) in frame_px and v < 0.5:
                # mullions and sash of a lit window pick up the warm light
                op[x, y] = rgb(ramp_pick(WOOD, 0.1 + v * 0.9))
                continue
            greenish = p[1] > p[0] + 6 and p[1] > p[2] + 6
            if greenish:
                op[x, y] = rgb(ramp_pick(NMOSS, v * 1.1))
            else:
                v = 0.08 + 0.78 * (v ** 0.95)
                op[x, y] = rgb(ramp_pick(NIGHT, v))
    for pts, on, cx, cy, bx in lit:
        if on:
            light(out, cx, cy + 6, 30, 22, "ffae48", strength=0.30, steps=3, only_opaque=True)
    return out


def make_night_houses():
    arts = {}
    for name, sprite, seed, share, al, ad in (
        ("interlude_night_cottage", "cottage", 11, 0.5, (), ()),
        ("interlude_night_tavern", "tavern", 12, 0.38, (), ()),
        ("interlude_night_bakehouse", "narrative_house", 13, 0.0, (), ()),
    ):
        src = Image.open(OUT / (sprite + ".png")).convert("RGBA")
        out = night_grade(src, seed, share, al, ad)
        if name.endswith("bakehouse"):
            tally(out)
        arts[name] = save(name, out)
    return arts


def tally(img):
    """Forty chalk strokes on the lit wall beside the door, counted in fives, one per ration day of the siege.
    The wall slopes down to the right (slope 0.5), so each group follows it."""
    rr = Random(40)
    chalk = rgb("c9bfc4")
    dim = rgb("8f8590")
    slot = 0
    for row in range(3):
        for col in range(3):
            if slot >= 8:
                break
            gx = 18 + col * 11 + rr.randint(-1, 1)
            gy = 142 + row * 12 + rr.randint(-1, 1) + int(0.5 * col * 11)
            for k in range(4):
                x = gx + k * 2 + rr.randint(0, 1) * 0
                y0 = gy + int(0.5 * k * 2) - rr.randint(0, 1)
                for t in range(6 + rr.randint(0, 1)):
                    if img.getpixel((x, y0 + t))[3]:
                        img.putpixel((x, y0 + t), chalk if (t + k) % 5 else dim)
            for t in range(9):
                x, y = gx - 1 + t, gy + 7 - int(t * 0.7) + int(0.5 * t)
                if img.getpixel((x, y))[3]:
                    img.putpixel((x, y), chalk)
            slot += 1


# ------------------------------------------------------------------ shaded shapes
from PIL import ImageChops, ImageFilter  # noqa: E402

SKIN = "3a1f24 7a4632 9b6246 bd805a d9a074 f0c090".split()
HAIR = "120e1a 1d1626 2e2236 43344a".split()
KERCH = "4a1f2c 6b3340 8c4248 a35450 c4706a".split()  # brick red, the narrative_house roof family
COAT = "151b16 24301f 35452e 4d6040 6e8458".split()  # company wool, dull olive
SKIRT = "1a1419 2e2328 453439 5f4a4e 7e6567".split()
LEATHER = "201a30 3a2431 593037 7c4540 a65336 c77341".split()
LINEN = "3b3345 6e6070 a09aa5 cfc6c4 efe6d4".split()
CLOTH = "2b2733 413d4d 5e5a6b 7e7a8a 9f9ba8".split()  # the grey bread cloth


def mask_of(pts, size=None):
    m = Image.new("L", size or im.size, 0)
    ImageDraw.Draw(m).polygon([(px(x), px(y)) for x, y in pts], 255)
    return m


def mask_oval(cx, cy, a, b, size=None):
    m = Image.new("L", size or im.size, 0)
    ImageDraw.Draw(m).ellipse((px(cx - a), px(cy - b), px(cx + a), px(cy + b)), 255)
    return m


def shade_mask(m, ramp, outline=None, depth=2):
    """Fill a mask with a 3-tone cel shade lit from the upper left: outline, base, a lit edge on the
    upper-left side and a shade edge on the lower-right. ramp = [dark, shade, base, light, spec]."""
    global d
    inner = m.filter(ImageFilter.MinFilter(3))
    outer = ImageChops.subtract(m, inner)
    im.paste(rgb(outline or K), mask=outer)
    base = rgb(ramp[2])
    im.paste(base, mask=inner)
    lit = ImageChops.multiply(inner, ImageChops.invert(ImageChops.offset(inner, depth, depth)))
    shd = ImageChops.multiply(inner, ImageChops.invert(ImageChops.offset(inner, -depth, -depth)))
    im.paste(rgb(ramp[1]), mask=shd)
    im.paste(rgb(ramp[3]), mask=lit)
    d = ImageDraw.Draw(im)
    return inner


def shape(pts, ramp, outline=None, depth=2):
    return shade_mask(mask_of(pts), ramp, outline, depth)


def ball(cx, cy, a, b, ramp, outline=None, depth=2):
    return shade_mask(mask_oval(cx, cy, a, b), ramp, outline, depth)


def stroke(x0, y0, x1, y1, w, ramp, outline=None, depth=1):
    """A thick limb: a rounded line shaded like any other shape."""
    m = Image.new("L", im.size, 0)
    dm = ImageDraw.Draw(m)
    dm.line([(px(x0), px(y0)), (px(x1), px(y1))], 255, w)
    rr_ = w / 2
    for x, y in ((x0, y0), (x1, y1)):
        dm.ellipse((px(x - rr_ + 0.5), px(y - rr_ + 0.5), px(x + rr_ - 0.5), px(y + rr_ - 0.5)), 255)
    return shade_mask(m, ramp, outline, depth)


# ------------------------------------------------------------------ Odile and her cart
CX, CY = 58, 110  # Odile's feet in the cart cell


def wheel(cx, cy, rad, ang, spokes=6):
    ball(cx, cy, rad, rad, LEATHER, depth=2)
    ball(cx, cy, rad - 3, rad - 3, ["0e0b16", "271d33", "4e3a4c", "6b4f58", "8d6c69"], outline="3a2431", depth=2)
    for k in range(spokes):
        a = ang + k * 2 * pi / spokes
        line(WOOD[5] if k % 2 == 0 else WOOD[4], 1, (cx, cy), (cx + (rad - 3) * cos(a), cy + (rad - 3) * sin(a)))
    # tyre iron on the rim and the hub
    d.arc((cx - rad, cy - rad, cx + rad, cy + rad), 200, 290, "#" + WOOD[5])
    ball(cx, cy, 3, 3, SL[:1] + ["242a3d", "4a5b72", "6a8096", "c6d8dc"], depth=1)


LOAF_AT = [(88, 3), (104, 2), (120, 3), (94, -3), (110, -3), (126, -2)]  # (x, dy): front row then back row


def loaf(x, y, kind, ramp_shift=0):
    """A baked loaf, about 11 px wide: kind 0 is a boule scored with a cross, 1 a batard with slashes."""
    crust = ["3a1f24", "7c4540", "a65336", "c77341", "edac65"]
    if kind == 0:
        ball(x, y - 3, 5, 4, crust, depth=1)
        line("3a1f24", 1, (x - 2, y - 5), (x + 2, y - 2))
        line("3a1f24", 1, (x + 2, y - 5), (x - 2, y - 2))
        dot(crust[4], x - 2, y - 4)
    else:
        ball(x, y - 2, 6, 3, crust, depth=1)
        for k in (-3, 0, 3):
            line("fbe3b1", 1, (x + k - 1, y - 4), (x + k, y - 2))
        dot(crust[4], x - 4, y - 3)


def cart(loaves, ang, bump=0):
    """The hand cart, seen from its south side. Bed top at y 70, wheel on the ground line y 110.
    A grey bread cloth lies over the bed. The two lumps at the front end are not bread."""
    by = bump
    # the two handles run back to Odile's hands
    for hy_ in (78, 85):
        line(WOOD[1], 3, (70, hy_ + by), (90, hy_ - 1 + by))
        line(WOOD[4], 1, (70, hy_ - 1 + by), (90, hy_ - 2 + by))
    # side face of the bed, planked
    shape([(84, 70 + by), (138, 70 + by), (136, 92 + by), (86, 92 + by)], WOOD[:1] + [WOOD[2], WOOD[4], WOOD[5], WOOD[6]], depth=2)
    for y in (76, 82, 88):
        line(WOOD[1], 1, (85, y + by), (137, y + by))
        line(WOOD[5], 1, (86, y + 1 + by), (136, y + 1 + by))
    rr_ = Random(5)
    for _ in range(30):
        x, y = rr_.randint(86, 136), rr_.choice((71, 72, 77, 83, 89))
        dot(rr_.choice((LINEN[3], LINEN[4], LINEN[2])), x, y + by)
    for x in (90, 132):
        line(SL[1], 2, (x, 71 + by), (x - 1, 91 + by))
    # the cloth: flat over the loaf board on the right, two lumps on the left, hem hanging over the rim
    cl = [(84, 72), (85, 64), (88, 58), (92, 56), (96, 59), (98, 64), (100, 61), (103, 59), (106, 62), (107, 67), (138, 67), (139, 72)]
    cl = [(x, y + by) for x, y in cl]
    shape(cl, CLOTH, depth=2)
    for (x0, y0, x1, y1) in ((90, 60, 92, 70), (100, 62, 102, 70), (118, 68, 119, 72), (128, 68, 129, 72)):
        line(CLOTH[1], 1, (x0, y0 + by), (x1, y1 + by))
    line(CLOTH[4], 1, (89, 57 + by), (95, 56 + by))
    line(CLOTH[4], 1, (102, 60 + by), (105, 61 + by))
    # hem scallops over the planks
    for x in range(86, 138, 6):
        line(CLOTH[2], 1, (x, 73 + by), (x + 2, 75 + by))
    # the loaves, taken from the back row first as they are given away
    # two rows of three on the flat of the cloth. Given away from the near end of the back row first.
    slots = [(112, 65), (124, 65), (135, 65), (112, 60), (124, 60), (135, 60)]
    kinds = [0, 1, 0, 1, 0, 1]
    give = [3, 5, 4, 2, 1, 0]  # the order they are taken in: the last item taken is slot 0
    left = [k for k in range(6) if k not in give[: 6 - min(loaves, 6)]]
    for k in sorted(left, key=lambda k: slots[k][1]):
        x, y = slots[k]
        loaf(x, y + by, kinds[k])
    wheel(112, 99, 11, ang)


def odile_push(i, loaves, n=6):
    """Odile pushing, facing right. Frame i of n is a full stride cycle."""
    p = i / n
    s = sin(2 * pi * p)
    c2 = cos(4 * pi * p)
    bob = round(1.1 * c2)
    L = 3  # lean into the handles
    ox, oy = CX, CY
    # far leg first, behind the skirt
    for side, tone in ((-1, 0), (1, 1)):
        sw = s * side
        fx = ox + 6 * sw - 1 + (1 if side > 0 else -1)
        lift = round(max(0.0, -cos(2 * pi * p) * side) * 4)
        hx, hy = ox + L * 0.3 + side * 2, oy - 24 + bob
        ramp = SKIRT if side < 0 else SKIRT
        stroke(hx, hy, fx, oy - 8 - lift, 6, [x for x in SKIRT] if tone else ["0e0b16"] + SKIRT[:4])
        shape([(fx - 4, oy - 9 - lift), (fx + 4, oy - 9 - lift), (fx + 9, oy - 3 - lift), (fx + 8, oy - lift), (fx - 4, oy - lift)], LEATHER, depth=2)
        line(LEATHER[5], 1, (fx - 3, oy - 8 - lift), (fx + 3, oy - 8 - lift))
    # satchel behind her hip with the tally sticks, its strap across the coat later
    sx, sy = ox - 13 + L, oy - 34 + bob
    for k, dx in enumerate((-3, 0, 3)):
        line(WOOD[6] if k != 1 else WOOD[5], 1, (sx + dx, sy - 1), (sx + dx + 1, sy - 6 - k % 2 * 2))
    line(KERCH[2], 1, (sx - 4, sy - 2), (sx + 4, sy - 2))
    shape([(sx - 7, sy), (sx + 6, sy), (sx + 7, sy + 11), (sx - 6, sy + 12)], LEATHER, depth=2)
    line(LEATHER[1], 1, (sx - 6, sy + 4), (sx + 6, sy + 4))
    dot(WOOD[6], sx + 2, sy + 5)
    # the braid
    sway = round(2 * sin(2 * pi * p + 1))
    for k in range(4):
        ball(ox + L - 6 - k * 1.5 + sway * k / 4, oy - 54 + bob + k * 4, 2.6, 2.6, HAIR, depth=1)
    # skirt
    shape([(ox + L * 0.6 - 9, oy - 32 + bob), (ox + L * 0.6 + 10, oy - 32 + bob), (ox + 13 + s * 1.5, oy - 12), (ox - 12 - s * 1.5, oy - 12)], SKIRT, depth=2)
    # coat body
    shape([(ox + L - 8, oy - 52 + bob), (ox + L + 8, oy - 50 + bob), (ox + 10, oy - 30 + bob), (ox - 10, oy - 30 + bob)], COAT, depth=2)
    # apron over the front, flour on it
    shape([(ox + L + 4, oy - 46 + bob), (ox + L + 9, oy - 44 + bob), (ox + 13 + s, oy - 14), (ox + 1, oy - 16)], LINEN, depth=2)
    line(LINEN[2], 1, (ox + 2, oy - 31 + bob), (ox + 11, oy - 31 + bob))
    rr_ = Random(10 + i)
    for _ in range(9):
        dot(LINEN[4], ox + rr_.randint(4, 11), oy - rr_.randint(18, 40) + bob)
    line(LEATHER[1], 2, (ox + L - 7, oy - 50 + bob), (ox + 6, oy - 31 + bob))
    line(LEATHER[4], 1, (ox + L - 7, oy - 51 + bob), (ox + 5, oy - 32 + bob))
    # near arm to the handle, sleeve rolled, forearm floury
    sx0, sy0 = ox + L + 2, oy - 46 + bob
    stroke(sx0, sy0, ox + 11 + L, oy - 38 + bob, 6, COAT, depth=1)
    stroke(ox + 11 + L, oy - 38 + bob, ox + 19, oy - 30, 5, SKIN, depth=1)
    for x, y in ((ox + 14 + L, oy - 36 + bob), (ox + 17, oy - 33), (ox + 18, oy - 31)):
        dot(LINEN[4], x, y)
    ball(ox + 21, oy - 29, 3, 3, SKIN, depth=1)
    # head: kerchief over the hair, a face turned to the road
    hx, hy = ox + L + 3, oy - 62 + bob
    ball(hx + 1, hy + 2, 8, 8, SKIN, depth=2)
    shape([(hx - 10, hy + 3), (hx - 9, hy - 5), (hx - 4, hy - 10), (hx + 4, hy - 10), (hx + 9, hy - 5), (hx + 8, hy - 2), (hx + 3, hy - 3), (hx - 3, hy - 2), (hx - 5, hy + 5)], KERCH, depth=2)
    shape([(hx - 14, hy - 1), (hx - 8, hy - 4), (hx - 6, hy + 4), (hx - 13, hy + 8)], KERCH, depth=1)  # the knot behind
    for k in range(4):
        line(KERCH[4], 1, (hx - 7 + k * 3, hy - 8 + (k % 2)), (hx - 6 + k * 3, hy - 4))
    # eye, brow, nose, cheek, mouth; a thumb of flour on the cheek
    line(SKIN[0], 1, (hx + 3, hy - 1), (hx + 7, hy - 1))
    dot(SKIN[0], hx + 5, hy + 1)
    dot(SKIN[0], hx + 6, hy + 1)
    dot("f1fdff", hx + 6, hy + 0)
    dot(SKIN[4], hx + 9, hy + 3)
    dot(SKIN[1], hx + 6, hy + 6)
    dot(SKIN[0], hx + 5, hy + 7)
    dot(KERCH[4], hx + 3, hy + 4)
    dot(LINEN[4], hx + 2, hy + 3)
    dot(LINEN[4], hx + 3, hy + 3)
    # neck
    box(SKIN[1], hx - 1, hy + 9, hx + 3, hy + 11)


def odile_crouch(i):
    """Odile down on her heels against the cart, cloth hem pulled over her shoulder, holding her breath.
    Faces right. Frame 0 and 1 are the two ends of a slow breath."""
    br = i % 2
    ox, oy = CX + 10, CY
    # boots, knees up
    for fx in (ox - 4, ox + 6):
        shape([(fx - 5, oy - 8), (fx + 5, oy - 8), (fx + 9, oy - 2), (fx + 8, oy), (fx - 5, oy)], LEATHER, depth=2)
    # skirt gathered over the knees
    shape([(ox - 13, oy - 26 + br), (ox + 11, oy - 26 + br), (ox + 15, oy - 9), (ox - 15, oy - 7)], SKIRT, depth=2)
    line(SKIRT[3], 1, (ox - 5, oy - 24 + br), (ox - 3, oy - 10))
    # back, coat, and the braid over the shoulder
    shape([(ox - 11, oy - 44 + br), (ox + 7, oy - 44 + br), (ox + 9, oy - 24), (ox - 13, oy - 24)], COAT, depth=2)
    line(LEATHER[1], 2, (ox - 10, oy - 42 + br), (ox + 3, oy - 28))
    for k in range(4):
        ball(ox - 11 - k * 0.5, oy - 40 + br + k * 4, 2.6, 2.6, HAIR, depth=1)
    # satchel pulled in against the knees
    shape([(ox + 7, oy - 24), (ox + 17, oy - 23), (ox + 17, oy - 12), (ox + 8, oy - 12)], LEATHER, depth=2)
    line(WOOD[6], 1, (ox + 10, oy - 25), (ox + 11, oy - 30))
    line(WOOD[5], 1, (ox + 13, oy - 25), (ox + 14, oy - 29))
    # head low, kerchief, one hand flat over the mouth
    hx, hy = ox + 1, oy - 53 + br
    ball(hx + 1, hy + 2, 8, 8, SKIN, depth=2)
    shape([(hx - 10, hy + 3), (hx - 9, hy - 5), (hx - 4, hy - 10), (hx + 4, hy - 10), (hx + 9, hy - 5), (hx + 8, hy - 2), (hx + 3, hy - 3), (hx - 3, hy - 2), (hx - 5, hy + 5)], KERCH, depth=2)
    shape([(hx - 14, hy - 1), (hx - 8, hy - 4), (hx - 6, hy + 4), (hx - 13, hy + 8)], KERCH, depth=1)
    line(SKIN[0], 1, (hx + 3, hy - 1), (hx + 7, hy - 1))
    dot("f1fdff", hx + 6, hy + 0)
    dot(SKIN[0], hx + 6, hy + 1)
    stroke(ox - 2, oy - 36 + br, hx + 6, hy + 6, 5, SKIN, depth=1)
    ball(hx + 7, hy + 6, 3, 3, SKIN, depth=1)
    dot(LINEN[4], ox - 1, oy - 35 + br)
    stroke(ox + 2, oy - 34 + br, ox + 12, oy - 24, 5, COAT, depth=1)


def odile_front(i, crouch=False):
    """Three-quarter front idle. The head and shoulders sit inside the portrait crop (50, 33, 48, 48)."""
    br = round(sin(i * pi / 2) * 0.9)
    ox, oy = 72, 110
    if crouch:
        return odile_crouch(i)
    # legs and boots
    for fx, k in ((ox - 6, 0), (ox + 6, 1)):
        stroke(fx, oy - 22, fx + (k * 2 - 1), oy - 6, 6, SKIRT, depth=1)
        shape([(fx - 5 + k, oy - 8), (fx + 5 + k, oy - 8), (fx + 8 + k, oy - 2), (fx + 7 + k, oy), (fx - 5 + k, oy)], LEATHER, depth=2)
    # skirt, coat, apron
    shape([(ox - 11, oy - 36), (ox + 11, oy - 36), (ox + 15, oy - 14), (ox - 15, oy - 14)], SKIRT, depth=2)
    shape([(ox - 13, oy - 56 + br), (ox + 13, oy - 56 + br), (ox + 14, oy - 32), (ox - 14, oy - 32)], COAT, depth=2)
    shape([(ox - 7, oy - 50 + br), (ox + 7, oy - 50 + br), (ox + 11, oy - 16), (ox - 11, oy - 16)], LINEN, depth=2)
    line(LINEN[2], 1, (ox - 8, oy - 34), (ox + 8, oy - 34))
    rr_ = Random(21)
    for _ in range(14):
        dot(LINEN[4], ox + rr_.randint(-8, 8), oy - rr_.randint(18, 48))
    # strap across the coat and the satchel on her left hip
    line(LEATHER[1], 2, (ox + 11, oy - 54 + br), (ox - 8, oy - 30))
    line(LEATHER[4], 1, (ox + 11, oy - 55 + br), (ox - 8, oy - 31))
    shape([(ox - 22, oy - 38), (ox - 10, oy - 38), (ox - 9, oy - 24), (ox - 22, oy - 23)], LEATHER, depth=2)
    for k, dx in enumerate((-19, -16, -13)):
        line(WOOD[6] if k != 1 else WOOD[5], 1, (ox + dx, oy - 39), (ox + dx + 1, oy - 44 - k % 2 * 2))
    # sleeves rolled, forearms floury, hands folded in front
    stroke(ox - 13, oy - 52 + br, ox - 15, oy - 38, 6, COAT, depth=1)
    stroke(ox + 13, oy - 52 + br, ox + 15, oy - 38, 6, COAT, depth=1)
    stroke(ox - 15, oy - 38, ox - 4, oy - 32, 5, SKIN, depth=1)
    stroke(ox + 15, oy - 38, ox + 4, oy - 32, 5, SKIN, depth=1)
    for x, y in ((ox - 13, oy - 37), (ox - 9, oy - 35), (ox + 13, oy - 37), (ox + 9, oy - 35)):
        dot(LINEN[4], x, y)
    ball(ox - 2, oy - 31, 3, 3, SKIN, depth=1)
    ball(ox + 2, oy - 31, 3, 3, SKIN, depth=1)
    # the braid over her near shoulder
    for k in range(5):
        ball(ox - 11 + k * 0.2, oy - 54 + br + k * 4, 2.8, 2.8, HAIR, depth=1)
    line(KERCH[3], 1, (ox - 12, oy - 35), (ox - 10, oy - 35))
    # head, kerchief, face turned a quarter to the right
    hx, hy = ox + 1, oy - 64 + br
    box(SKIN[1], hx - 2, hy + 9, hx + 3, hy + 13)
    ball(hx, hy, 11, 11, SKIN, depth=2)
    shape([(hx - 12, hy + 3), (hx - 11, hy - 6), (hx - 5, hy - 12), (hx + 5, hy - 12), (hx + 11, hy - 6), (hx + 10, hy - 3), (hx + 4, hy - 5), (hx - 3, hy - 4), (hx - 7, hy + 5)], KERCH, depth=2)
    shape([(hx - 16, hy - 2), (hx - 10, hy - 6), (hx - 8, hy + 5), (hx - 15, hy + 9)], KERCH, depth=1)
    for k in range(5):
        line(KERCH[4], 1, (hx - 8 + k * 4, hy - 10 + (k % 2)), (hx - 7 + k * 4, hy - 6))
    # eyes, brows, nose, mouth, flour on the cheek
    for ex in (hx - 4, hx + 4):
        line(SKIN[0], 1, (ex - 2, hy - 2), (ex + 1, hy - 3))
        box(SKIN[0], ex - 1, hy, ex + 1, hy + 1)
        dot("f1fdff", ex, hy)
    dot(SKIN[1], hx + 1, hy + 4)
    dot(SKIN[4], hx + 1, hy + 3)
    line(SKIN[0], 1, (hx - 2, hy + 7), (hx + 3, hy + 7))
    dot(KERCH[4], hx - 3, hy + 7)
    dot(LINEN[4], hx - 7, hy + 4)
    dot(LINEN[3], hx - 6, hy + 5)
    dot(LINEN[4], hx + 7, hy + 5)


def make_odile_sheets():
    cart_sheet = Image.new("RGBA", (144 * 6, 144 * 7))
    for ld in range(7):
        for i in range(6):
            begin(144, 144, 7)
            bump = 1 if i in (1, 4) else 0
            cart(ld, i * 0.52, bump)
            odile_push(i, ld)
            cart_sheet.alpha_composite(im, (144 * i, 144 * ld))
    save("interlude_cart", cart_sheet)
    hide = Image.new("RGBA", (144 * 2, 144 * 7))
    for ld in range(7):
        for i in range(2):
            begin(144, 144, 8)
            cart(ld, 0.3)
            odile_crouch(i)
            hide.alpha_composite(im, (144 * i, 144 * ld))
    save("interlude_cart_hide", hide)
    od = Image.new("RGBA", (144 * 4, 144 * 2))
    for row in range(2):
        for i in range(4):
            begin(144, 144, 9)
            odile_front(i, crouch=bool(row))
            od.alpha_composite(im, (144 * i, 144 * row))
    save("interlude_odile", od)
    return cart_sheet, hide, od


# ------------------------------------------------------------------ the town watch
# Same armature as knight.py (read, never modified). The palette is oiled leather and grey wool.
# Index order is the one knight.frame uses: 0 to 6 the body ramp, 7 to 10 the cloak ramp, 11 to 14 steel and slit.
WATCH_COLORS = "0d0b14 261a1a 4a3328 6a4f40 8c6c58 b09478 d8c0a0 1b2220 2d3a33 44564a 647a64 6a5a30 8a7438 b89e50 e8d489"
GUARD_COLORS = "100e19 251d29 503333 885341 c48049 f2bc68 fff1ab 301531 572158 853485 ba60ab fa9985 e94327 ffa335 fffec9"


class Watch:
    def __init__(self, walk=True, hand=None, free=None, finish=None, weapon=None):
        src = inspect.getsource(_knight.frame)
        assert GUARD_COLORS in src
        src = src.replace(GUARD_COLORS, WATCH_COLORS)
        plume = "    if enemy:\n        poly(7,-6,1,-3,-7,5,-10,11,-5,8,0,2,-3)\n        line(10,-4,-3,3,-8,8,-6,w=2)\n"
        assert plume in src
        src = src.replace(plume, "    if enemy:\n        pass\n")
        if walk:
            for a, b in (
                ("lean=4 if run else", "lean=2 if run else"),
                ("*9) if run else 0", "*5) if run else 0"),
                ("dx=round(10*stride)", "dx=round(7*stride)"),
                ("-(12 if run else 0)", "-(5 if run else 0)"),
                ("-(17 if run else 0)", "-(7 if run else 0)"),
                ("bob=round(3*cos(phase*2)) if run", "bob=round(2*cos(phase*2)) if run"),
            ):
                assert a in src, a
                src = src.replace(a, b)
        src = src.replace("if rear: sword()", "if rear: _SW(locals(), sword)")
        src = src.replace("if not rear: sword()", "if not rear: _SW(locals(), sword)")
        src = src.replace("    arm(1,(X+18-round(6*step),Y+36))", "    hand=_HO(locals(), hand)\n    arm(1,_FR(locals(), (X+18-round(6*step),Y+36)))", 1)
        head, tail = src.rsplit("    return img", 1)
        src = head + "    _EX(locals())\n    return img" + tail
        self.hand, self.free, self.finish, self.weapon = hand, free, finish, weapon

        def _SW(c, orig):
            if self.weapon:
                self.weapon(c)
            else:
                orig()

        def _HO(c, hnd):
            return self.hand(c, hnd) if self.hand else hnd

        def _FR(c, hnd):
            return self.free(c, hnd) if self.free else hnd

        def _EX(c):
            if self.finish:
                self.finish(c)

        ns = dict(Image=Image, ImageDraw=ImageDraw, sin=sin, cos=cos, radians=radians, pi=pi, _SW=_SW, _HO=_HO, _FR=_FR, _EX=_EX)
        exec(compile(src, "watch_variant", "exec"), ns)
        self.frame = ns["frame"]


TIN = "14131d 2e2d3a 56545f 7a7882 a3a1aa d0cfd4".split()


def lantern(c, mode):
    """A dark lantern: tin body, horn panes, a sliding shutter. 'low' has the shutter a hand's width open,
    'up' has it half open, 'ask' has it fully open. It hangs from the near hand on a short loop."""
    dr, (hx, hy), i = c["draw"], c["hand"], c["i"]
    sw = round(2 * sin(i * pi / 4 + 1.2)) if mode != "up" else round(sin(i * pi / 4))
    lx, ly = hx + 3 + sw, hy + 9
    open_ = {"low": 4, "up": 6, "ask": 9}[mode]

    def P(col, *pts):
        dr.polygon([(px(x), px(y)) for x, y in zip(pts[::2], pts[1::2])], "#" + col)

    # loop from the hand
    dr.line([(px(hx), px(hy)), (px(lx), px(ly - 8))], "#" + K, 1)
    # cap and ring
    P(K, lx - 5, ly - 6, lx, ly - 10, lx + 5, ly - 6)
    P(TIN[3], lx - 4, ly - 6, lx, ly - 9, lx + 4, ly - 6)
    dr.point((px(lx - 1), px(ly - 8)), "#" + TIN[5])
    # body
    P(K, lx - 6, ly - 6, lx + 6, ly - 6, lx + 6, ly + 6, lx - 6, ly + 6)
    P(TIN[2], lx - 5, ly - 5, lx + 5, ly - 5, lx + 5, ly + 5, lx - 5, ly + 5)
    dr.line([(px(lx - 5), px(ly - 5)), (px(lx - 5), px(ly + 5))], "#" + TIN[4], 1)
    # horn panes lit from inside, the shutter hides the rest
    for k in range(open_):
        yy = ly - 4 + k * (8 / max(1, open_))
        dr.line([(px(lx - 3), px(yy)), (px(lx + 3), px(yy))], "#" + (LAMP[5] if k % 2 else LAMP[4]), 1)
    dr.rectangle((px(lx - 2), px(ly - 3), px(lx + 2), px(ly - 3 + min(open_, 8) - 1)), "#" + LAMP[6])
    dr.line([(px(lx - 5), px(ly + 5 - 0)), (px(lx + 5), px(ly + 5))], "#" + K, 1)
    # shutter slide on the right, a ring on top
    dr.rectangle((px(lx + 3), px(ly - 4), px(lx + 4), px(ly + 3)), "#" + TIN[1])
    # base
    P(K, lx - 6, ly + 6, lx + 6, ly + 6, lx + 4, ly + 9, lx - 4, ly + 9)
    P(TIN[1], lx - 5, ly + 6, lx + 5, ly + 6, lx + 3, ly + 8, lx - 3, ly + 8)
    # a thin warm halo round the glass, dithered
    for yy in range(-9, 10):
        for xx in range(-10, 11):
            dd = sqrt((xx / 10) ** 2 + (yy / 10) ** 2)
            if 0.62 < dd < 1.0 and (xx + yy) % 2 == 0 and bay(xx + lx, yy + ly) > dd:
                X_, Y_ = lx + xx, ly + yy
                if 0 <= X_ < 144 and 0 <= Y_ < 144:
                    cur = c["img"].getpixel((X_, Y_))
                    if cur[3] == 0:
                        c["img"].putpixel((X_, Y_), rgb(LAMP[1], 150))


def hand_low(c, hnd):
    return (c["X"] + 13, c["Y"] + 41)


def hand_up(c, hnd):
    return (c["X"] + 15, c["Y"] + 21 - round(sin(c["i"] * pi / 4)))


def free_out(c, hnd):
    return (c["X"] + 34 + round(2 * sin(c["i"] * pi / 4)), c["Y"] + 33)


def patrol_frame(kind, i):
    """kind: walk, look, ask. Returns a 144x144 cell."""
    if kind == "walk":
        w = Watch(True, hand=hand_low, finish=lambda c: lantern(c, "low"), weapon=lambda c: None)
        return w.frame(1, 1, i)
    if kind == "look":
        w = Watch(False, hand=hand_up, finish=lambda c: lantern(c, "up"), weapon=lambda c: None)
        return w.frame(1, 0, i)
    w = Watch(False, hand=hand_low, free=free_out, finish=lambda c: lantern(c, "ask"), weapon=lambda c: None)
    return w.frame(1, 0, i)


def make_patrol():
    sheet = Image.new("RGBA", (144 * 8, 144 * 3))
    for row, kind in enumerate(("walk", "look", "ask")):
        for i in range(8):
            sheet.alpha_composite(patrol_frame(kind, i), (144 * i, 144 * row))
    return save("interlude_patrol", sheet)


def make_watch():
    """The marching watch behind Kael, on the guard.png grid. Spear instead of the guard's sword so the
    silhouette reads as militia from the back, and no lantern."""

    def spear(c):
        dr, (hx, hy), rear, i = c["draw"], c["hand"], c["rear"], c["i"]
        top = (hx + 21, hy - 56 + (round(sin(i * pi / 4)) if c["row"] % 3 == 1 else 0))
        dr.line([(px(hx), px(hy + 6)), (px(top[0]), px(top[1]))], "#" + K, 3)
        dr.line([(px(hx), px(hy + 6)), (px(top[0]), px(top[1]))], "#" + WOOD[4], 1)
        pts = [(top[0] - 3, top[1] + 5), (top[0] + 1, top[1] - 9), (top[0] + 4, top[1] + 3)]
        dr.polygon([(px(x), px(y)) for x, y in pts], "#" + K)
        dr.polygon([(px(x), px(y + 1)) for x, y in [(top[0] - 2, top[1] + 5), (top[0] + 1, top[1] - 7), (top[0] + 3, top[1] + 3)]], "#" + TIN[4])
        dr.point((px(top[0] - 1), px(top[1] - 2)), "#" + TIN[5])

    w = Watch(True, weapon=spear)
    sheet = Image.new("RGBA", (1152, 864))
    for row in range(6):
        for i in range(8):
            sheet.alpha_composite(w.frame(1, row, i), (144 * i, 144 * row))
    return save("interlude_watch", sheet)


def make_cone():
    """A lantern cone on the ground in the iso ratio, pointing right from (6, 48). Four stepped levels, each
    edge a 4x4 ordered dither. Row 0 is the patrol cone (narrow, dim), row 1 the ask cone (wide, hotter)."""
    sheet = Image.new("RGBA", (192, 192))
    for row, (half, reach, col, strength) in enumerate(((0.40, 186, LAMP[3], 0.55), (0.62, 180, LAMP[4], 0.72))):
        c = rgb(col)
        for y in range(96):
            for x in range(192):
                dx, dy = x - 6, (y - 48) / 0.5  # iso ratio: the ground is squashed 2:1, undo it to get the angle
                if dx < 2:
                    continue
                ang = abs(atan2(dy, dx))
                dist = sqrt(dx * dx + (dy * 0.5) ** 2)
                if ang >= half or dist >= reach:
                    continue
                v = (1 - dist / reach) ** 0.9 * (1 - (ang / half) ** 2.2) * 4
                lvl = floor(v) + (1 if v - floor(v) > bay(x, y) else 0)
                if lvl > 0:
                    sheet.putpixel((x, y + 96 * row), c[:3] + (int(255 * strength * min(lvl, 4) / 4),))
    return save("interlude_cone", sheet)


# ------------------------------------------------------------------ surfaces
def speckle(box_, ramp, seed, density=0.12, bias=None, only_opaque=True):
    """Scatter single pixels of neighbouring ramp tones over a box, so a flat fill has a grain."""
    rr_ = Random(seed)
    x0, y0, x1, y1 = box_
    n = int((x1 - x0) * (y1 - y0) * density)
    for _ in range(n):
        x, y = rr_.randint(x0, x1 - 1), rr_.randint(y0, y1 - 1)
        if only_opaque and im.getpixel((x, y))[3] == 0:
            continue
        put(x, y, rr_.choice(ramp))


def plaster(box_, seed, ramp=NIGHT, base=2):
    x0, y0, x1, y1 = box_
    box(ramp[base], x0, y0, x1, y1)
    speckle(box_, [ramp[base - 1], ramp[base + 1]], seed, 0.10)
    rr_ = Random(seed + 1)
    for _ in range(max(2, (x1 - x0) * (y1 - y0) // 900)):
        x, y = rr_.randint(x0, x1 - 6), rr_.randint(y0, y1 - 3)
        line(ramp[base - 1], 1, (x, y), (x + rr_.randint(3, 8), y + rr_.randint(-1, 1)))


def timber(x0, y0, x1, y1, lit=True):
    """A squared beam lit from the upper left: dark outline, a lit edge on the left and top."""
    box(K, x0, y0, x1, y1)
    box(WOOD[2], x0 + 1, y0 + 1, x1 - 1, y1 - 1)
    if x1 - x0 > y1 - y0:  # a horizontal beam
        line(WOOD[3], 1, (x0 + 1, y0 + 1), (x1 - 1, y0 + 1))
        line(WOOD[1], 1, (x0 + 1, y1 - 1), (x1 - 1, y1 - 1))
    else:
        line(WOOD[3], 1, (x0 + 1, y0 + 1), (x0 + 1, y1 - 1))
        line(WOOD[1], 1, (x1 - 1, y0 + 1), (x1 - 1, y1 - 1))
    speckle((x0 + 1, y0 + 1, x1, y1), [WOOD[1], WOOD[3]], x0 * 7 + y0, 0.12)


def flagstones(box_, seed, ramp=NIGHT, rows=(11, 13), wet=0.0):
    """Floor flags in staggered courses, each stone a little different in size, tone and chip."""
    rr_ = Random(seed)
    x0, y0, x1, y1 = box_
    y = y0
    while y < y1:
        hgt = rr_.randint(*rows)
        x = x0 - rr_.randint(0, 14)
        while x < x1:
            wd = rr_.randint(20, 34)
            tone = rr_.choice((1, 2, 2, 2, 3))
            xa, xb, ya, yb = max(x0, x), min(x1, x + wd), y, min(y1, y + hgt)
            if xb > xa and yb > ya:
                box(ramp[0], xa, ya, xb, yb)
                box(ramp[tone], xa, ya, xb - 1, yb - 1)
                if xb - 1 > xa and yb - 1 > ya:
                    line(ramp[min(6, tone + 1)], 1, (xa, ya), (xb - 2, ya))
                    line(ramp[min(6, tone + 1)], 1, (xa, ya), (xa, yb - 2))
                for _ in range(rr_.randint(0, 2)):
                    put(rr_.randint(xa, max(xa, xb - 2)), rr_.randint(ya, max(ya, yb - 2)), ramp[max(0, tone - 1)])
            x += wd
        y += hgt


def shelf_loaf(x, y, kind=0):
    crust = ["3a1f24", "7c4540", "a65336", "c77341", "edac65"]
    if kind == 0:
        ball(x, y - 3, 5, 4, crust, depth=1)
        line("3a1f24", 1, (x - 2, y - 5), (x + 2, y - 2))
    else:
        ball(x, y - 2, 6, 3, crust, depth=1)
        for k in (-3, 0, 3):
            line("fbe3b1", 1, (x + k - 1, y - 4), (x + k, y - 2))


def grade_prop(name, share=0.0, seed=3):
    src = Image.open(OUT / (name + ".png")).convert("RGBA")
    return night_grade(src, seed, lit_share=share)


def paste_prop(img, foot_x, foot_y, prop):
    """Paste a prop with its bottom centre on a ground point."""
    global d
    im.alpha_composite(prop, (int(foot_x - prop.width // 2), int(foot_y - prop.height)))
    d = ImageDraw.Draw(im)


# ------------------------------------------------------------------ the kitchen
def make_kitchen():
    """420x260 at world (0, -140). Image y = world y + 140. Back wall y 0..88, floor y 92..218."""
    global d
    begin(420, 260, 31)
    # outside the room and the front wall: the dark of the building
    box("0c0910", 0, 0, 419, 259)
    # back wall plaster, timber frame
    plaster((0, 0, 375, 88), 100, NIGHT, 2)
    for bx in (18, 126, 234, 342):
        timber(bx, 0, bx + 11, 90)
    timber(0, 0, 375, 7)
    timber(0, 82, 375, 91)
    # a peg rail with twelve pegs and one child's coat on the end
    timber(144, 12, 306, 15)
    for k in range(12):
        x = 148 + k * 13.5
        line(WOOD[3], 1, (x, 15), (x, 19))
        dot(WOOD[5], x, 19)
        line(NIGHT[1], 1, (x + 1, 16), (x + 1, 19))
    # the child's coat: small, wool, a hood, hanging on the last peg
    cx = 148 + 11 * 13.5
    dim_coat = ["0b0e0b", "151b16", "24301f", "35452e", "4d6040"]
    shape([(cx - 5, 20), (cx + 5, 20), (cx + 6, 38), (cx - 6, 38)], dim_coat, depth=1)
    shape([(cx - 4, 16), (cx + 4, 16), (cx + 5, 22), (cx - 5, 22)], dim_coat, depth=1)
    line(dim_coat[1], 1, (cx, 22), (cx, 37))
    # floor
    box(NIGHT[0], 0, 92, 375, 224)
    flagstones((0, 92, 375, 219), 7, NIGHT)
    # the front sill and the dark foreground wall
    box("0c0910", 0, 219, 419, 259)
    timber(0, 216, 375, 222)
    speckle((0, 223, 375, 259), [NIGHT[0], NIGHT[1]], 9, 0.08, only_opaque=False)
    # side posts
    timber(0, 0, 4, 222)
    timber(372, 0, 376, 222)
    # hearth, low, left of the back wall: stone arch, cauldron mark, embers
    hx0, hx1, hy0, hy1 = 48, 130, 22, 96
    box(K, hx0, hy0, hx1, hy1)
    for yy in range(hy0 + 1, hy1, 7):
        off = 0 if ((yy - hy0) // 7) % 2 == 0 else 6
        for xx in range(hx0 + 1 - off, hx1, 12):
            xa, xb = max(hx0 + 1, xx), min(hx1 - 1, xx + 10)
            if xb > xa:
                box(NIGHT[3 if (xx + yy) % 5 else 4], xa, yy, xb, min(hy1 - 1, yy + 5))
    # firebox: dark cavity with an arch
    cav = [(hx0 + 14, hy1), (hx0 + 14, hy0 + 30), (hx0 + 22, hy0 + 18), (hx0 + 41, hy0 + 14), (hx0 + 60, hy0 + 18), (hx0 + 68, hy0 + 30), (hx0 + 68, hy1)]
    poly("070509", *cav)
    poly("120c10", *[(x + 2, y + 2) if y < hy1 - 1 else (x, y) for x, y in cav])
    line(WOOD[1], 2, (hx0 + 14, hy0 + 32), (hx0 + 68, hy0 + 32))
    # the cauldron hook and a pale ring burnt on the back stone where the pot hung
    line(SL[2], 1, (hx0 + 41, hy0 + 14), (hx0 + 41, hy0 + 32))
    d.arc((hx0 + 29, hy0 + 33, hx0 + 53, hy0 + 49), 0, 360, "#" + NIGHT[4])
    # embers: a few coals, not a fire
    for ex, ey in ((hx0 + 24, hy1 - 6), (hx0 + 33, hy1 - 4), (hx0 + 46, hy1 - 6), (hx0 + 55, hy1 - 3), (hx0 + 38, hy1 - 8)):
        box(LAMP[1], ex, ey, ex + 5, ey + 2)
        box(LAMP[2], ex + 1, ey, ex + 4, ey + 1)
        dot(LAMP[5], ex + 2, ey)
    for k in range(7):
        put(hx0 + 22 + k * 6 + k % 2 * 2, hy1 - 11 - k % 3, LAMP[3])
    box("3a2431", hx0 + 10, hy1, hx1 - 10, hy1 + 5)
    # bread shelf with loaves and jars, between the posts
    timber(150, 36, 242, 40)
    for kx, kind in ((160, 0), (176, 1), (195, 0), (208, 1)):
        shelf_loaf(kx, 36, kind)
    for jx in (222, 232):
        shape([(jx - 4, 24), (jx + 4, 24), (jx + 5, 36), (jx - 5, 36)], ["201a30", "3a2431", "593037", "7c4540", "a65336"], depth=1)
    timber(150, 62, 242, 66)
    for kx in (158, 176, 196, 214, 232):
        ball(kx, 61, 6, 3, ["201a30", "3a2431", "593037", "7c4540", "a65336"], depth=1)
    # a dough trough under the hearth side, flour hanging in the air: speckles above
    shape([(10, 78), (40, 78), (38, 94), (12, 94)], WOOD[:1] + [WOOD[2], WOOD[3], WOOD[4], WOOD[5]], depth=1)
    line(LINEN[3], 1, (13, 79), (37, 79))
    # table along the back wall, stools pushed back, mugs left behind
    shape([(150, 90), (290, 90), (292, 100), (148, 100)], WOOD[:1] + [WOOD[2], WOOD[3], WOOD[4], WOOD[5]], depth=2)
    for lx in (154, 214, 284):
        box(WOOD[1], lx, 100, lx + 3, 112)
    rr_ = Random(2)
    for k in range(6):
        mx = 160 + k * 20 + rr_.randint(-2, 2)
        box(TIN[2], mx, 85, mx + 4, 90)
        line(TIN[4], 1, (mx, 85), (mx + 4, 85))
        dot(TIN[5], mx, 86)
    for sx_, sy_ in ((130, 120), (306, 118)):  # stools
        ball(sx_, sy_ - 8, 8, 3, WOOD[:1] + [WOOD[2], WOOD[3], WOOD[4], WOOD[5]], depth=1)
        box(WOOD[1], sx_ - 6, sy_ - 7, sx_ - 4, sy_)
        box(WOOD[1], sx_ + 4, sy_ - 7, sx_ + 6, sy_)
    # flour sacks and the barrel in the corner
    sack = ["201a30", "3b3345", "6e6070", "8d8294", "a99fae"]
    for sx_, sy_, w_, h_ in ((346, 128, 12, 20), (362, 131, 10, 17), (352, 112, 9, 14)):
        shape([(sx_ - w_ + 2, sy_ - h_), (sx_ + w_ - 2, sy_ - h_), (sx_ + w_, sy_ - 4), (sx_ + w_ - 3, sy_), (sx_ - w_ + 3, sy_), (sx_ - w_, sy_ - 4)], sack, depth=2)
        line("201a30", 1, (sx_ - 3, sy_ - h_ + 3), (sx_ + 3, sy_ - h_ + 3))  # the tied neck
        line(sack[3], 1, (sx_ - w_ + 3, sy_ - h_ + 6), (sx_ - w_ + 3, sy_ - 6))
        dot(sack[4], sx_ - w_ + 4, sy_ - h_ + 7)
    barrel = grade_prop("barrel", 0, 3)
    paste_prop(im, 22, 182, barrel)
    # a wooden horse left on the floor, and a spilled streak of flour
    shape([(222, 178), (240, 178), (241, 182), (221, 182)], WOOD[:1] + [WOOD[2], WOOD[4], WOOD[5], WOOD[6]], depth=1)
    line(WOOD[5], 1, (238, 178), (242, 171))
    line(WOOD[5], 1, (224, 182), (224, 187))
    line(WOOD[5], 1, (238, 182), (238, 187))
    dot("fbe3b1", 242, 171)
    rr_ = Random(77)
    for _ in range(46):
        put(rr_.randint(190, 262), rr_.randint(184, 200), pick(LINEN[2:5]))
    # doorway on the east wall, open to the street
    dx0, dx1, dy0, dy1 = 308, 356, 22, 98
    box(K, dx0 - 2, dy0 - 3, dx1 + 2, dy1)
    box("0b0a14", dx0, dy0, dx1, dy1)
    for yy in range(dy0, dy1):
        for xx in range(dx0, dx1):
            if (xx + yy) % 6 == 0 and yy > dy0 + 30:
                put(xx, yy, NIGHT[1])
    timber(dx0 - 4, dy0 - 6, dx1 + 4, dy0 - 2)
    # the door itself standing open against the wall, its inside face
    shape([(dx1 - 4, dy0), (dx1 + 8, dy0 + 3), (dx1 + 8, dy1 - 3), (dx1 - 4, dy1)], WOOD[:1] + [WOOD[2], WOOD[3], WOOD[4], WOOD[5]], depth=1)
    # light: embers, candles, and the cold from the street
    light(im, 90, 90, 100, 52, "ff7a2a", strength=0.46, steps=4)
    light(im, 90, 80, 44, 30, "ffae48", strength=0.30, steps=3)
    # candles
    for cx_, cy_ in ((156, 36), (240, 36), (294, 90)):
        box(WAX[2] if False else "e8dcc0", cx_ - 1, cy_ - 8, cx_ + 1, cy_)
        dot("fff6c8", cx_, cy_ - 10)
        dot("ffc46a", cx_, cy_ - 9)
        light(im, cx_, cy_ - 8, 40, 26, "ffae48", strength=0.40, steps=3)
    light(im, 332, 96, 54, 46, "8a7f9c", strength=0.30, steps=3, skew=0.0)
    # fade the inside corners with a vignette so the walkable floor is the brightest part
    veil(im, (0, 176, 376, 219), "0a0710", 0.8, steps=4, direction="down")
    veil(im, (0, 0, 376, 12), "0a0710", 1.0, steps=4, direction="up")
    return save("interlude_kitchen")


# ------------------------------------------------------------------ the street
BASE_Y = 176  # world y -44


def street_lamp(x, lit=True):
    """lamp.png as it is, a post with a lantern, graded so the wood sits in the night and the glass stays lit."""
    lamp = grade_prop("lamp", 1.0 if lit else 0.0, 4)
    paste_prop(im, x, BASE_Y + 4, lamp)
    if lit:
        ly = BASE_Y + 4 - lamp.height + 14
        light(im, x, ly + 4, 64, 40, "ffae48", strength=0.34, steps=4)
        light(im, x, BASE_Y + 14, 58, 24, "ffae48", strength=0.30, steps=4)


def make_street():
    """1020x320 at world (0, -220), transparent over the code's cobbles. Wall base at image y 176."""
    global d
    begin(1020, 320, 41)
    cottage = Image.open(OUT / "interlude_night_cottage.png").convert("RGBA")
    bake = Image.open(OUT / "interlude_night_bakehouse.png").convert("RGBA")
    tavern = Image.open(OUT / "interlude_night_tavern.png").convert("RGBA")
    door = {"cottage": 69, "bake": 82, "tavern": 79}
    # alcove zone centres in image x: 193, 413, 633, 843
    placed = []
    for kind, spr, zc in (("cottage", cottage, 193), ("bake", bake, 413), ("tavern", tavern, 633)):
        left = zc - door[kind]
        # the sprite's own ground line is its last opaque row
        bb = spr.getbbox()
        placed.append((left, BASE_Y - bb[3], spr))
    # a leaning cart shed fills the fourth alcove
    sx0, sx1 = 760, 935
    ground = BASE_Y
    # back of the shed: the dark
    poly("0b0910", (sx0, ground - 74), (sx1, ground - 86), (sx1, ground), (sx0, ground))
    for k in range(6):
        line("14101c", 1, (sx0 + 4 + k * 28, ground - 72 - k * 2), (sx0 + 4 + k * 28, ground))
    # roof boards, a low slope, shingles in dark plum
    poly(K, (sx0 - 12, ground - 72), (sx1 + 14, ground - 90), (sx1 + 14, ground - 74), (sx0 - 12, ground - 56))
    poly(NIGHT[2], (sx0 - 10, ground - 72), (sx1 + 12, ground - 89), (sx1 + 12, ground - 78), (sx0 - 10, ground - 61))
    for k in range(9):
        x = sx0 - 6 + k * 20
        line(NIGHT[1], 1, (x, ground - 71 - k * 2), (x + 7, ground - 60 - k * 2))
        line(NIGHT[3], 1, (x + 9, ground - 71 - k * 2), (x + 16, ground - 63 - k * 2))
    # posts and a crossbeam
    for px_ in (sx0, sx1 - 4):
        timber(px_, ground - 76, px_ + 5, ground)
    timber(sx0, ground - 58, sx1, ground - 54)
    # inside: a hand cart in the dark, straw, a lantern hook that is empty
    cartx = 820
    shape([(cartx, ground - 24), (cartx + 52, ground - 24), (cartx + 50, ground - 8), (cartx + 2, ground - 8)], ["0b0910", "14101c", "201a30", "2e2238", "3a2b44"], depth=1)
    ball(cartx + 34, ground - 6, 7, 7, ["0b0910", "14101c", "201a30", "2e2238", "3a2b44"], depth=1)
    line("2e2238", 3, (cartx - 20, ground - 18), (cartx, ground - 22))
    rr_ = Random(5)
    for _ in range(40):
        x, y = rr_.randint(sx0 + 6, sx1 - 8), rr_.randint(ground - 6, ground - 1)
        line(pick(["3a2b44", "4e3a4c"]), 1, (x, y), (x + rr_.randint(2, 5), y - rr_.randint(0, 2)))
    line("4e3a4c", 1, (sx0 + 18, ground - 52), (sx0 + 18, ground - 44))
    # houses, left to right so the nearer eaves overlap
    for left, top, spr in placed:
        im.alpha_composite(spr, (left, top))
    d = ImageDraw.Draw(im)
    # lamps (two lit, the rest out: lamp oil is what the siege ran out of), a rain barrel, crates at the tavern door
    street_lamp(96, True)
    street_lamp(550, False)
    street_lamp(958, True)
    barrel = grade_prop("barrel", 0, 3)
    paste_prop(im, 322, BASE_Y + 10, barrel)
    crate = grade_prop("crate", 0, 3)
    paste_prop(im, 676, BASE_Y + 9, crate)
    paste_prop(im, 704, BASE_Y + 12, grade_prop("barrel", 0, 3))
    # warm pools on the ground under the lit windows of each house (the ground is transparent: the pool
    # is drawn as a stepped warm tint with alpha, so the code's cobbles show through it)
    for cx_, cy_, rx_, ry_, st in ((258, BASE_Y + 22, 30, 14, 0.24), (656, BASE_Y + 20, 46, 18, 0.26), (598, BASE_Y + 22, 28, 12, 0.22)):
        light(im, cx_, cy_, rx_, ry_, "ffae48", strength=st, steps=3)
    # dark under every eave, and the tops of the houses go out in the dark with a dither
    for left, top, spr in placed:
        pass
    veil(im, (0, 0, 1020, 140), "0a0710", 0.97, steps=6, direction="up")
    fade_alpha(im, (0, 0, 1020, 320), "t", 16, steps=6)
    return save("interlude_street")


def make_shadow():
    """96x52 alpha mask for an alcove. Dark under the eave at the top (the wall side), thinning into the street,
    and ragged at the sides, in four stepped levels."""
    img = Image.new("RGBA", (96, 52))
    rr_ = Random(8)
    for y in range(52):
        for x in range(96):
            nx = (x - 47.5) / 47.5
            ny = (y - 14) / 38.0
            dist = sqrt((nx * 1.0) ** 2 + (max(0.0, ny)) ** 2 * 1.3 + (min(0.0, ny) * 0.5) ** 2)
            v = (1 - dist) * 4.3 + (rr_.random() - 0.5) * 0.35
            if v <= 0:
                continue
            lvl = floor(v) + (1 if v - floor(v) > bay(x, y) else 0)
            lvl = min(4, lvl)
            if lvl > 0:
                img.putpixel((x, y), rgb("06040a", int(255 * lvl / 4)))
    return save("interlude_shadow", img)


# ------------------------------------------------------------------ ground helpers
def cobbles(box_, seed, ramp, size=(22, 14), edge=None, skip=0.18):
    """Staggered stones the way the code's drawCobbles lays them, so a faded edge meets the code's pattern."""
    rr_ = Random(seed)
    x0, y0, x1, y1 = box_
    sw, sh = size
    box(ramp[0], x0, y0, x1 - 1, y1 - 1)
    row = 0
    for y in range(y0, y1, sh):
        shift = (row & 1) * (sw // 2)
        for x in range(x0 - sw, x1 + sw, sw):
            if rr_.random() < skip:
                continue
            xa, ya = x + shift + rr_.randint(0, 1), y + rr_.randint(0, 1)
            xb, yb = min(x1 - 1, xa + sw - 6 + rr_.randint(0, 3)), min(y1 - 1, ya + sh - 5)
            xa = max(x0, xa)
            if xb <= xa or yb <= ya:
                continue
            box(ramp[rr_.choice((1, 2, 2))], xa, ya, xb, yb)
            if edge and rr_.random() > 0.55:
                line(edge, 1, (xa + 1, ya), (min(xb, xa + 10), ya))
        row += 1


def masonry_wall(box_, seed, ramp, course=(8, 10), lit=True):
    """A flat wall of ashlar blocks: courses of different height, each block with its own tone and a lit top edge."""
    rr_ = Random(seed)
    x0, y0, x1, y1 = box_
    box(ramp[0], x0, y0, x1, y1)
    y = y0
    while y < y1:
        hgt = rr_.randint(*course)
        x = x0 - rr_.randint(0, 20)
        while x < x1:
            wd = rr_.randint(18, 34)
            tone = rr_.choice((1, 2, 2, 3))
            xa, xb, yb = max(x0, x + 1), min(x1, x + wd), min(y1, y + hgt - 1)
            if xb > xa and yb > y:
                box(ramp[tone], xa, y + 1, xb - 1, yb)
                if lit:
                    line(ramp[min(len(ramp) - 1, tone + 1)], 1, (xa, y + 1), (xb - 1, y + 1))
                if rr_.random() < 0.18:
                    put(rr_.randint(xa, xb - 1), rr_.randint(y + 2, max(y + 2, yb)), ramp[max(0, tone - 1)])
            x += wd
        y += hgt


def tint_prop(name, ramp, seed=3, share=0.0):
    return grade_prop(name, share, seed)


# ------------------------------------------------------------------ the market crossing
def make_market():
    """620x420 at world (-40, -240). World (x, y) is image (x + 40, y + 240). Walkable y -48..56 is image y 192..296."""
    global d
    begin(620, 420, 51)
    # ground: night cobbles in the code's own colours, the cross street paved in larger flags
    cobbles((0, 0, 620, 420), 5, COB, edge=COB[3])
    lx0, lx1 = 260, 376  # the cross street, world x 220..336
    box(COB[0], lx0 - 4, 0, lx1 + 4, 420)
    flagstones((lx0, 0, lx1, 420), 9, ["0e0d16", "181625", "211d33", "2c2740", "3a3452", "4a4366", "5e5880"], rows=(14, 18))
    for xk in (lx0 - 3, lx1 + 1):
        line("07060c", 2, (xk, 0), (xk, 419))
        line(COB[3], 1, (xk - 1 if xk < lx0 else xk + 2, 0), (xk - 1 if xk < lx0 else xk + 2, 419))
    # wheel ruts down the lane: two worn bands, broken here and there
    rr_ = Random(12)
    for rx in (292, 340):
        yy = 70
        while yy < 410:
            seg = rr_.randint(18, 60)
            jitter = rr_.randint(-1, 1)
            for y in range(yy, min(410, yy + seg)):
                box("0a0910", rx + jitter, y, rx + jitter + 1, y)
                if y % 3:
                    put(rx + jitter + 2, y, "151220")
            yy += seg + rr_.randint(6, 20)
    # corner buildings, night graded: the tavern at the left, the tower and a cottage at the right
    tav = Image.open(OUT / "interlude_night_tavern.png").convert("RGBA")
    cot = Image.open(OUT / "interlude_night_cottage.png").convert("RGBA")
    tow = grade_prop("tower", 0.0, 6)
    # the tower's windows are the only ones lit there: grade_prop with share 0 darkens them, so relight two
    tow = night_grade(Image.open(OUT / "tower.png").convert("RGBA"), 6, lit_share=1.0)
    im.alpha_composite(tav, (-28, 188 - tav.getbbox()[3]))
    d = ImageDraw.Draw(im)
    paste_prop(im, 440, 192, tow)
    cot_f = cot.transpose(Image.FLIP_LEFT_RIGHT)
    im.alpha_composite(cot_f, (500, 200 - cot_f.getbbox()[3]))
    d = ImageDraw.Draw(im)
    # a packed-up market stall: four posts, an awning rolled and tied, an empty counter
    sx, sy = 120, 214
    for px_ in (sx, sx + 64):
        box(K, px_, sy - 52, px_ + 4, sy)
        box(NWOOD[2], px_ + 1, sy - 52, px_ + 3, sy)
        line(NWOOD[4], 1, (px_ + 1, sy - 52), (px_ + 1, sy))
    shape([(sx - 4, sy - 30), (sx + 72, sy - 30), (sx + 72, sy - 20), (sx - 4, sy - 20)], NWOOD, depth=2)
    shape([(sx - 8, sy - 62), (sx + 76, sy - 62), (sx + 76, sy - 54), (sx - 8, sy - 54)], NLIN, depth=1)  # the rolled awning
    for k in range(8):
        line(NLIN[1], 1, (sx - 6 + k * 11, sy - 62), (sx - 6 + k * 11, sy - 54))
    for x in (sx + 8, sx + 54):
        line(NWOOD[4], 2, (x, sy - 62), (x, sy - 53))  # the ties
    line(K, 1, (sx - 4, sy - 20), (sx + 72, sy - 20))
    for x in (sx + 6, sx + 62):
        box(NWOOD[2], x, sy - 20, x + 3, sy)
    # crates and a barrel by the stall (world 110..190)
    paste_prop(im, 226, 222, grade_prop("crate", 0, 3))
    paste_prop(im, 70, 246, grade_prop("barrel", 0, 3))
    # lamps at the lane edge (world 206 and 358), lit, with pools on the paving
    for lamp_x in (246, 398):
        lamp = grade_prop("lamp", 1.0, 4)
        paste_prop(im, lamp_x, 238, lamp)
        ly = 238 - lamp.height + 12
        light(im, lamp_x, ly + 4, 70, 46, "ffae48", strength=0.34, steps=4)
        light(im, lamp_x, 250, 58, 29, "ffae48", strength=0.26, steps=4)
    # the bell in the tower: nothing drawn. Warm light spills from the tower windows onto the lane
    light(im, 440, 190, 50, 26, "ffae48", strength=0.20, steps=3)
    # night falls off at the top and the edges
    veil(im, (0, 0, 620, 150), "08070d", 0.95, steps=6, direction="up")
    fade_alpha(im, (0, 0, 620, 420), "t", 20, steps=6)
    fade_alpha(im, (0, 0, 620, 420), "lrb", 28, steps=6)
    return save("interlude_market")


# ------------------------------------------------------------------ the river gate
def make_river():
    """560x380 at world (-30, -210). World (x, y) is image (x + 30, y + 210). Quay lip at world x 338 = image 368."""
    global d
    begin(560, 380, 61)
    lip = 368
    # water east of the quay: the one big cold area
    box(WT[1], lip, 150, 559, 379)
    rr_ = Random(3)
    for k in range(150):
        x, y = rr_.randint(lip + 6, 556), rr_.randint(154, 376)
        w_ = rr_.randint(5, 20)
        line(rr_.choice((WT[2], WT[2], WT[3], WT[4])), 1, (x, y), (x + w_, y))
    for k in range(14):
        x, y = rr_.randint(lip + 20, 520), rr_.randint(170, 370)
        line(WT[5], 1, (x, y), (x + rr_.randint(6, 14), y))
    # the quay: wet slate flags, darker than the code's cobbles but the same family
    cobbles((0, 150, lip, 380), 14, ["0c1119", "141c2a", "1b2536", "232f44", "2d3b52"], size=(24, 15), edge="3a4a64", skip=0.12)
    # wet shine on the quay: dithered pale streaks
    for y in range(180, 380, 9):
        for x in range(8, lip - 6, 7):
            if bay(x, y) > 0.9:
                put(x, y, "3a4a64")
    # the quay lip: a long coping stone line and a face dropping into the water
    box("05080d", lip - 3, 150, lip + 1, 379)
    box(SL[3], lip - 2, 150, lip, 379)
    line(SL[5], 1, (lip - 2, 150), (lip - 2, 379))
    for y in range(150, 380, 14):
        line("0a1018", 1, (lip - 2, y), (lip, y))
    # the landing stage: planks running east over the water, on piles
    py0, py1 = 168, 226
    for x in range(lip, 506, 12):
        box(NWOOD[0], x, py0, x + 10, py1)
        box(NWOOD[1], x, py0 + 1, x + 9, py1 - 1)
        for yy in range(py0 + 2, py1, 7):
            box(NWOOD[2 if (x // 12 + yy) % 3 else 3], x + 1, yy, x + 8, yy + 4)
            line(NWOOD[4], 1, (x + 1, yy), (x + 8, yy))
        speckle((x, py0, x + 10, py1), [NWOOD[1], NWOOD[2]], x, 0.10)
    line(K, 2, (lip, py1 + 1), (505, py1 + 1))
    line(K, 2, (lip, py0 - 1), (505, py0 - 1))
    for x in (400, 460, 504):
        box(K, x, py1, x + 5, py1 + 20)
        box(NWOOD[2], x + 1, py1, x + 4, py1 + 19)
        line(NWOOD[4], 1, (x + 1, py1), (x + 1, py1 + 19))
        d.arc((x - 6, py1 + 17, x + 11, py1 + 25), 0, 360, "#" + WT[5])
    # the boat, graded cold, moored on the south side with its bow to the landing
    boat = Image.open(OUT / "ironhold_boat.png").convert("RGBA").crop((0, 0, 184, 116))
    bb = boat.getbbox()
    bsp = Image.new("RGBA", boat.size)
    bp, op = boat.load(), bsp.load()
    for y in range(boat.height):
        for x in range(boat.width):
            q = bp[x, y]
            if q[3] == 0:
                continue
            v = lum(q) / 255
            if q[2] > q[0]:  # the foam ring of the original: kept cold
                op[x, y] = rgb(ramp_pick(WT, 0.25 + v * 0.7), q[3])
            else:
                op[x, y] = rgb(ramp_pick(["0e0b16", "271d33", "3a2431", "593037", "7c4540", "a65336"], 0.05 + v * 0.8), q[3])
    bx, by = 400, 228
    im.alpha_composite(bsp, (bx, by))
    d = ImageDraw.Draw(im)
    # three hooded shapes already seated, low
    for hx_, hy_ in ((bx + 82, by + 38), (bx + 98, by + 45), (bx + 114, by + 51)):
        shape([(hx_ - 6, hy_ + 6), (hx_ - 5, hy_ - 4), (hx_ - 1, hy_ - 9), (hx_ + 4, hy_ - 7), (hx_ + 6, hy_ + 6)], ["0a0810", "14101c", "201a30", "2e2238", "3a2b44"], depth=1)
        dot("0a0810", hx_ + 1, hy_ - 5)
    # the water gate in the north wall: a long ashlar face, the arch in it, a grille, the stair
    masonry_wall((0, 0, 560, 160), 17, ["080b11", "121923", "1a2230", "242e40", "334158"], course=(10, 14))
    box("05080d", 0, 150, 559, 160)
    box(SL[2], 0, 152, 559, 154)
    line(SL[4], 1, (0, 152), (559, 152))
    ax0, ax1, ay_top, ay_bot = 258, 410, 36, 162
    # the arch: voussoirs ring, a black opening, water and a stair inside
    ring = [(ax0 - 10, ay_bot), (ax0 - 10, ay_top + 40), (ax0 + 6, ay_top + 8), ((ax0 + ax1) / 2, ay_top - 8), (ax1 - 6, ay_top + 8), (ax1 + 10, ay_top + 40), (ax1 + 10, ay_bot)]
    poly(K, *ring)
    inner = [(ax0, ay_bot), (ax0, ay_top + 44), (ax0 + 12, ay_top + 16), ((ax0 + ax1) / 2, ay_top + 4), (ax1 - 12, ay_top + 16), (ax1, ay_top + 44), (ax1, ay_bot)]
    poly("04070b", *inner)
    for k in range(18):
        a0 = pi + k * pi / 17
        cx_, cy_ = (ax0 + ax1) / 2, ay_top + 52
        rx_, ry_ = (ax1 - ax0) / 2 + 6, 52
        x_, y_ = cx_ + rx_ * cos(a0), cy_ + ry_ * sin(a0)
        x2, y2 = cx_ + (rx_ + 9) * cos(a0), cy_ + (ry_ + 9) * sin(a0)
        line(SL[3] if k % 3 else SL[4], 2, (x_, y_), (x2, y2))
        line("05080d", 1, (x_, y_), (x2, y2))
    # water inside the arch with a few cold glints, and the stair going down into it
    for y in range(ay_top + 70, ay_bot):
        for x in range(ax0 + 1, ax1):
            if (x * 3 + y * 5) % 11 == 0:
                put(x, y, WT[2])
    for k in range(5):
        y = ay_bot - 22 + k * 5
        line(SL[2 + k % 2], 1, (ax0 + 20 - k * 2, y), (ax1 - 20 + k * 2, y))
        line("05080d", 1, (ax0 + 20 - k * 2, y + 1), (ax1 - 20 + k * 2, y + 1))
    # a raised iron grille hanging in the top of the opening
    for x in range(ax0 + 6, ax1 - 4, 9):
        line(I2 := "3b3a47", 1, (x, ay_top + 24 - abs((ax0 + ax1) / 2 - x) // 6), (x, ay_top + 54))
    # mooring rings
    for x in (60, 120, 540):
        d.arc((x - 3, 138, x + 3, 146), 0, 360, "#" + SL[5])
    # the lantern post at world 329: warm light on the planks and the wall
    lamp = grade_prop("lamp", 1.0, 4)
    paste_prop(im, 359, 206, lamp)
    ly = 206 - lamp.height + 12
    light(im, 359, ly + 4, 76, 52, "ffae48", strength=0.36, steps=4)
    light(im, 366, 210, 76, 26, "ffae48", strength=0.34, steps=4)
    # a barrel on the quay (world 150)
    paste_prop(im, 190, 248, grade_prop("barrel", 0, 3))
    # cold sheen from the river on the arch and the planks
    light(im, 470, 240, 90, 40, "5a95a5", strength=0.10, steps=3)
    veil(im, (0, 0, 560, 90), "05070c", 0.92, steps=6, direction="up")
    fade_alpha(im, (0, 0, 560, 380), "t", 16, steps=6)
    fade_alpha(im, (0, 0, 560, 380), "lrb", 28, steps=6)
    return save("interlude_river")


# ------------------------------------------------------------------ the west gate at dawn
def dawn_grade(src):
    """Luminance onto the dawn ramp. Windows go dark, greens go grey: nothing is lit at the gate."""
    out = Image.new("RGBA", src.size)
    sp, op = src.load(), out.load()
    for y in range(src.height):
        for x in range(src.width):
            q = sp[x, y]
            if q[3] == 0:
                continue
            v = lum(q) / 255
            if q[:3] in GLOW:
                op[x, y] = rgb(DW[1])
            elif q[0] > 150 and q[1] < 90 and q[2] < 90:  # the red pennant
                op[x, y] = rgb("5a3a4a")
            else:
                op[x, y] = rgb(ramp_pick(DW[:7], 0.08 + 0.72 * v))
    return out


def make_gate():
    """540x380 at world (-40, -230). World (x, y) is image (x + 40, y + 230). Heap at image (336, 242), kept clear."""
    global d
    begin(540, 380, 71)
    ground = ["2c2a3e", "353249", "403c56", "4e4a66", "6a6580"]
    cobbles((0, 150, 540, 380), 21, ground, edge="746d86", skip=0.14)
    # dew on the stones and a grey sheen where the wet runs
    rr_ = Random(9)
    for _ in range(260):
        put(rr_.randint(4, 535), rr_.randint(160, 375), rr_.choice(("746d86", "9a93a6", "56516a")))
    # the wall and the gate house
    masonry_wall((0, 0, 540, 176), 23, ["2c2a3e", "3a3650", "4a4662", "5d5877", "756f8e"], course=(10, 14))
    box("1e1c2c", 0, 168, 539, 182)
    box(DW[2], 0, 176, 539, 178)
    line(DW[4], 1, (0, 176), (539, 176))
    for x in range(0, 540, 17):  # a plinth of larger stones under the wall
        line("1e1c2c", 1, (x + (x // 17 % 3), 178), (x + (x // 17 % 3), 182))
    # the tunnel mouth, world x 190..422
    ax0, ax1, top = 250, 438, 18
    outer = [(ax0 - 14, 182), (ax0 - 14, top + 52), (ax0 + 4, top + 12), ((ax0 + ax1) / 2, top - 6), (ax1 - 4, top + 12), (ax1 + 14, top + 52), (ax1 + 14, 182)]
    poly("14121e", *outer)
    mid = [(ax0 - 8, 182), (ax0 - 8, top + 54), (ax0 + 8, top + 16), ((ax0 + ax1) / 2, top - 1), (ax1 - 8, top + 16), (ax1 + 8, top + 54), (ax1 + 8, 182)]
    poly("4a4662", *mid)
    for k in range(22):  # voussoir joints
        a0 = pi + k * pi / 21
        cx_, cy_ = (ax0 + ax1) / 2, top + 66
        rx0, ry0 = (ax1 - ax0) / 2 - 2, 66
        line("2c2a3e", 1, (cx_ + rx0 * cos(a0), cy_ + ry0 * sin(a0)), (cx_ + (rx0 + 12) * cos(a0), cy_ + (ry0 + 12) * sin(a0)))
    inner = [(ax0, 182), (ax0, top + 56), (ax0 + 12, top + 24), ((ax0 + ax1) / 2, top + 10), (ax1 - 12, top + 24), (ax1, top + 56), (ax1, 182)]
    poly("0a0910", *inner)
    # the far end of the passage: a smaller arch, lit, the horizon band
    fx0, fx1, ftop = 318, 370, 84
    far = [(fx0, 150), (fx0, ftop + 22), (fx0 + 8, ftop + 6), ((fx0 + fx1) / 2, ftop), (fx1 - 8, ftop + 6), (fx1, ftop + 22), (fx1, 150)]
    poly("3a3650", *far)
    for yy in range(ftop + 1, 150):
        t = (yy - ftop) / (150 - ftop)
        col = DW[8] if t > 0.78 else DW[7] if t > 0.55 else DW[6] if t > 0.32 else DW[5]
        for xx in range(fx0 + 2, fx1 - 1):
            if bay(xx, yy) > 0.35 or t > 0.5:
                if (xx - (fx0 + fx1) / 2) ** 2 / ((fx1 - fx0) / 2 - 2) ** 2 + max(0, ftop + 22 - yy) ** 2 / 400 < 1.0:
                    put(xx, yy, col)
    # the passage floor running away, and a pale light on it
    for yy in range(150, 182):
        t = (yy - 150) / 32
        for xx in range(ax0 + 1, ax1):
            ww = 26 + t * ((ax1 - ax0) / 2 - 26)
            if abs(xx - (ax0 + ax1) / 2) < ww:
                if bay(xx, yy) > 1 - (1 - t) * 0.9:
                    put(xx, yy, DW[3] if (xx // 6 + yy // 4) % 2 else DW[2])
    # the raised portcullis: iron teeth hanging in the top of the opening
    for x in range(ax0 + 6, ax1 - 4, 11):
        yb = top + 28 + 6 + abs((ax0 + ax1) / 2 - x) // 5
        line("0a0910", 3, (x, top + 6 + abs((ax0 + ax1) / 2 - x) // 3), (x, yb))
        line("3b3a47", 1, (x - 1, top + 6 + abs((ax0 + ax1) / 2 - x) // 3), (x - 1, yb))
        poly("0a0910", (x - 2, yb), (x + 2, yb), (x, yb + 6))
    for yy in (top + 30, top + 44):
        line("0a0910", 2, (ax0 + 6, yy + abs(0)), (ax1 - 6, yy))
        line("3b3a47", 1, (ax0 + 6, yy - 1), (ax1 - 6, yy - 1))
    # the west tower foot at the left, regraded for dawn
    tow = dawn_grade(Image.open(OUT / "tower.png").convert("RGBA"))
    im.alpha_composite(tow, (6, 200 - tow.getbbox()[3]))
    d = ImageDraw.Draw(im)
    # a bare flag pole on the wall top: the banner was taken down at midnight
    line("14121e", 2, (506, 0), (506, 20))
    # what was left behind (the heap, cloaks and shields are the code's): shafts, a hat, a dead lantern, straw
    for (x0, y0, x1, y1, n) in ((152, 262, 220, 280, 0), (396, 250, 452, 238, 1), (88, 226, 132, 244, 2)):
        line(K, 3, (x0, y0), (x1, y1))
        line(WOOD[4] if n != 1 else WOOD[3], 1, (x0, y0 - 1), (x1, y1 - 1))
        # the broken end splinters
        line(WOOD[6], 1, (x1, y1 - 1), (x1 + 2, y1 - 3))
        line(WOOD[6], 1, (x1, y1), (x1 + 3, y1 + 1))
    # a kettle hat on its back
    hx_, hy_ = 456, 300
    ball(hx_, hy_ - 4, 11, 6, ["0d0b14", "261a1a", "4a3328", "6a4f40", "8c6c58"], depth=2)
    d.ellipse((px(hx_ - 17), px(hy_ - 3), px(hx_ + 17), px(hy_ + 3)), "#4a3328", "#14121e")
    d.ellipse((px(hx_ - 9), px(hy_ - 6), px(hx_ + 9), px(hy_ + 1)), "#14121e")
    # the dead lantern, on its side, the horn panes dark
    lx, ly = 136, 316
    shape([(lx - 10, ly - 5), (lx + 6, ly - 5), (lx + 6, ly + 6), (lx - 10, ly + 6)], TIN, depth=1)
    box("0a0910", lx - 7, ly - 3, lx + 3, ly + 3)
    line(TIN[4], 1, (lx - 10, ly - 5), (lx + 6, ly - 5))
    line(K, 1, (lx + 6, ly), (lx + 14, ly - 6))
    # a thread of smoke from the wick, three dithered puffs
    for k in range(7):
        put(lx - 3 + (k % 3 - 1) * 1, ly - 8 - k * 3, DW[4 + (k % 2)])
        put(lx - 2 + (k % 3 - 1) * 2, ly - 8 - k * 3, DW[3])
    # straw and scuff marks
    for _ in range(60):
        x, y = rr_.randint(60, 480), rr_.randint(196, 360)
        line(rr_.choice(("8a7a5c", "6a5f48", "a6966c")), 1, (x, y), (x + rr_.randint(3, 7), y + rr_.randint(-2, 1)))
    for sx_ in (180, 380):
        for k in range(18):
            put(sx_ + k * 3 + rr_.randint(-1, 1), 200 + k * 2 + rr_.randint(-1, 1), "1e1c2c")
    # fog: dithered bands that thicken in the middle and thin out at both edges, uneven along their length
    for y0, y1, st_, ph in ((128, 206, 0.50, 1.0), (244, 296, 0.42, 2.3), (318, 372, 0.46, 4.1)):
        for yy in range(y0, y1):
            t = sin(pi * (yy - y0) / (y1 - y0))
            for xx in range(540):
                v = t * st_ * (0.55 + 0.45 * sin(xx / 37.0 + ph) * sin(xx / 71.0 + ph * 1.7 + yy / 23.0))
                if v > 0:
                    lvl = v * 4
                    n_ = floor(lvl) + (1 if lvl - floor(lvl) > bay(xx, yy) else 0)
                    if n_ > 0:
                        over(im, xx, yy, rgb(DW[6]), min(0.55, n_ * 0.14))
    # cold slate cast over the whole, with the one peach band low in the passage
    veil(im, (0, 0, 540, 90), "14121e", 0.85, steps=6, direction="up")
    fade_alpha(im, (0, 0, 540, 380), "t", 14, steps=6)
    fade_alpha(im, (0, 0, 540, 380), "lrb", 28, steps=6)
    return save("interlude_gate")


# ------------------------------------------------------------------ small props
def make_cloak():
    """44x24: a folded watch cloak seen from above, grey-green wool, a brass clasp."""
    begin(44, 24, 81)
    pal = "0d0b14 1b2220 2d3a33 44564a 647a64".split()
    ramp = pal
    pts = [(2, 14), (6, 5), (16, 2), (30, 3), (41, 9), (40, 17), (28, 21), (14, 21), (6, 19)]
    shape(pts, ramp, depth=2)
    # three fold lines running the length of the cloth, the near one lit
    line(pal[1], 1, (7, 12), (20, 8), (38, 12))
    line(pal[4], 1, (8, 10), (20, 6), (34, 8))
    line(pal[1], 1, (9, 17), (22, 14), (36, 17))
    # the hood end, rolled, on the left
    ball(9, 13, 5, 5, ramp, depth=1)
    # clasp, tallow-yellow, and a frayed hem
    box("8a7438", 30, 7, 32, 9)
    dot("e8d489", 30, 7)
    for k in range(5):
        dot(pal[3], 14 + k * 4, 21 + (k % 2))
    return save("interlude_cloak")


def make_shield():
    """36x22: a round watch shield lying face up, oiled boards, a tallow stripe, an iron boss."""
    begin(36, 22, 82)
    ball(18, 11, 17, 9, ["0d0b14", "261a1a", "4a3328", "6a4f40", "8c6c58"], depth=2)
    # boards running left to right, flattened by the angle
    for yy in (6, 11, 15):
        line("261a1a", 1, (5 + abs(yy - 11) // 2, yy), (31 - abs(yy - 11) // 2, yy))
    # tallow stripe across the middle
    for xx in range(8, 29):
        put(xx, 9, "b8962e")
        put(xx, 10, "8a7438")
    line("e8d489", 1, (10, 9), (16, 9))
    # the boss
    ball(18, 10, 4, 3, TIN, depth=1)
    dot(TIN[5], 17, 9)
    # rim iron
    d.arc((1, 2, 34, 20), 200, 330, "#" + TIN[3])
    return save("interlude_shield")


def gauntlet_cell(f):
    """56x40: Kael's steel gauntlet lying palm down, cuff on the left under the cloth, fingers half curled
    to the right. Frame f 0..3 is the spark: a pin, a short arc, a long arc, fading motes."""
    begin(56, 40, 83 + f)
    st = "090d19 1c2540 36486a 5d7494 8fa8c4 c4dcea f1fdff".split()
    # forearm cuff: steel with the red lining showing at the open end
    shape([(2, 16), (16, 13), (18, 29), (3, 30)], st, depth=2)
    line("891630", 2, (3, 16), (3, 29))
    line("c82137", 1, (2, 17), (2, 28))
    line(st[5], 1, (5, 15), (15, 13))
    line(st[1], 1, (10, 17), (11, 28))
    # the back of the hand, a plate with a ridge and a rivet row
    shape([(16, 13), (30, 12), (35, 16), (35, 28), (18, 30)], st, depth=2)
    line(st[5], 1, (19, 14), (30, 13))
    line(st[1], 1, (22, 17), (33, 22))
    for rx in (21, 25, 29):
        dot(st[6], rx, 15)
    # four fingers: each its own segmented bar, curling down and away, the nearest the biggest
    for k, (fx, fy, ln, curl) in enumerate(((33, 14, 11, 1), (34, 18, 13, 2), (34, 22, 12, 2), (32, 26, 9, 3))):
        ex, ey = fx + ln - 3, fy + curl
        stroke(fx, fy, ex, ey, 5, st, depth=1)
        line(st[1], 1, (fx + 4, fy - 2), (fx + 4, fy + 2))
        line(st[1], 1, (fx + 8, fy - 2 + curl // 2), (fx + 8, fy + 2 + curl // 2))
        line(st[5], 1, (fx + 1, fy - 2), (fx + ln - 5, fy - 2 + curl))
        ball(ex + 1, ey + 1, 2, 2, st, depth=1)
    # the thumb tucked in under the palm
    stroke(22, 29, 31, 33, 4, st, depth=1)
    line(st[5], 1, (23, 28), (29, 31))
    # spark: starts at the knuckles (36, 15) and climbs
    sp = ZAP
    if f == 0:
        dot(sp[3], 38, 13)
        dot(sp[4], 38, 12)
        dot(sp[1], 39, 13)
    elif f == 1:
        pts = [(37, 13), (39, 10), (38, 7), (41, 4)]
        line(sp[1], 1, *pts)
        line(sp[3], 1, pts[0], pts[1])
        dot(sp[4], 41, 4)
        dot(sp[2], 35, 10)
    elif f == 2:
        pts = [(37, 13), (40, 9), (37, 6), (41, 3), (39, 0)]
        line(sp[1], 2, *pts)
        line(sp[3], 1, *pts)
        dot(sp[4], 39, 0)
        dot(sp[2], 34, 7)
        dot(sp[2], 44, 6)
    else:
        for x, y, c in ((40, 7, 3), (37, 3, 2), (42, 2, 2), (39, 10, 1), (35, 6, 1), (43, 9, 1)):
            dot(sp[c], x, y)
    return im.copy()


def make_gauntlet():
    cells = [gauntlet_cell(f) for f in range(4)]
    save("interlude_gauntlet", cells[0])
    strip = Image.new("RGBA", (224, 40))
    for f, c in enumerate(cells):
        strip.alpha_composite(c, (56 * f, 0))
    return save("interlude_gauntlet_spark", strip)


# ------------------------------------------------------------------ contact sheet
def contact_sheet(path):
    """Review sheets. `path` gets the overview at 2x. A sibling `_zoom.png` gets the characters, the props and
    the reuse checks at 4x. Backdrops are shown on the ground the code puts under them."""

    def load(n):
        return Image.open(OUT / (n + ".png")).convert("RGBA")

    def cell(img, f, row):
        return img.crop((144 * f, 144 * row, 144 * f + 144, 144 * row + 144))

    ground = (10, 14, 26, 255)
    sheet = Image.new("RGBA", (1280, 2700), (24, 20, 36, 255))
    dr = ImageDraw.Draw(sheet)

    def on(img, bg=ground):
        t = Image.new("RGBA", img.size, bg)
        t.alpha_composite(img)
        return t

    def row_of(imgs, x, y, gap=6):
        for t in imgs:
            sheet.alpha_composite(t, (x, y))
            x += t.width + gap
        return x

    cart, hide, od = load("interlude_cart"), load("interlude_cart_hide"), load("interlude_odile")
    pat, wat = load("interlude_patrol"), load("interlude_watch")
    kael, varr = load("kael"), load("varric")
    y = 8
    dr.text((8, y), "cart rows 6, 4, 2, 0 | hide 6, 0 | Odile idle, crouch", fill=(210, 200, 220, 255))
    y += 12
    odile_row = [on(cell(cart, 2, r_)) for r_ in (6, 4, 2, 0)] + [on(cell(hide, 0, r_)) for r_ in (6, 0)] + [on(cell(od, 0, r_)) for r_ in (0, 1)]
    row_of(odile_row, 8, y)
    y += 150
    dr.text((8, y), "patrol walk, look, ask | watch front, back | Kael back + watch + glow | Varric graded | cone rows", fill=(210, 200, 220, 255))
    y += 12
    k_t = Image.new("RGBA", (144, 144), ground)
    k_t.alpha_composite(cell(wat, 2, 4), (-30, -6))
    k_t.alpha_composite(cell(wat, 5, 4), (30, -6))
    k_t.alpha_composite(cell(kael, 3, 4), (0, 8))
    light(k_t, 90, 54, 30, 24, "4bbaff", strength=0.5, steps=4)
    v_t = cell(varr, 0, 0).transpose(Image.FLIP_LEFT_RIGHT)
    vp = v_t.load()
    for yy in range(144):
        for xx in range(144):
            q = vp[xx, yy]
            if q[3]:
                vp[xx, yy] = tuple(int(c * 0.62) for c in q[:3]) + (q[3],)
    chars = [on(cell(pat, f, r_)) for f, r_ in ((0, 0), (3, 0), (2, 1), (2, 2))] + [on(cell(wat, 1, 1)), on(cell(wat, 2, 4)), k_t, on(v_t)]
    x = row_of(chars, 8, y)
    y += 150
    # the cone on its own at the right
    sheet.alpha_composite(on(load("interlude_cone"), ground), (8, y))
    # night houses
    x = 8 + 192 + 10
    x = row_of([on(load(n)) for n in ("interlude_night_cottage", "interlude_night_tavern", "interlude_night_bakehouse")], x, y)
    props = [load(n) for n in ("interlude_cloak", "interlude_shield", "interlude_gauntlet")]
    yy = y
    for t in props:
        b = on(t, (60, 56, 76, 255)).resize((t.width * 3, t.height * 3), Image.NEAREST)
        sheet.alpha_composite(b, (x, yy))
        yy += b.height + 6
    y += 390
    for n in ("interlude_kitchen", "interlude_street", "interlude_market", "interlude_river", "interlude_gate"):
        t = on(load(n))
        if t.width > 620:
            t = t.resize((t.width * 6 // 10, t.height * 6 // 10), Image.NEAREST)
        dr.text((8, y), n, fill=(210, 200, 220, 255))
        sheet.alpha_composite(t, (8, y + 12))
        y += t.height + 22
    sheet = sheet.crop((0, 0, 1280, y))
    sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(path)
    # zoom sheet: the faces and hands, 4x
    zoom = Image.new("RGBA", (144 * 4 * 2, 144 * 4 * 2), (24, 20, 36, 255))
    zs = [cell(cart, 2, 6).crop((20, 20, 144, 144)), cell(od, 0, 0).crop((30, 20, 114, 120)), cell(pat, 2, 1).crop((20, 14, 124, 124)), load("interlude_gauntlet_spark").crop((56 * 2, 0, 56 * 3, 40)).resize((56, 40))]
    xx = 6
    for t in zs:
        b = on(t, ground).resize((t.width * 4, t.height * 4), Image.NEAREST)
        zoom.alpha_composite(b, (xx, 6))
        xx += b.width + 10
    zoom = zoom.crop((0, 0, min(zoom.width, xx), 520))
    zoom.save(path.replace(".png", "_zoom.png"))


# --------------------------------------------------------------------- registry
MAKERS = {}


def register(fn, *names):
    for n in names:
        assert n in OWNED, n
        MAKERS[n] = fn


def register_all():
    register(make_night_houses, "interlude_night_cottage", "interlude_night_tavern", "interlude_night_bakehouse")
    register(make_odile_sheets, "interlude_cart", "interlude_cart_hide", "interlude_odile")
    register(make_patrol, "interlude_patrol")
    register(make_watch, "interlude_watch")
    register(make_cone, "interlude_cone")
    register(make_kitchen, "interlude_kitchen")
    register(make_street, "interlude_street")
    register(make_shadow, "interlude_shadow")
    register(make_market, "interlude_market")
    register(make_river, "interlude_river")
    register(make_gate, "interlude_gate")
    register(make_cloak, "interlude_cloak")
    register(make_shield, "interlude_shield")
    register(make_gauntlet, "interlude_gauntlet", "interlude_gauntlet_spark")


def run(only=None):
    done = set()
    for n in OWNED:
        fn = MAKERS.get(n)
        if fn is None or fn in done:
            continue
        if only and not (set(only) & {k for k, v in MAKERS.items() if v is fn}):
            continue
        fn()
        done.add(fn)


if __name__ == "__main__":
    only = None
    if "--only" in sys.argv:
        only = sys.argv[sys.argv.index("--only") + 1].split(",")
    OUT.mkdir(parents=True, exist_ok=True)
    register_all()
    run(only)
    if "--sheet" in sys.argv:
        contact_sheet(sys.argv[sys.argv.index("--sheet") + 1])
