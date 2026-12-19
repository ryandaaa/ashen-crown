"""Ironhold sprites for chapter 3. Contract: art/ironhold.md.

Run from the project root: python3 art/ironhold.py [--sheet preview.png]
Writes only the ironhold_*.png files, ilse*.png, lockkeeper.png, netter.png,
hookman.png, guard_sergeant.png and fx_*.png listed in art/ironhold.md.
It never touches another sprite. The seed is fixed, so the output is stable.
"""
import inspect
import sys
from math import atan2, cos, floor, pi, radians, sin, sqrt
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[0] / "public/art"
sys.path.insert(0, str(HERE))

# ------------------------------------------------------------------ palette
# Outline is the same cool plum-black family as the other maps.
K = "161427"
# Wet slate, dark to light. The lit faces use the top of the ramp.
S = "161427 242a3d 343f55 4a5b72 6a8096 93a9b8 c6d8dc".split()
# Shaded faces and the underside of things.
SH = "161427 1d2236 2a3449 36435a 44546b".split()
# Wet sand and mud: warmer than the slate so the causeway has a ground colour.
M = "2a2630 3b363c 524a4a 6d6159 8b7c70 aa9a89".split()
# Harbour water. Greyer and bluer than the Emberfall river and the woods sea.
W = "0e1c2c 14293d 1b3a50 255068 356c82 5a95a5 93c6c9 d4efec".split()
# Iron and rust.
I = "14131d 262531 3b3a47 56545f 7a7882 a3a1aa d0cfd4".split()
R = "3d1f22 5d2d28 8a4a2f b36a38 d99a52".split()
# Tarred and wet timber.
T = "1d1520 2e2028 44302f 5e4237 7c5a45 9a7656".split()
# Royal Guard colours, the same bronze and plum as the guard sprites.
BRZ = "503333 885341 c48049 f2bc68 fff1ab".split()
PLM = "301531 572158 853485 ba60ab".split()
# Lantern light and candle wax.
LAMP = "a65336 ff913b ffc46a ffe9a0 fff6d0".split()
WAX = "9c8f78 cbbd9c e8dcc0 fff3d6".split()
# Kael's cold lightning, as in the knock sheet.
ZAP = "2b3a63 2e8fc0 56d0f0 aaf4ff f4ffff".split()
# Hemp rope and net cord.
HEMP = "4a3b2c 7d6a4c b09c70 d8c898 f2e6b8".split()
# Slime and weed on the stones, dull olive so it is not the woods teal.
ALG = "1d2b2e 2d3a2a 44563a 5f7345 7e9358".split()

im = d = rnd = None
ASSETS = {}  # name -> (full image, preview image)
POINTS = {}  # name -> text lines printed for art/ironhold.md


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


def oval(c, x, y, a, b):
    d.ellipse((px(x - a), px(y - b), px(x + a), px(y + b)), "#" + c)


def box(c, x0, y0, x1, y1):
    d.rectangle((px(x0), px(y0), px(x1), px(y1)), "#" + c)


def put(x, y, c, a=255):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), rgb(c, a))


def H(*a):
    h = 2166136261
    for v in a:
        h ^= int(v) & 0xFFFFFFFF
        h = (h * 16777619) & 0xFFFFFFFF
        h ^= h >> 15
    return h


def hf(*a):
    return (H(*a) % 100003) / 100003


def vn(u, v, per, seed, cell=8):
    """Periodic value noise in 0..1. Repeats every `per` units, so tiles join."""
    n = max(1, per // cell)
    fu, fv = u / cell, v / cell
    iu, iv = floor(fu), floor(fv)
    tu, tv = fu - iu, fv - iv
    tu, tv = tu * tu * (3 - 2 * tu), tv * tv * (3 - 2 * tv)

    def g(a, b):
        return hf(a % n, b % n, seed)

    return (g(iu, iv) * (1 - tu) + g(iu + 1, iv) * tu) * (1 - tv) + (
        g(iu, iv + 1) * (1 - tu) + g(iu + 1, iv + 1) * tu
    ) * tv


class Face:
    """A wall plane. x runs along the wall (up-left for s=-1, up-right for s=1)."""

    def __init__(self, o, s):
        self.o, self.s = o, s

    def __call__(self, x, z):
        return self.o[0] + self.s * x, self.o[1] - 0.5 * x - z


def rect(f, x, z, w, h, c):
    """Fill a wall rectangle column by column so the 1:2 shear stays crisp."""
    for xi in range(px(x), px(x + w)):
        X = f.o[0] + xi if f.s > 0 else f.o[0] - xi - 1
        top = floor(f.o[1] - 0.5 * xi - z - h)
        bot = floor(f.o[1] - 0.5 * xi - z)
        if bot > top:
            d.line((X, top, X, bot - 1), "#" + c)


def wdot(f, x, z, c):
    X = f.o[0] + x if f.s > 0 else f.o[0] - x - 1
    d.point((X, floor(f.o[1] - 0.5 * x - z - 1)), "#" + c)


def blend(layer, c, alpha):
    global im, d
    top = Image.new("RGBA", im.size)
    td = ImageDraw.Draw(top)
    for pts in layer:
        td.polygon([(px(x), px(y)) for x, y in pts], (*bytes.fromhex(c), alpha))
    im = Image.alpha_composite(im, top)
    d = ImageDraw.Draw(im)


class Clip:
    """Draw into a scratch layer, then keep only the pixels inside a polygon."""

    def __init__(self, pts):
        self.pts = pts

    def __enter__(self):
        global im, d
        self.base = im
        im = Image.new("RGBA", im.size)
        d = ImageDraw.Draw(im)

    def __exit__(self, *a):
        global im, d
        mask = Image.new("L", im.size)
        ImageDraw.Draw(mask).polygon([(px(x), px(y)) for x, y in self.pts], 255)
        clipped = Image.new("RGBA", im.size)
        clipped.paste(im, mask=mask)
        im = Image.alpha_composite(self.base, clipped)
        d = ImageDraw.Draw(im)


def paste(img, x, y):
    global im, d
    im.alpha_composite(img, (x, y))
    d = ImageDraw.Draw(im)


OWNED = (
    "ironhold_causeway ironhold_buildings ironhold_tide ironhold_puddle ironhold_lock ironhold_tower "
    "ironhold_chain ironhold_crane ironhold_wall ironhold_platform ironhold_notice ironhold_boat ironhold_ship ilse "
    "ilse_portrait lockkeeper netter hookman guard_sergeant fx_net fx_drizzle fx_conduct"
).split()


def save(name, image=None, preview=None, write=True):
    image = image or im
    if write:
        assert name in OWNED, f"{name} is not one of this script's files"
        image.save(OUT / (name + ".png"))
    ASSETS[name] = (image, preview or image)
    print(name, image.size, "bbox", image.getbbox())
    return image


# ----------------------------------------------------------------- iso tiles
TW, TH = 64, 32


def diamond_pixels():
    for y in range(TH):
        for x in range(TW):
            if abs(x + 0.5 - 32) / 32 + abs(y + 0.5 - 16) / 16 < 1:
                X, Y2 = x + 0.5 - 32, 2 * (y + 0.5)
                yield x, y, (X + Y2) / 2, (Y2 - X) / 2


def uv_of(x, y):
    X, Y2 = x + 0.5 - 32, 2 * (y + 0.5)
    return (X + Y2) / 2, (Y2 - X) / 2


# ------------------------------------------------------------- ground tiles
def cobble(u, v, seed, wet=0.0, slab=False):
    """One cobble per 8x8 cell, kept inside its cell so neighbouring tiles join."""
    cs = 16 if slab else 8
    cu, cv = floor(u / cs), floor(v / cs)
    lu, lv = u - cu * cs, v - cv * cs
    hh = H(cu, cv, seed)
    a0, a1 = 0.7 + (hh & 3) * 0.2, cs - 0.7 - ((hh >> 2) & 3) * 0.2
    b0, b1 = 0.7 + ((hh >> 4) & 3) * 0.2, cs - 0.7 - ((hh >> 6) & 3) * 0.2
    inside = a0 <= lu <= a1 and b0 <= lv <= b1
    if inside and ((lu - a0) + (lv - b0) < 1.4 or (a1 - lu) + (b1 - lv) < 1.4 or (lu - a0) + (b1 - lv) < 1.4 or (a1 - lu) + (lv - b0) < 1.4):
        inside = False
    if not inside:
        g = hf(int(u), int(v), seed + 3)
        if g < 0.03 + wet * 0.05:
            return ALG[1] if g < 0.02 else ALG[2]
        return S[0] if g > 0.3 else S[1]
    tone = [S[2], S[3], S[3], S[4]][(hh >> 8) % 4]
    if lu - a0 < 1.0 or lv - b0 < 1.0:
        tone = S[5] if tone == S[4] else S[4]
    elif a1 - lu < 1.1 or b1 - lv < 1.1:
        tone = S[1] if tone == S[2] else S[2]
    elif hf(int(u * 2), int(v * 2), seed + 9) < 0.04:
        tone = S[2] if tone != S[2] else S[3]
    if wet and (hh >> 12) % 4 == 0 and tone in (S[3], S[4]):
        tone = S[2]
    return tone


def sand(u, v, seed, wet=1.0):
    n = vn(u, v, 32, seed, 8)
    m = vn(u, v, 32, seed + 1, 4)
    band = 0.5 + 0.5 * sin(2 * pi * (2 * v / 32 + n * 1.2))
    t = 0.45 * n + 0.35 * band + 0.2 * m
    if t < 0.30:
        c = M[1]
    elif t < 0.46:
        c = M[2]
    elif t < 0.62:
        c = M[3]
    elif t < 0.78:
        c = M[4]
    else:
        c = M[5]
    # a ripple crest: a lit pixel on the up-left side of each ridge
    if 0.5 + 0.5 * sin(2 * pi * (2 * v / 32 + n * 1.2)) > 0.93 and hf(int(u), int(v), seed + 5) > 0.25:
        c = M[5]
    # pebbles with a lit upper left pixel
    g = hf(int(u), int(v), seed + 11)
    if g > 0.985:
        c = S[4]
    elif g < 0.006:
        c = S[1]
    return c


def tile(name, rows):
    """Paint diamond tiles from functions f(u, v) -> hex|None."""
    sheet = Image.new("RGBA", (TW * len(rows[0]), TH * len(rows)))
    for ry, row in enumerate(rows):
        for rx, fn in enumerate(row):
            for x, y, u, v in diamond_pixels():
                c = fn(u, v)
                if c:
                    sheet.putpixel((rx * TW + x, ry * TH + y), rgb(c))
    return sheet


def edge_dist(u, v, side):
    """Distance in units from a tile edge. side: ne (v=0), se (u=32), sw (v=32), nw (u=0)."""
    return {"ne": v, "se": 32 - u, "sw": 32 - v, "nw": u}[side]


def plank(u, v, seed):
    """Timber deck, planks 4 units wide running along u, joints every 16 units, staggered."""
    pv = floor(v / 4)
    lv = v - 4 * pv
    off = H(pv, seed) % 16
    seg = floor((u + off) / 16)
    if lv < 1:
        return T[0]
    if (u + off) % 16 < 1:
        return T[0]
    tone = [T[2], T[3], T[3], T[4]][H(pv, seg, seed) % 4]
    if lv < 2:
        tone = T[5] if tone != T[2] else T[4]
    elif lv >= 3:
        tone = T[1] if tone == T[2] else T[2]
    if (u + off) % 16 in (2, 13) and 1 < lv < 3:
        return T[0]
    if hf(int(u), int(v), seed + 7) < 0.05:
        return T[1]
    return tone


def make_causeway():
    rows = []
    # row 0, wet cobbles and slabs
    rows.append(
        [
            lambda u, v, s=s: cobble(u, v, s, wet=0.3)
            for s in (11, 12, 13, 14)
        ]
        + [lambda u, v, s=s: cobble(u, v, s, slab=True) for s in (21, 22)]
        + [lambda u, v: cobble(u, v, 31, wet=1.0), lambda u, v: crack(u, v, 32)]
    )
    # row 1, wet sand and mud
    rows.append(
        [lambda u, v, s=s: sand(u, v, s) for s in (41, 42, 43, 44)]
        + [lambda u, v: weed(u, v, 51), lambda u, v: shells(u, v, 52), lambda u, v: mud(u, v, 53), lambda u, v: mud(u, v, 54)]
    )

    def edge(side, seed):
        def fn(u, v):
            dd = edge_dist(u, v, side)
            along = v if side in ("nw", "se") else u
            cut = 5.5 + 5 * vn(along, 0, 32, seed, 8) + 2 * vn(along, 5, 32, seed + 2, 4)
            if dd < cut - 2.2:
                return sand(u, v, 41)
            if dd < cut - 0.8:
                return S[1] if hf(int(u), int(v), seed) > 0.3 else M[1]
            if dd < cut + 1.0:
                return S[5] if dd < cut else S[4]
            return cobble(u, v, 11, wet=0.3)

        return fn

    def corner(cu, cv, seed):
        def fn(u, v):
            dd = sqrt((u - cu) ** 2 + (v - cv) ** 2)
            ang = atan2(v - cv, u - cu)
            cut = 11 + 4 * vn(ang * 8 + 32, 0, 32, seed, 8)
            if dd < cut - 2.2:
                return sand(u, v, 42)
            if dd < cut - 0.8:
                return S[1] if hf(int(u), int(v), seed) > 0.3 else M[1]
            if dd < cut + 1.0:
                return S[5] if dd < cut else S[4]
            return cobble(u, v, 12, wet=0.3)

        return fn

    SIDES = ("ne", "se", "sw", "nw")
    rows.append(
        [edge(s, 61 + i) for i, s in enumerate(SIDES)]
        + [corner(0, 0, 71), corner(32, 0, 72), corner(32, 32, 73), corner(0, 32, 74)]
    )

    # row 3, timber deck and dark wet slabs (ferry terrace, harbour yard)
    rows.append(
        [lambda u, v, s=s: plank(u, v, s) for s in (61, 62, 63, 64)]
        + [lambda u, v, s=s: cobble(u, v, s, wet=1.0, slab=True) for s in (71, 72, 73, 74)]
    )

    # rows 4 and 5, the cobble-to-sand edge for any set of sides. Cell index mask - 1 where
    # mask = ne 1 + se 2 + sw 4 + nw 8, so a cell that borders sand on several sides is one tile.
    def multi_edge(mask):
        fns = [edge(SIDES[i], 61 + i) for i in range(4) if mask & (1 << i)]

        def fn(u, v):
            base = cobble(u, v, 11, wet=0.3)
            best, rank = base, 9
            for f in fns:
                c = f(u, v)
                if c == base:
                    continue
                k = 0 if c == sand(u, v, 41) else (1 if c in (S[1], M[1]) else 2)
                if k < rank:
                    best, rank = c, k
            return best

        return fn

    masks = [multi_edge(m) for m in range(1, 16)] + [lambda u, v: cobble(u, v, 11, wet=0.3)]
    rows.append(masks[:8])
    rows.append(masks[8:])
    sheet = tile("causeway", rows)
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_causeway", sheet)


def crack(u, v, seed):
    c = cobble(u, v, seed, wet=0.6)
    # a hairline crack running across the tile along the u axis
    cv_ = 17 + 3 * sin(u / 5.0)
    if abs(v - cv_) < 0.6 and 4 < u < 28 and hf(int(u), seed) > 0.12:
        return S[0]
    return c


def weed(u, v, seed):
    c = sand(u, v, 41)
    for k in range(5):
        cx, cy = 5 + hf(k, seed) * 22, 5 + hf(k, seed + 1) * 22
        for j in range(5):
            if abs(u - (cx + j * 0.9)) < 0.9 and abs(v - (cy + (j % 2) * 1.2 - j * 0.5)) < 0.9:
                return ALG[2] if j < 3 else ALG[3]
        if abs(u - cx) < 1.6 and abs(v - cy) < 1.6:
            return ALG[1]
    return c


def shells(u, v, seed):
    c = sand(u, v, 42)
    for k in range(6):
        cx, cy = 3 + hf(k, seed) * 26, 3 + hf(k, seed + 1) * 26
        if abs(u - cx) < 1.0 and abs(v - cy) < 1.0:
            return "d8cfc0" if u - cx < 0 else "9c8f86"
    return c


def mud(u, v, seed):
    n = vn(u, v, 32, seed, 8)
    c = M[0] if n < 0.45 else M[1] if n < 0.62 else M[2]
    g = hf(int(u), int(v), seed + 7)
    if g > 0.975:
        c = M[4]
    # a wet sheen on the ridges
    if 0.54 < n < 0.56:
        c = W[3]
    return c


# --------------------------------------------------------------------- tide
def make_tide():
    """3 levels x 4 frames of water tiles. Alpha rises with depth. Each frame
    scrolls the ripple field by a quarter period so the loop is seamless."""
    out = Image.new("RGBA", (TW * 4, TH * 3))
    levels = [
        # ankle: cobbles show through, foam flecks, light ripples
        dict(base=W[4], alpha=118, dark=W[3], light=W[6], foam=0.012, depth=0.0),
        # knee: clear colour change, longer swells
        dict(base=W[3], alpha=168, dark=W[2], light=W[5], foam=0.006, depth=0.5),
        # waist: murky, nearly opaque, lights only at the crests
        dict(base=W[2], alpha=214, dark=W[1], light=W[4], foam=0.002, depth=1.0),
    ]
    for lv, L in enumerate(levels):
        for f in range(4):
            sh = f * 8
            for x, y, u, v in diamond_pixels():
                uu = (u + sh) % 32
                n = vn(uu, v, 32, 90 + lv, 8)
                m = vn((u - sh * 0.5) % 32, v, 32, 95 + lv, 4)
                band = sin(2 * pi * ((uu / 32) * 2 + n * 0.7)) * 0.5 + 0.5
                t = 0.5 * n + 0.3 * band + 0.2 * m
                col, a = L["base"], L["alpha"]
                if t < 0.36:
                    col, a = L["dark"], min(255, L["alpha"] + 22)
                elif t > 0.74:
                    col, a = L["light"], min(255, L["alpha"] + 40)
                # a lit crest pixel on the up-left side of each ripple
                if band > 0.975 and hf(int(uu), int(v), 7 + lv) > 0.55:
                    col, a = W[6] if lv < 2 else W[5], 200
                if hf(int(uu), int(v), 31 + lv + f) < L["foam"]:
                    col, a = W[6], 220
                out.putpixel((f * TW + x, lv * TH + y), rgb(col, a))
    global im, d
    im = out
    d = ImageDraw.Draw(im)
    return save("ironhold_tide", out)


# ------------------------------------------------------------------ puddles
PW, PH = 112, 56


def blob(cx, cy, rx, ry, seed, rough=0.16):
    """Irregular iso ellipse, 2:1, as a function of the pixel."""
    ph = [hf(k, seed) * 6.283 for k in range(4)]

    def inside(x, y):
        dx, dy = (x - cx) / rx, (y - cy) / ry
        ang = atan2(dy, dx)
        rr = 1 + rough * (sin(2 * ang + ph[0]) * 0.6 + sin(3 * ang + ph[1]) * 0.4 + 0.3 * sin(5 * ang + ph[2]))
        return sqrt(dx * dx + dy * dy) / rr

    return inside


def make_puddle():
    """6 puddles x 2 frames, translucent so the ground texture shows through.
    Row 0 is still water, row 1 has a rain ring. Puddle 2 holds a lamp reflection."""
    specs = [(8, 4), (6, 3), (12, 6), (17, 8), (23, 11), (11, 5)]
    sheet = Image.new("RGBA", (PW * 6, PH * 2))
    for fr in range(2):
        for k, (rx, ry) in enumerate(specs):
            cx, cy = PW // 2, PH // 2 + 2
            inside = blob(cx, cy, rx, ry, 100 + k)
            for y in range(PH):
                for x in range(PW):
                    q = inside(x + 0.5, y + 0.5)
                    px_ = (k * PW + x, fr * PH + y)
                    if q > 1.0:
                        if q < 1.14 and (x + y) % 2 == 0 and y > cy - ry * 0.2:
                            sheet.putpixel(px_, rgb(S[0], 150))  # damp edge, lower right only
                        continue
                    below = (x - cx) / rx * 0.35 + (y - cy) / ry * 0.65
                    if q > 0.84 and below < -0.1:
                        col, a = W[5], 215  # rim catches the light on the upper left
                    elif q > 0.84:
                        col, a = W[0], 200  # shaded lip on the lower right
                    elif below < -0.25:
                        col, a = W[3], 150
                    elif below < 0.25:
                        col, a = W[2], 160
                    else:
                        col, a = W[1], 175
                    # a dithered streak of overcast sky
                    if q < 0.7 and below < 0.0 and hf(x, y, 40 + k) > 0.93:
                        col, a = W[6], 190
                    sheet.putpixel(px_, rgb(col, a))
            if k == 2:  # a lamp across the street, reflected as a broken vertical stack
                for j in range(-2, 5):
                    xx, yy = cx - 3 + (1 if j % 2 else 0), cy + j
                    if inside(xx, yy) < 0.75 and (j % 3 != 1):
                        sheet.putpixel((k * PW + xx, fr * PH + yy), rgb(LAMP[1] if j < 2 else LAMP[0], 220))
                        sheet.putpixel((k * PW + xx + 1, fr * PH + yy), rgb(LAMP[2] if j < 1 else LAMP[1], 150))
            if fr == 1:  # rain ring and the splash dot
                rr = 3 + (k % 3)
                ox, oy = (k % 3 - 1) * 3, 0
                for a in range(0, 360, 5):
                    x = cx + ox + rr * cos(radians(a))
                    y = cy + oy + rr * 0.5 * sin(radians(a))
                    if inside(x, y) < 0.78:
                        sheet.putpixel((k * PW + px(x), PH + px(y)), rgb(W[6], 230))
                if inside(cx + ox, cy) < 0.7:
                    sheet.putpixel((k * PW + cx + ox, PH + cy - 3), rgb(W[7]))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_puddle", sheet)


# ================================================================ structures
def masonry(f, w, h, lit, seed, z0=0, course=(9, 13), damp=14, weep=True):
    """Ashlar courses on a wall plane. Damp darkens the base, weeping streaks run
    down from random blocks, and a few blocks carry slime near the ground."""
    rr = Random(seed)
    mortar = S[1] if lit else SH[0]
    tones = [S[3], S[3], S[4], S[2], S[3]] if lit else [SH[2], SH[3], SH[2], SH[1], SH[2]]
    hi = S[5] if lit else SH[4]
    lo = S[2] if lit else SH[1]
    rect(f, 0, z0, w, h - z0, mortar)
    z = z0
    while z < h:
        ch = min(rr.randint(*course), h - z)
        x = -rr.randint(0, 16)
        while x < w:
            bw = rr.randint(14, 30)
            x0, x1 = max(x, 0), min(x + bw, w)
            if x1 - x0 > 2:
                t = rr.choice(tones)
                rect(f, x0, z + 1, x1 - x0 - 1, ch - 1, t)
                if ch > 3:
                    rect(f, x0, z + ch - 1, x1 - x0 - 1, 1, hi if rr.random() < 0.8 else t)
                    rect(f, x0, z + 1, x1 - x0 - 1, 1, lo)
                if lit and x >= 0 and ch > 4:
                    rect(f, x0, z + 2, 1, ch - 3, hi if t != S[2] else S[4])
                for _ in range(max(1, (x1 - x0) * ch // 70)):
                    wdot(f, rr.randint(x0, max(x0, x1 - 2)), rr.randint(z + 2, max(z + 2, z + ch - 2)), pick_c(rr, [lo, hi, t]))
            x += bw
        z += ch
    # damp band: a dither of the darker tone that thins out with height
    for xx in range(0, w):
        for zz in range(z0, min(h, z0 + damp)):
            if hf(xx, zz, seed) > (zz - z0) / damp * 1.3 + 0.1 and (xx + zz) % 2 == 0:
                wdot(f, xx, zz, mortar if hf(xx, zz, seed + 1) > 0.4 else lo)
    for _ in range(max(2, w // 24)):  # slime at the foot
        x = rr.randint(0, w - 3)
        for k in range(rr.randint(2, 5)):
            wdot(f, x + k % 3, z0 + rr.randint(0, 4), pick_c(rr, ALG[1:4]))
    if weep:
        for _ in range(max(2, w // 14)):  # weeping streaks of rain
            x = rr.randint(2, w - 2)
            z1 = rr.randint(z0 + 12, max(z0 + 12, h - 2))
            for k in range(rr.randint(5, 14)):
                if z1 - k > z0:
                    wdot(f, x, z1 - k, S[1] if lit else SH[0])
            if lit and rr.random() < 0.5:
                wdot(f, x - 1, z1 - 3, S[5])


def pick_c(rr, seq):
    return seq[rr.randint(0, len(seq) - 1)]


def quoins(f, h, lit, seed, width=9):
    rr = Random(seed)
    z, k = 0, 0
    while z < h - 2:
        ch = rr.randint(11, 15)
        ch = min(ch, h - z)
        wq = width + (4 if k % 2 else 0)
        c = S[4] if lit else SH[3]
        rect(f, 0, z, wq, ch, S[1] if lit else SH[0])
        rect(f, 0, z + 1, wq - 1, ch - 1, c)
        rect(f, 0, z + ch - 1, wq - 1, 1, S[5] if lit else SH[4])
        if lit:
            rect(f, 0, z + 2, 1, ch - 3, S[6])
        z += ch
        k += 1


def window(f, xc, hw, z, h, lit_wall, glow=True, bars=True, arch=False):
    """Stone surround, dark glass with a lamp inside, iron bars, wet sill."""
    for i, c in [(3, S[1] if lit_wall else SH[0]), (2, S[4] if lit_wall else SH[3]), (1, K)]:
        rect(f, xc - hw - i, z - i, 2 * hw + 2 * i, h + 2 * i, c)
    rect(f, xc - hw, z, 2 * hw, h, "0f1220")
    if glow:
        for k in range(h):
            c = LAMP[1] if k < h * 0.35 else LAMP[2] if k < h * 0.7 else LAMP[3]
            rect(f, xc - hw + 1, z + k, 2 * hw - 2, 1, c)
        rect(f, xc - hw + 1, z + h - 2, 2 * hw - 2, 2, LAMP[0])
    else:
        for k in range(h):
            rect(f, xc - hw, z + k, 2 * hw, 1, "1a2236" if k > h // 2 else "131a2c")
        rect(f, xc - hw + 1, z + h - 3, 2, 2, S[3])  # a sky glint
    if bars:
        for x in range(xc - hw + 2, xc + hw - 1, 4):
            rect(f, x, z, 1, h, I[1])
        rect(f, xc - hw, z + h // 2, 2 * hw, 1, I[1])
    rect(f, xc - hw - 4, z - 5, 2 * hw + 8, 3, S[4] if lit_wall else SH[3])
    rect(f, xc - hw - 4, z - 6, 2 * hw + 8, 1, K)
    rect(f, xc - hw - 4, z - 3, 2 * hw + 8, 1, S[6] if lit_wall else SH[4])


def door(f, xc, hw, h, seed, arch=True, ajar=False, lit_wall=True):
    """Plank door in a stone arch. Tarred timber, iron straps, a ring."""
    rr = Random(seed)

    def top(i, e=0):
        return h + int(sqrt(max(0, (hw + e) ** 2 - (i + 0.5) ** 2))) * (1 if arch else 0)

    for i in range(-hw - 4, hw + 4):
        rect(f, xc + i, 0, 1, top(i, 4), K)
    for i in range(-hw - 3, hw + 3):
        rect(f, xc + i, 0, 1, top(i, 3), S[4] if lit_wall else SH[3])
    for i in range(-hw - 1, hw + 1):
        rect(f, xc + i, 0, 1, top(i, 1), K)
    for i in range(-hw, hw):
        t = top(i)
        rect(f, xc + i, 0, 1, t, [T[2], T[3], T[2], T[1]][(i + hw) // 4 % 4] if (i + hw) % 4 else T[0])
    for i in range(-hw - 3, hw + 3, 5):  # voussoirs
        t = top(i, 3)
        rect(f, xc + i, t - 3, 1, 3, S[1] if lit_wall else SH[0])
    for z in (h // 4, h * 2 // 3):
        rect(f, xc - hw, z, 2 * hw, 3, I[1])
        rect(f, xc - hw, z + 2, 2 * hw, 1, I[4])
        for x in range(xc - hw + 2, xc + hw - 1, 7):
            wdot(f, x, z + 1, I[6])
    ox, oy = f(xc + hw - 6, h // 2)
    oval(K, ox, oy, 3, 3)
    oval(I[4], ox, oy, 2, 2)
    oval(T[0], ox, oy, 1, 1)
    step = (xc - hw - 3, xc + hw + 3)
    rect(f, step[0], -4, step[1] - step[0], 5, S[3] if lit_wall else SH[2])
    rect(f, step[0], 0, step[1] - step[0], 1, S[5] if lit_wall else SH[3])
    rect(f, step[0], -4, step[1] - step[0], 1, S[1])


def lantern_arm(f, x, z, flame=True):
    """Iron bracket with a hanging lantern. The only warm thing on the wall."""
    ax, ay = f(x, z)
    line(I[1], 2, (ax, ay), (ax - 9, ay), (ax - 9, ay + 3))
    line(I[4], 1, (ax, ay - 1), (ax - 9, ay - 1))
    lx, ly = ax - 9, ay + 3
    box(I[0], lx - 3, ly, lx + 3, ly + 10)
    box(LAMP[1], lx - 2, ly + 2, lx + 2, ly + 8)
    box(LAMP[3], lx - 1, ly + 3, lx + 1, ly + 7)
    dot(LAMP[4], lx, ly + 5)
    poly(I[0], (lx - 4, ly), (lx, ly - 3), (lx + 4, ly))
    box(I[0], lx - 3, ly + 10, lx + 3, ly + 11)
    return lx, ly + 5


# ----------------------------------------------------------- gabled buildings
class Bld:
    def __init__(self, o, a, b, h, rise, oh=7, ove=6):
        self.o, self.A, self.B, self.H, self.rise, self.oh, self.ove = o, a, b, h, rise, oh, ove
        self.M = a // 2
        self.L, self.R = Face(o, -1), Face(o, 1)

    def RP(self, x, w):
        """Point on the visible roof plane. x runs up-left, w runs up-right."""
        z = self.H + self.rise / self.M * x
        return self.o[0] - x + w, self.o[1] - 0.5 * x - 0.5 * w - z


def slate_roof(b, seed, pal=None, rows_moss=0.05, tile_w=12):
    rr = Random(seed)
    pal = pal or [SH[2], SH[3], "3a4560", "3e4a66", SH[2], "303a56"]
    moss = ALG[1:4]
    row, x = 0, b.M
    while x > -b.oh:
        x0 = max(x - 5, -b.oh)
        w = -b.ove - (row % 2) * (tile_w // 2)
        while w < b.B + b.ove:
            w1 = min(w + tile_w, b.B + b.ove)
            wa = max(w, -b.ove)
            col = pick_c(rr, pal)
            if rr.random() < rows_moss:
                col = pick_c(rr, moss)
            poly(K, b.RP(x0, wa), b.RP(x0, w1), b.RP(x + 2, w1), b.RP(x + 2, wa))
            poly(col, b.RP(x0 + 1, wa + 1), b.RP(x0 + 1, w1 - 1), b.RP(x + 2, w1 - 1), b.RP(x + 2, wa + 1))
            line("62708c", 1, b.RP(x0 + 0.5, wa + 1), b.RP(x0 + 0.5, w1 - 1))  # wet lip catches the sky
            if rr.random() < 0.05:
                poly(K, b.RP(x0 + 1, wa + 2), b.RP(x0 + 1, w1 - 2), b.RP(x + 1, w1 - 2), b.RP(x + 1, wa + 2))
            w = w1
        x = x0
        row += 1
    # eave board, gable board and ridge cap in iron
    line(K, 4, b.RP(-b.oh, -b.ove), b.RP(-b.oh, b.B + b.ove))
    line(SH[2], 2, b.RP(-b.oh + 0.5, -b.ove), b.RP(-b.oh + 0.5, b.B + b.ove))
    for c, n in [(K, 6), (I[2], 4), (I[4], 1)]:
        line(c, n, b.RP(b.M, -b.ove - 2), b.RP(b.M, b.B + b.ove + 2))
    a, c2 = b.RP(-b.oh, -b.ove), b.RP(b.M, -b.ove)
    line(K, 5, a, c2)
    line(S[3], 3, a, c2)
    line(S[5], 1, (a[0], a[1] - 1), (c2[0], c2[1] - 1))
    far = lambda x: (b.o[0] - x - b.ove, b.o[1] - 0.5 * x + 0.5 * b.ove - (b.H + b.rise / b.M * (b.A - x)))
    line(K, 4, far(b.M), far(b.A + b.oh))
    line(SH[3], 2, far(b.M), far(b.A + b.oh))


def gabled(b, seed, doorx, doorh=40, doorw=15, windows=(), dwindows=(), vent=True):
    """Stone box with a gable on the left face and a shaded right face."""
    L, R = b.L, b.R
    masonry(R, b.B, b.H, False, seed + 1)
    masonry(L, b.A, b.H, True, seed)
    quoins(L, b.H, True, seed + 2)
    quoins(R, b.H, False, seed + 3, 8)
    # gable infill, clipped to the triangle so the courses carry on
    with Clip([L(0, b.H - 1), L(b.M, b.H + b.rise), L(b.A, b.H - 1)]):
        masonry(L, b.A, b.H + b.rise, True, seed + 4, z0=b.H - 6, weep=False)
    line(S[4], 1, L(0, b.H), L(b.M, b.H + b.rise))
    line(K, 1, L(b.M, b.H + b.rise), L(b.A, b.H))
    if vent:
        window(L, b.M, 5, b.H + 8, 14, True, glow=False, bars=True)
    for (x, z, hw, h, g) in windows:
        window(L, x, hw, z, h, True, glow=g)
    for (x, z, hw, h, g) in dwindows:
        window(R, x, hw, z, h, False, glow=g)
    door(L, doorx, doorw, doorh, seed + 9)
    # string course between the storeys, a wet lip of lighter stone
    if b.H > 60:
        rect(L, 0, b.H // 2 + 14, b.A, 2, S[5])
        rect(L, 0, b.H // 2 + 13, b.A, 1, S[1])
        rect(R, 0, b.H // 2 + 14, b.B, 2, SH[3])
        rect(R, 0, b.H // 2 + 13, b.B, 1, SH[0])


def guard_banner(f, x, z, hgt=34):
    """A Royal Guard banner on a pole: plum field, bronze diamond, swallow tail."""
    ax, ay = f(x, z)
    line(I[1], 2, (ax, ay), (ax + 13, ay - 4))
    line(K, 1, (ax, ay + 1), (ax + 13, ay - 3))
    for k in range(hgt):
        yy = ay + k
        sx = 13 + 0
        t = k / hgt
        c = PLM[1] if t < 0.1 else PLM[2] if (k % 9 < 5) else PLM[1]
        box(c, ax + 7, yy - 4, ax + 18, yy - 4)
    cx, cy = ax + 12, ay + hgt // 2 - 4
    poly(BRZ[3], (cx, cy - 6), (cx + 5, cy), (cx, cy + 6), (cx - 5, cy))
    poly(BRZ[1], (cx, cy - 3), (cx + 2, cy), (cx, cy + 3), (cx - 2, cy))
    dot(BRZ[4], cx - 1, cy - 3)
    poly(PLM[0], (ax + 7, ay + hgt - 4), (ax + 18, ay + hgt - 4), (ax + 12, ay + hgt - 9))
    line(K, 1, (ax + 6, ay - 4), (ax + 6, ay + hgt - 4))
    line(K, 1, (ax + 19, ay - 4), (ax + 19, ay + hgt - 4))


BW_, BH_, BO = 256, 240, (142, 238)


def building(i):
    """Cell i of ironhold_buildings."""
    seed = 200 + i * 17
    begin(BW_, BH_, seed)
    if i == 0:  # harbour office, two storeys, banner, lit windows
        b = Bld(BO, 104, 76, 86, 46)
        gabled(
            b, seed, doorx=52, doorh=38, doorw=15,
            windows=[(14, 52, 6, 20, True), (92, 52, 6, 20, False), (28, 14 + 46, 0, 0, False)][:2]
            + [(34, 56 + 0, 5, 18, True)] * 0,
            dwindows=[(24, 36, 6, 20, False), (56, 36, 6, 20, True)],
        )
        window(b.L, 14, 7, 18, 22, True, glow=True)
        window(b.L, 90, 7, 18, 22, True, glow=False)
        lantern_arm(b.L, 78, 44)
        guard_banner(b.R, 6, 78)
        slate_roof(b, seed + 5)
    elif i == 1:  # warehouse: wide, low, hoist beam, doors with iron straps
        b = Bld(BO, 124, 62, 66, 34)
        L, R = b.L, b.R
        masonry(R, b.B, b.H, False, seed + 1)
        masonry(L, b.A, b.H, True, seed)
        quoins(L, b.H, True, seed + 2)
        quoins(R, b.H, False, seed + 3, 8)
        with Clip([L(0, b.H - 1), L(b.M, b.H + b.rise), L(b.A, b.H - 1)]):
            masonry(L, b.A, b.H + b.rise, True, seed + 4, z0=b.H - 6, weep=False)
        line(S[4], 1, L(0, b.H), L(b.M, b.H + b.rise))
        # two big double doors, one standing a hand open on its dark gap
        for cx, openg in [(36, 0), (86, 5)]:
            hw, h = 17, 44
            rect(L, cx - hw - 3, 0, 2 * hw + 6, h + 5, K)
            rect(L, cx - hw - 2, 0, 2 * hw + 4, h + 4, S[4])
            rect(L, cx - hw, 0, 2 * hw, h + 2, K)
            for k in range(2 * hw - openg):
                rect(L, cx - hw + k, 1, 1, h, T[3] if k % 5 else T[0])
                if k % 5 == 2:
                    rect(L, cx - hw + k, 1, 1, h, T[2])
            if openg:
                rect(L, cx + hw - openg, 1, openg, h, "0b0a12")
                rect(L, cx + hw - openg, 1, 1, h, LAMP[0])
            for z in (10, h - 10):
                rect(L, cx - hw, z, 2 * hw - openg, 3, I[1])
                rect(L, cx - hw, z + 2, 2 * hw - openg, 1, I[4])
            rect(L, cx - 1, 1, 1, h, K)
            rect(L, cx - hw - 4, -3, 2 * hw + 8, 4, S[3])
            rect(L, cx - hw - 4, 0, 2 * hw + 8, 1, S[5])
        # hoist beam through a small gable door, with a pulley and a hanging hook
        rect(L, 56, b.H + 4, 14, 14, K)
        rect(L, 57, b.H + 5, 12, 12, "0b0a12")
        ax, ay = L(63, b.H + 10)
        line(K, 5, (ax, ay), (ax - 26, ay + 13))
        line(T[4], 3, (ax, ay), (ax - 26, ay + 13))
        line(T[5], 1, (ax, ay - 1), (ax - 26, ay + 12))
        oval(I[1], ax - 24, ay + 14, 3, 3)
        oval(I[4], ax - 24, ay + 13, 2, 2)
        line(I[2], 1, (ax - 24, ay + 17), (ax - 24, ay + 33))
        d.arc((px(ax - 28), px(ay + 31), px(ax - 21), px(ay + 40)), 0, 200, "#" + I[5], 2)
        # slit windows high up on the shaded face, a drain, a blocked-up arch
        for x in (10, 34, 48):
            rect(R, x, 36, 3, 14, K)
            rect(R, x + 1, 38, 1, 10, "0f1220")
        slate_roof(b, seed + 5)
    elif i == 2:  # ferry house: stone footing, tarred clapboard, shingle roof, lit window
        b = Bld(BO, 80, 66, 54, 34, 6, 6)
        L, R = b.L, b.R
        for f, w, lit, sd in ((R, b.B, False, 1), (L, b.A, True, 0)):
            masonry(f, w, 17, lit, seed + sd, damp=12)
            tones = [T[1], T[2], T[3], T[2]] if not lit else [T[3], T[4], T[3], T[4]]
            rect(f, 0, 17, w, b.H - 17, T[0])
            z = 17
            while z < b.H:
                ch = 6
                rect(f, 0, z + 1, w, ch - 1, pick_c(rnd, tones))
                rect(f, 0, z + ch - 1, w, 1, T[5] if lit else T[3])
                for _ in range(w // 18):
                    x = r(0, w - 4)
                    rect(f, x, z + 2, r(3, 8), 1, T[0])
                z += ch
            quoins(f, b.H, lit, seed + 3 + sd, 6)
        with Clip([L(0, b.H - 1), L(b.M, b.H + b.rise), L(b.A, b.H - 1)]):
            rect(L, 0, b.H - 1, b.A, b.rise + 2, T[3])
            for z in range(b.H - 1, b.H + b.rise, 5):
                rect(L, 0, z, b.A, 4, pick_c(rnd, [T[3], T[4], T[3]]))
                rect(L, 0, z + 4, b.A, 1, T[1])
        door(L, 22, 11, 30, seed + 9, arch=False)
        window(L, 55, 8, 26, 16, True, glow=True, bars=False)
        window(R, 20, 6, 24, 14, False, glow=False, bars=False)
        lantern_arm(L, 38, 36)
        # two oars leaning on the left face between the window and the far corner
        for k, bx in enumerate((71, 76)):
            base, tip = L(bx, 0), L(bx + 4, 62)
            line(K, 3, base, tip)
            line(T[5] if k else T[4], 1, (base[0] - 1, base[1]), (tip[0] - 1, tip[1]))
            a0, a1 = L(bx + 3, 46), L(bx + 4, 64)
            poly(K, (a0[0] - 4, a0[1]), (a0[0] + 3, a0[1]), (a1[0] + 3, a1[1] - 2), (a1[0] - 4, a1[1] - 2))
            poly(T[3], (a0[0] - 3, a0[1] - 1), (a0[0] + 2, a0[1] - 1), (a1[0] + 2, a1[1] - 3), (a1[0] - 3, a1[1] - 3))
            line(T[5], 1, (a0[0] - 3, a0[1] - 1), (a1[0] - 3, a1[1] - 3))
        nx, ny = b.R(24, 40)
        for k in range(5):
            line(HEMP[2] if k % 2 else HEMP[1], 1, (nx - 6 + k * 3, ny), (nx - 7 + k * 3, ny + 12 + k % 2 * 3))
        for k in range(3):
            line(HEMP[1], 1, (nx - 8, ny + 3 + k * 4), (nx + 8, ny + 4 + k * 4))
        dot(I[5], nx, ny - 1)
        # a stub chimney, no smoke
        ch = b.RP(18, 46)
        for s in (-1, 1):
            f = Face(ch, s)
            masonry(f, 14, 30, s < 0, seed + 30 + s, z0=-8, weep=False)
        poly(S[4], (ch[0] - 14, ch[1] - 30 - 7), (ch[0], ch[1] - 30 - 14), (ch[0] + 14, ch[1] - 30 - 7), (ch[0], ch[1] - 30))
        poly("0b0a12", (ch[0] - 9, ch[1] - 37 - 1), (ch[0], ch[1] - 42), (ch[0] + 9, ch[1] - 37 - 1), (ch[0], ch[1] - 33))
        slate_roof(b, seed + 5, pal=[T[2], T[3], T[1], T[3], "3a2a2c"], rows_moss=0.09, tile_w=7)
    else:  # narrow three-storey house: a plain door, shuttered windows, a downpipe
        b = Bld(BO, 66, 58, 100, 40, 6, 6)
        gabled(
            b, seed, doorx=33, doorh=34, doorw=12,
            windows=[(14, 56, 5, 16, False), (50, 56, 5, 16, True), (33, 82, 5, 14, False)],
            dwindows=[(18, 40, 5, 16, False), (40, 72, 5, 14, False)],
            vent=False,
        )
        # shutters folded back on the upper windows
        for x in (14, 50):
            for dx in (-12, 7):
                rect(b.L, x + dx, 56, 5, 16, T[2])
                rect(b.L, x + dx, 56, 1, 16, T[4])
                rect(b.L, x + dx, 56, 5, 1, K)
                rect(b.L, x + dx, 71, 5, 1, K)
        # iron downpipe with straps down the corner of the shaded face
        pipe = Face(b.o, 1)
        rect(pipe, 3, 0, 4, b.H, K)
        rect(pipe, 4, 0, 2, b.H, I[2])
        rect(pipe, 4, 0, 1, b.H, I[4])
        for z in range(10, b.H, 24):
            rect(pipe, 2, z, 6, 3, I[1])
        slate_roof(b, seed + 5)
    return im


def make_buildings():
    sheet = Image.new("RGBA", (BW_ * 4, BH_))
    for i in range(4):
        sheet.alpha_composite(building(i), (i * BW_, 0))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_buildings", sheet)


# -------------------------------------------------------------------- helpers
def wheel(f, cx, cz, rad, spokes=6, rim=2, c1=I[1], c2=I[4], ang0=0.0, hub=True):
    """A wheel standing on a wall plane, so it draws as the right ellipse."""
    pts = [f(cx + rad * cos(radians(a)), cz + rad * sin(radians(a))) for a in range(0, 361, 6)]
    line(K, rim + 2, *pts)
    line(c1, rim, *pts)
    up = [p for p, a in zip(pts, range(0, 361, 6)) if 100 < a < 250]
    if len(up) > 1:
        line(c2, 1, *up)
    for k in range(spokes):
        a = ang0 + k * 360 / spokes
        e = f(cx + (rad - 1) * cos(radians(a)), cz + (rad - 1) * sin(radians(a)))
        line(K, 3, f(cx, cz), e)
        line(c1, 1, f(cx, cz), e)
    if hub:
        c = f(cx, cz)
        oval(K, c[0], c[1], 3, 3)
        oval(c2, c[0], c[1], 2, 2)
        dot(I[6], c[0] - 1, c[1] - 1)


def chain_line(c, p0, p1, sag=0, links=True, seed=1):
    """Draw a chain of alternating links along a sagging line."""
    n = max(2, int(max(abs(p1[0] - p0[0]), abs(p1[1] - p0[1])) / 3))
    prev = None
    for i in range(n + 1):
        t = i / n
        x = p0[0] + (p1[0] - p0[0]) * t
        y = p0[1] + (p1[1] - p0[1]) * t + sag * 4 * t * (1 - t)
        if prev is not None and links:
            if i % 2:
                dot(I[4], x, y)
                dot(K, x, y + 1)
            else:
                box(I[2], x - 1, y - 1, x, y)
                dot(I[5], x - 1, y - 1)
        prev = (x, y)


# --------------------------------------------------------------------- tower
TWR_W, TWR_H, TWR_O = 144, 312, (72, 310)


def make_tower():
    """Lock tower: stone shaft, timber hoarding with a windlass, a slate pyramid
    and an open belfry for the alarm bell."""
    begin(TWR_W, TWR_H, 301)
    A_ = B_ = 50
    Hs, Hh_, RISEP = 112, 30, 54
    L, R = Face(TWR_O, -1), Face(TWR_O, 1)
    masonry(R, B_, Hs, False, 302, damp=18)
    masonry(L, A_, Hs, True, 303, damp=18)
    quoins(L, Hs, True, 304, 8)
    quoins(R, Hs, False, 305, 7)
    # a warm arrow slit and two cold ones, plus a heavy door with a stone step
    window(L, 25, 3, 70, 14, True, glow=True, bars=False)
    window(R, 24, 3, 62, 16, False, glow=False, bars=False)
    door(L, 25, 10, 26, 306, arch=True)
    # corbels carrying the hoarding
    for x in range(1, A_ - 1, 8):
        rect(L, x, Hs - 5, 6, 5, S[4])
        rect(L, x, Hs - 5, 6, 1, S[5])
        rect(L, x + 5, Hs - 5, 1, 5, S[1])
    for x in range(1, B_ - 1, 8):
        rect(R, x, Hs - 5, 6, 5, SH[3])
        rect(R, x, Hs - 5, 1, 5, SH[0])
    # timber hoarding band
    z0, z1 = Hs, Hs + Hh_
    for f, w, lit in ((R, B_, False), (L, A_, True)):
        rect(f, 0, z0, w, Hh_, T[0])
        z = z0 + 1
        while z < z1 - 1:
            rect(f, 1, z, w - 2, 5, T[3] if lit else T[1])
            rect(f, 1, z + 4, w - 2, 1, T[1] if lit else T[0])
            if lit:
                rect(f, 1, z + 4 - 4, w - 2, 1, T[5])
            z += 5
        rect(f, 0, z1 - 2, w, 2, T[4] if lit else T[2])
        rect(f, 0, z0, w, 2, T[1])
    # the hoarding opens on the left face: the windlass drum, chain and crank wheel
    rect(L, 8, z0 + 6, 34, 20, K)
    rect(L, 9, z0 + 7, 32, 18, "0b0a12")
    rect(L, 9, z0 + 7, 32, 1, T[2])
    rect(L, 9, z0 + 14, 32, 5, I[1])  # drum
    rect(L, 9, z0 + 18, 32, 1, I[4])
    for x in range(10, 40, 4):
        rect(L, x, z0 + 14, 1, 5, I[2])
    wheel(L, 25, z0 + 16, 12, spokes=8, rim=2, ang0=18)
    # crank handle on the wheel rim
    hx, hy = L(25 + 11, z0 + 16 - 3)
    line(K, 4, (hx, hy), (hx + 5, hy - 5))
    line(I[5], 2, (hx, hy), (hx + 5, hy - 5))
    oval(K, hx + 6, hy - 6, 3, 3)
    oval(T[5], hx + 6, hy - 6, 2, 2)
    # chain from the drum down the tower and out across the ground
    c0 = L(41, z0 + 16)
    chain_line(I[2], c0, (c0[0] + 2, TWR_O[1] - 4), sag=0)
    # pyramid roof, courses of slate
    ap = (TWR_O[0], TWR_O[1] - 0.25 * (A_ + B_) - (z1 + RISEP))
    fl, fr = L(A_, z1), R(B_, z1)
    fo = (TWR_O[0], TWR_O[1] - z1)
    rr = Random(307)
    nr = 9
    for face, (p0, p1), lit in (("R", (fo, fr), False), ("L", (fo, fl), True)):
        for j in range(nr):
            t0, t1 = j / nr, (j + 1) / nr
            lo0 = (p0[0] + (ap[0] - p0[0]) * t0, p0[1] + (ap[1] - p0[1]) * t0)
            lo1 = (p1[0] + (ap[0] - p1[0]) * t0, p1[1] + (ap[1] - p1[1]) * t0)
            hi0 = (p0[0] + (ap[0] - p0[0]) * t1, p0[1] + (ap[1] - p0[1]) * t1)
            hi1 = (p1[0] + (ap[0] - p1[0]) * t1, p1[1] + (ap[1] - p1[1]) * t1)
            pal = ["4a5b72", "3e4e66", "46566e"] if lit else [SH[2], SH[3], "3a4560"]
            if rr.random() < 0.06:
                pal = ALG[1:4]
            poly(K, lo0, lo1, hi1, hi0)
            poly(pick_c(rr, pal), (lo0[0] + 1, lo0[1]), (lo1[0] - 1, lo1[1]), (hi1[0], hi1[1] + 1), (hi0[0], hi0[1] + 1))
            line(S[5] if lit else "62708c", 1, (lo0[0] + 1, lo0[1] - 1), (lo1[0] - 1, lo1[1] - 1))
            # staggered tile joins
            n = max(2, int(abs(lo1[0] - lo0[0]) / 7))
            for k in range(1, n):
                tt = (k + (0.5 if j % 2 else 0)) / n
                if tt >= 1:
                    continue
                xa = lo0[0] + (lo1[0] - lo0[0]) * tt
                ya = lo0[1] + (lo1[1] - lo0[1]) * tt
                xb = hi0[0] + (hi1[0] - hi0[0]) * tt
                yb = hi0[1] + (hi1[1] - hi0[1]) * tt
                line(K, 1, (xa, ya), (xb, yb))
    line(K, 1, fo, ap)
    # eave overhang line
    line(K, 3, fl, fo, fr)
    line(I[3], 1, (fl[0], fl[1] - 1), (fo[0], fo[1] - 1), (fr[0], fr[1] - 1))
    # open belfry on the apex, a bronze bell inside, iron cap and a weather vane
    bx, by = ap[0], ap[1] + 2
    box(K, bx - 9, by - 20, bx + 9, by)
    box(T[1], bx - 8, by - 19, bx + 8, by - 1)
    box("0b0a12", bx - 6, by - 17, bx + 6, by - 2)
    for xx in (bx - 8, bx - 1, bx + 7):
        box(T[3], xx, by - 19, xx + 1, by - 1)
    poly(K, (bx - 4, by - 13), (bx + 4, by - 13), (bx + 6, by - 3), (bx - 6, by - 3))
    poly(BRZ[2], (bx - 3, by - 12), (bx + 3, by - 12), (bx + 5, by - 4), (bx - 5, by - 4))
    poly(BRZ[3], (bx - 3, by - 12), (bx - 1, by - 12), (bx - 3, by - 5), (bx - 5, by - 4))
    dot(BRZ[4], bx - 3, by - 11)
    line(BRZ[0], 1, (bx - 5, by - 3), (bx + 5, by - 3))
    poly(K, (bx - 11, by - 19), (bx, by - 33), (bx + 11, by - 19))
    poly(SH[3], (bx - 9, by - 20), (bx, by - 31), (bx + 9, by - 20))
    line(S[4], 1, (bx - 9, by - 20), (bx, by - 31))
    line(I[2], 1, (bx, by - 33), (bx, by - 41))
    poly(PLM[2], (bx, by - 41), (bx + 8, by - 39), (bx + 5, by - 37), (bx + 8, by - 35), (bx, by - 36))
    line(BRZ[3], 1, (bx, by - 41), (bx + 8, by - 39))
    return save("ironhold_tower")


# ---------------------------------------------------------------- tiny font
# 3x5 capitals, enough for the memorial wall, the notice and the tower plates.
FONT = {
    "A": "010101111101101", "B": "110101110101110", "C": "011100100100011", "D": "110101101101110",
    "E": "111100110100111", "F": "111100110100100", "G": "011100101101011", "H": "101101111101101",
    "I": "111010010010111", "J": "001001001101010", "K": "101101110101101", "L": "100100100100111",
    "M": "101111111101101", "N": "110101101101101", "O": "010101101101010", "P": "110101110100100",
    "Q": "010101101111011", "R": "110101110101101", "S": "011100010001110", "T": "111010010010010",
    "U": "101101101101111", "V": "101101101101010", "W": "101101111111101", "X": "101101010101101",
    "Y": "101101010010010", "Z": "111001010100111", "'": "010010000000000", "-": "000000111000000",
    ".": "000000000000010", " ": "000000000000000",
}


def _glyph_px(f, x, text, step):
    """Yield (wall x, row, col-on-glyph) so text reads left to right on screen.
    On a left face (s=-1) wall x grows to the left, so the run is laid out backwards."""
    total = len(text) * step
    for n, ch in enumerate(text):
        g = FONT.get(ch, FONT[" "])
        for j in range(5):
            for i in range(3):
                if g[j * 3 + i] == "1":
                    k = n * step + i
                    yield (x + total - 1 - k) if f.s < 0 else (x + k), j, g, i


def carve(f, x, z, text, lit, ink=None, step=4, mono=False):
    """Cut text into a wall plane. Dark strokes with a lit lower edge, like chisel work.
    x is the near end of the run in wall coordinates."""
    ink = ink or (S[0] if lit else SH[0])
    edge = S[5] if lit else SH[4]
    for X, j, g, i in _glyph_px(f, x, text, step):
        wdot(f, X, z + 4 - j, ink)
        if not mono and (j == 4 or g[(j + 1) * 3 + i] != "1"):
            wdot(f, X, z + 3 - j, edge)


def paint(f, x, z, text, ink, step=4):
    for X, j, g, i in _glyph_px(f, x, text, step):
        wdot(f, X, z + 4 - j, ink)


# ---------------------------------------------------------------- memorial wall
# One long left face, so that the thirteen names stand in a single row and each one has
# its own spot on the ground in front of it (the game reads a name by standing at it).
NAMES = [
    ("ODILE", "BRANNOC"), ("LORD", "VARRIC"), ("ILSE", "KORDO"), ("DANEK", "OSK"), ("SABIN", "RUEL"),
    ("BROTHER", "ISIDOR"), ("CORVIN", "DAAL"), ("HADDA", "LUSK"), ("MATHIS", "ORRIN"), ("OLD", "BRASK"),
    ("LUCAN", "THEL"), ("ALED", "FENN"), ("KAEL", "VEYR"),
]
MW_PITCH, MW_PAD, MW_H = 28, 8, 120
MW_LEN = MW_PAD * 2 + MW_PITCH * 13
MWW, MWH = MW_LEN + 28, MW_LEN // 2 + MW_H + 14
MWO = (MW_LEN + 8, MW_LEN // 2 + MW_H + 8)  # ground point of the near (right) end


def mw_name_x(k):
    """Wall x of the near edge of name block k. Block 0 is the leftmost on screen."""
    return MW_PAD + (12 - k) * MW_PITCH


def memorial(frame):
    """The King's Martyrs. Frames 0 and 1 differ only in the candle flames."""
    begin(MWW, MWH, 401)
    o = MWO
    L = Face(o, -1)
    R = Face(o, 1)
    Wd, Hh = MW_LEN, MW_H
    masonry(R, 12, Hh, False, 402, damp=10)
    masonry(L, Wd, Hh, True, 403, damp=16, weep=False)
    quoins(L, Hh, True, 404, 7)
    rect(L, -2, Hh, Wd + 2, 5, S[4])
    rect(L, -2, Hh + 4, Wd + 2, 1, S[6])
    rect(L, -2, Hh, Wd + 2, 1, K)
    rect(R, 0, Hh, 12, 5, SH[3])
    # heading plate in iron with cut letters
    pw = 184
    px0 = (Wd - pw) // 2
    rect(L, px0, Hh - 26, pw, 18, K)
    rect(L, px0 + 1, Hh - 25, pw - 2, 16, I[1])
    rect(L, px0 + 1, Hh - 25, pw - 2, 1, I[3])
    for x in (px0 + 4, px0 + pw - 6):
        for z in (Hh - 12, Hh - 22):
            wdot(L, x, z, I[5])
    title = "THE KING'S MARTYRS"
    carve(L, px0 + 1 + (pw - 2 - len(title) * 4) // 2, Hh - 20, title, True, ink=BRZ[3], mono=True)
    # the slate holding thirteen name blocks of two lines each
    sx0, sx1 = 4, Wd - 4
    rect(L, sx0, 26, sx1 - sx0, 66, K)
    rect(L, sx0 + 1, 27, sx1 - sx0 - 2, 64, "232a3c")
    rect(L, sx0 + 1, 27, sx1 - sx0 - 2, 1, S[1])
    for k, (a, b) in enumerate(NAMES):
        x0 = mw_name_x(k)
        for line_, z in ((a, 72), (b, 60)):
            xx = x0 + (MW_PITCH - len(line_) * 4 + 1) // 2
            if a == "KAEL":
                paint(L, xx, z, line_, "ece6d2")
                paint(L, xx, z - 1, line_, "9c9684")
            else:
                carve(L, xx, z, line_, True)
        if a == "KAEL":  # fresh paint on bare slate, a drip under the V
            for zz in range(1, 6):
                wdot(L, x0 + MW_PITCH - 8, 59 - zz, "ece6d2")
        # a little iron pin above each block so the names read as separate plates
        wdot(L, x0 + MW_PITCH // 2, 80, I[4])
    # plinth ledge with candles
    rect(L, -4, 10, Wd + 6, 8, S[3])
    rect(L, -4, 17, Wd + 6, 1, S[6])
    rect(L, -4, 10, Wd + 6, 1, S[1])
    rect(L, -4, 0, Wd + 6, 10, S[2])
    rect(L, -4, 9, Wd + 6, 1, S[1])
    rr = Random(405)
    xs = sorted(rr.sample(range(4, Wd - 4), 46))
    for n, x in enumerate(xs):
        hgt = rr.randint(4, 10)
        z = 18
        wx, wy = L(x, z)
        if rr.random() < 0.55:
            line(WAX[0], 1, (wx - 1, wy + 1), (wx - 2, wy + 3))
        box(WAX[0], wx - 1, wy - hgt, wx + 1, wy)
        box(WAX[2], wx - 1, wy - hgt, wx, wy)
        dot(WAX[3], wx - 1, wy - hgt)
        lit = (n + frame * 2) % 5 != 0 or frame == 0
        if lit:
            fy = wy - hgt - 2 - (1 if (n + frame) % 3 == 0 else 0)
            dot(LAMP[3], wx, fy)
            dot(LAMP[1], wx, fy + 1)
            dot(LAMP[4], wx, fy - 1) if (n + frame) % 2 else None
    for x in (60, 61, 150, 250):
        fx, fy = L(x, 18)
        for k in range(5):
            line(ALG[2], 1, (fx + k - 2, fy), (fx + k - 3, fy - 5 - k % 2))
        dot(PLM[3], fx - 2, fy - 6)
        dot(BRZ[3], fx + 1, fy - 6)
    return im


def make_memorial():
    sheet = Image.new("RGBA", (MWW * 2, MWH))
    for k in range(2):
        sheet.alpha_composite(memorial(k), (k * MWW, 0))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_wall", sheet)


# -------------------------------------------------------------------- notice
def make_notice():
    """Notice board on two posts. Papers pinned, one torn, a Guard seal in plum wax."""
    begin(72, 116, 501)
    o = (64, 112)
    L = Face(o, -1)
    for px_ in (6, 50):
        rect(L, px_, 0, 6, 74, K)
        rect(L, px_ + 1, 0, 4, 74, T[3])
        rect(L, px_ + 1, 0, 1, 74, T[5])
        rect(L, px_ + 4, 0, 1, 74, T[1])
    rect(L, 0, 36, 58, 36, K)
    rect(L, 1, 37, 56, 34, T[2])
    rect(L, 1, 70, 56, 1, T[4])
    for x in (14, 30, 44):
        rect(L, x, 37, 1, 34, T[0])
    # papers: bone white, a lit edge and a dim lower edge, lines of text as dashes
    sheets = [(4, 44, 22, 24, 0), (30, 48, 18, 20, 1), (22, 56, 14, 11, 2)]
    for x, z, w, h, k in sheets:
        rect(L, x, z, w, h, "6e675a")
        rect(L, x + 1, z + 1, w - 1, h - 1, "d8d0bb" if k != 2 else "c8bfa6")
        rect(L, x + 1, z + h - 1, w - 1, 1, "f2ecda")
        rect(L, x + 1, z + 1, w - 1, 1, "9d9684")
        for j in range(3, h - 4, 3):
            rect(L, x + 3, z + h - 1 - j, w - 7 - (j * 3 % 5), 1, "5a5648")
        # a bleed of rain down the page
        wdot(L, x + w // 2 + k, z + 1, "9d9684")
        wdot(L, x + w // 2 + k, z + 2, "b3ab94")
    # title block on the big sheet, a strip of heavier mark
    rect(L, 7, 64, 14, 2, "3b3a47")
    # the seal and a ribbon
    sx, sy = L(14, 47)
    oval(K, sx, sy, 3, 3)
    oval(PLM[2], sx, sy, 2, 2)
    dot(PLM[3], sx - 1, sy - 1)
    # torn corner on the middle sheet
    wdot(L, 47, 67, T[2])
    wdot(L, 47, 66, T[2])
    wdot(L, 46, 67, T[2])
    # nails
    for x, z in [(5, 66), (22, 66), (32, 66), (46, 66)]:
        wdot(L, x, z, I[6])
    # little roof over the board, a plank with rain beading on its lip
    rect(L, -3, 72, 64, 5, K)
    rect(L, -2, 73, 62, 3, T[3])
    rect(L, -2, 75, 62, 1, T[5])
    for x in range(0, 58, 6):
        wdot(L, x, 72, S[6])
    return save("ironhold_notice")


# ================================================================ iron things
def drum(cx, base, rx, h, pal, seed=1, bands=(), top=True):
    """A standing cylinder in 2:1 iso. pal = (dark, mid, light, hi). Lit from the left."""
    ry = rx // 2
    for x in range(-rx, rx + 1):
        t = x / rx
        yt = base - h + int(round(ry * sqrt(max(0, 1 - t * t)))) * -1 + 0
        ytop = base - h - int(round(ry * sqrt(max(0, 1 - t * t))))
        ybot = base + int(round(ry * sqrt(max(0, 1 - t * t))))
        c = pal[3] if t < -0.62 else pal[2] if t < -0.2 else pal[1] if t < 0.45 else pal[0]
        d.line((cx + x, ytop + (0 if top else ry), cx + x, ybot), "#" + c)
    for (z0, z1, c) in bands:
        for x in range(-rx, rx + 1):
            t = x / rx
            ybot = base + int(round(ry * sqrt(max(0, 1 - t * t))))
            cc = c[3] if t < -0.62 else c[2] if t < -0.2 else c[1] if t < 0.45 else c[0]
            d.line((cx + x, ybot - z1, cx + x, ybot - z0), "#" + cc)
    # outline the silhouette
    for x in range(-rx - 1, rx + 2):
        t = max(-1, min(1, x / rx))
        ybot = base + int(round(ry * sqrt(max(0, 1 - t * t))))
        if abs(x) <= rx:
            put(cx + x, ybot + 1, K)
    for y in range(base - h, base + 1):
        put(cx - rx - 1, y, K)
        put(cx + rx + 1, y, K)
    if top:
        oval(K, cx, base - h, rx + 1, ry + 1)
        oval(pal[2], cx, base - h, rx, ry)
        oval(pal[1], cx + 1, base - h + 1, rx - 2, ry - 1)
        d.arc((px(cx - rx + 1), px(base - h - ry + 1), px(cx + rx - 1), px(base - h + ry - 1)), 180, 270, "#" + pal[3])


def heavy_chain(pts, step=5, big=1.0, hot=False):
    """Links along a polyline. Alternate face-on rings and edge-on bars."""
    path = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(max(abs(b[0] - a[0]), abs(b[1] - a[1]))))
        for i in range(n):
            path.append((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n))
    path.append(pts[-1])
    acc, k = 0.0, 0
    prev = path[0]
    marks = [(path[0], 0)]
    for p in path[1:]:
        acc += sqrt((p[0] - prev[0]) ** 2 + (p[1] - prev[1]) ** 2)
        prev = p
        if acc >= step * big:
            acc = 0
            k += 1
            marks.append((p, k))
    for i, (p, k) in enumerate(marks):
        q = marks[min(i + 1, len(marks) - 1)][0]
        q0 = marks[max(i - 1, 0)][0]
        tx, ty = q[0] - q0[0], q[1] - q0[1]
        n = sqrt(tx * tx + ty * ty) or 1
        tx, ty = tx / n, ty / n
        nx, ny = -ty, tx
        la, wa = (3.6 if k % 2 == 0 else 3.2) * big, (2.4 if k % 2 == 0 else 1.0) * big
        for yy in range(int(p[1] - 6), int(p[1] + 7)):
            for xx in range(int(p[0] - 6), int(p[0] + 7)):
                dx, dy = xx + 0.5 - p[0], yy + 0.5 - p[1]
                a_, b_ = dx * tx + dy * ty, dx * nx + dy * ny
                e = (a_ / la) ** 2 + (b_ / wa) ** 2
                if e > 1.25:
                    continue
                hole = k % 2 == 0 and e < 0.32
                if hole:
                    continue
                lit = (-dx - dy) / (abs(dx) + abs(dy) + 0.01)
                if e > 0.92:
                    c = K
                elif lit > 0.3:
                    c = I[5] if not hot else LAMP[3]
                elif lit > -0.3:
                    c = I[3] if not hot else LAMP[1]
                else:
                    c = I[2] if not hot else R[2]
                put(xx, yy, c)


# ---------------------------------------------------------------- sea-lock chain
CHW, CHH = 136, 104


def make_chain():
    """Two frames: a chain held across the quay between two iron-banded bollards by a
    padlocked shackle, and the same place after a stroke of lightning cut it."""
    global im, d
    sheet = Image.new("RGBA", (CHW * 2, CHH))
    for fr in range(2):
        begin(CHW, CHH, 601 + fr)
        base = 86
        ax, bx = 22, 114
        # a ground shadow of scorch after the cut
        if fr:
            for _ in range(70):
                x, y = r(ax - 6, bx + 6), r(base - 4, base + 8)
                if ((x - 68) / 52) ** 2 + ((y - base) / 7) ** 2 < 1:
                    dot(K, x, y)
        pal = (I[1], I[2], I[3], I[5])
        for cx in (ax, bx):
            drum(cx, base, 9, 34, pal, bands=[(2, 5, (SH[0], SH[1], SH[2], SH[3])), (24, 27, (I[0], I[1], I[2], I[4]))])
            # rust on the lower part, wet streaks and a ring bolt
            for _ in range(24):
                x, y = cx + r(-8, 7), base - r(2, 30)
                dot(pick([R[0], R[1], R[2]]), x, y)
            oval(K, cx - 1, base - 20, 4, 4)
            oval(I[4], cx - 1, base - 20, 3, 3)
            oval(K, cx - 1, base - 20, 1, 1)
            dot(I[6], cx - 3, base - 22)
        ay, by = base - 20, base - 20
        if fr == 0:
            sag = 7
            pts = [(ax + 5, ay + 1)]
            n = 12
            for i in range(1, n):
                t = i / n
                pts.append((ax + 5 + (bx - ax - 10) * t, ay + 1 + sag * 4 * t * (1 - t)))
            pts.append((bx - 7, by + 1))
            heavy_chain(pts, step=7, big=1.4)
            # a great shackle with a padlock in the middle of the span
            mx, my = (ax + bx) // 2, ay + 1 + sag
            box(K, mx - 6, my - 4, mx + 6, my + 9)
            box(I[2], mx - 5, my - 3, mx + 5, my + 8)
            box(I[4], mx - 5, my - 3, mx - 4, my + 8)
            box(I[1], mx + 4, my - 3, mx + 5, my + 8)
            d.arc((mx - 4, my - 10, mx + 4, my), 180, 360, "#" + K, 2)
            d.arc((mx - 3, my - 9, mx + 3, my - 1), 180, 360, "#" + I[5], 1)
            oval(K, mx, my + 3, 1, 1)
            for x, y in [(mx - 4, my - 2), (mx + 3, my - 2), (mx - 4, my + 7), (mx + 3, my + 7)]:
                dot(I[6], x, y)
            # a royal wax tag hung on it, plum and bronze
            line(HEMP[1], 1, (mx + 5, my + 6), (mx + 8, my + 12))
            oval(K, mx + 8, my + 14, 3, 3)
            oval(PLM[2], mx + 8, my + 14, 2, 2)
            dot(BRZ[3], mx + 7, my + 13)
        else:
            # the chain parted at the shackle. Both ends hang off the rings and the
            # slack lies in loose coils in the mud, links blued by the heat.
            n = 9
            left = [(ax + 5, ay + 1)] + [(ax + 5 + 22 * (i / n) ** 0.9, ay + 1 + (base - ay + 4) * (i / n) ** 1.4) for i in range(1, n + 1)]
            heavy_chain(left, step=7, big=1.4)
            right = [(bx - 7, by + 1)] + [(bx - 7 - 20 * (i / n) ** 0.9, by + 1 + (base - by + 5) * (i / n) ** 1.3) for i in range(1, n + 1)]
            heavy_chain(right, step=7, big=1.4)
            # coils on the ground
            for cx, cy in [(ax + 31, base + 4), (bx - 31, base + 5)]:
                pts = [(cx + 8 * cos(a / 8), cy + 3 * sin(a / 8)) for a in range(0, 50, 3)]
                heavy_chain(pts, step=5.5, big=1.0)
            # broken shackle on the ground, bent open
            sx, sy = 66, base + 6
            box(K, sx - 6, sy - 5, sx + 5, sy + 2)
            box(I[1], sx - 5, sy - 4, sx + 4, sy + 1)
            box(I[3], sx - 5, sy - 4, sx - 3, sy - 3)
            d.arc((sx - 1, sy - 11, sx + 8, sy - 1), 270, 120, "#" + K, 2)
            # scorched stone and a ragged blue mark where the stroke ran down the post
            for cx in (ax, bx):
                for k in range(10):
                    dot(ZAP[1] if k % 4 == 0 else SH[0], cx + r(-3, 3) - 3, base - 20 - k * 2)
            # the cut ends: brighter metal at the break
            dot(I[6], ax + 28, base + 3)
            dot(I[6], bx - 28, base + 4)
        sheet.alpha_composite(im, (fr * CHW, 0))
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_chain", sheet)


# --------------------------------------------------------------------- crane
CRW, CRH = 404, 300
CRO = (330, 262)


def cpt(x, w, z):
    """Point on the crane: x runs up-left along the gantry, w up-right across it."""
    return CRO[0] - x + w, CRO[1] - 0.5 * x - 0.5 * w - z


def timber(f, x, z, w, h, lit, seed):
    """A square timber in a wall plane, with grain and a lit edge."""
    rect(f, x - 1, z - 1 if h > 8 else z, w + 2, h + (2 if h > 8 else 0), K)
    base = [T[3], T[4], T[3]] if lit else [T[1], T[2], T[1]]
    rect(f, x, z, w, h, base[0])
    rr = Random(seed)
    for _ in range(max(2, w * h // 14)):
        if h >= w:
            wdot(f, x + rr.randint(0, w - 1), z + rr.randint(0, h - 1), pick_c(rr, [T[2], T[4]] if lit else [T[0], T[2]]))
        else:
            rect(f, x + rr.randint(0, max(0, w - 6)), z + rr.randint(0, h - 1), rr.randint(2, 6), 1, pick_c(rr, [T[2], T[5]] if lit else [T[0], T[2]]))
    if lit:
        if h >= w:
            rect(f, x, z, 1, h, T[5])
        else:
            rect(f, x, z + h - 1, w, 1, T[5])
    else:
        if h >= w:
            rect(f, x + w - 1, z, 1, h, T[0])


def make_crane(frame):
    """Harbour crane: a timber gantry on two trestles, a stair, a winch with a treadwheel,
    a mast and a jib carrying one long chain. frame 1: chain struck, links blued and charred."""
    begin(CRW, CRH, 701)
    Lx, Wd, Hd = 170, 28, 100  # gantry length, depth, deck height
    Lf = Face(CRO, -1)
    Bf = Face((CRO[0] + Wd, CRO[1] - Wd // 2), -1)  # plane of the back legs
    # back trestle legs and braces
    for x in (6, Lx - 12):
        timber(Bf, x, 0, 8, Hd, False, 710 + x)
    for x0, x1 in ((6, Lx - 12),):
        pass
    # front trestles: two A-legs at each end with X braces
    def trestle(f, x, lit, seed):
        timber(f, x, 0, 9, Hd, lit, seed)
        timber(f, x + 22, 0, 9, Hd, lit, seed + 1)
        for a, b in (((x + 8, 8), (x + 22, Hd - 24)), ((x + 22, 8), (x + 8, Hd - 24))):
            p0, p1 = f(*a), f(*b)
            line(K, 5, p0, p1)
            line(T[3] if lit else T[1], 3, p0, p1)
            line(T[5] if lit else T[2], 1, (p0[0] - 1, p0[1]), (p1[0] - 1, p1[1]))
        timber(f, x, 4, 31, 5, lit, seed + 2)
        timber(f, x, Hd - 30, 31, 5, lit, seed + 3)
        # iron strap plates at the joints
        for z in (4, Hd - 26):
            rect(f, x - 1, z, 33, 2, I[1])
            for xx in (x + 3, x + 16, x + 28):
                wdot(f, xx, z, I[5])

    # back-side links between the trestles under the deck
    timber(Bf, 6, 4, Lx - 12, 5, False, 720)
    trestle(Bf, 0, False, 730)
    trestle(Bf, Lx - 32, False, 735)
    # underside beams of the deck, front and back
    timber(Lf, 0, Hd - 8, Lx, 9, True, 740)
    timber(Bf, 0, Hd - 8, Lx, 9, False, 741)
    # front trestles
    trestle(Lf, 0, True, 750)
    trestle(Lf, Lx - 32, True, 755)
    # deck top: planks run along the gantry, the top surface is the walkable area
    P = lambda x, w: cpt(x, w, Hd)
    poly(K, P(-4, -3), P(Lx + 3, -3), P(Lx + 3, Wd + 3), P(-4, Wd + 3))
    poly(T[3], P(-3, -2), P(Lx + 2, -2), P(Lx + 2, Wd + 2), P(-3, Wd + 2))
    for w in range(-2, Wd + 2, 5):
        line(T[2], 1, P(-3, w), P(Lx + 2, w))
        line(T[4], 1, (P(-3, w + 1)[0], P(-3, w + 1)[1] - 0), (P(Lx + 2, w + 1)[0], P(Lx + 2, w + 1)[1]))
    for x in range(0, Lx, r(18, 24)):
        w0 = r(-2, 20)
        line(T[1], 1, P(x, w0), P(x, w0 + r(5, 9)))
    # lit leading edge and a thin wet sheen on the planks
    line(T[5], 1, P(-3, -2), P(Lx + 2, -2))
    # a patch of pale new boards, and rail posts with a rope handrail on the front side
    poly(T[4], P(100, 4), P(124, 4), P(124, 16), P(100, 16))
    for x in range(100, 124, 4):
        line(T[3], 1, P(x, 4), P(x, 16))
    # winch frame on the back edge of the deck so the walkway stays clear: two posts,
    # a crossbeam and a big treadwheel on the lit plane
    wf = Face(cpt(0, Wd - 5, Hd), -1)
    for x in (112, 152):
        timber(wf, x, 0, 6, 46, True, 760 + x)
    timber(wf, 110, 44, 50, 5, True, 765)
    wheel(wf, 132, 22, 17, spokes=8, rim=2, c1=T[2], c2=T[5], ang0=11)
    for a_ in range(0, 360, 30):
        e = wf(132 + 15 * cos(radians(a_)), 22 + 15 * sin(radians(a_)))
        e2 = wf(132 + 15 * cos(radians(a_ + 15)), 22 + 15 * sin(radians(a_ + 15)))
        line(T[5], 1, e, e2)
    c = wf(132, 22)
    oval(K, c[0], c[1], 3, 3)
    oval(I[4], c[0], c[1], 2, 2)
    # mast and jib at the sea end (low x), also on the back edge
    mx = 12
    mf = Face(cpt(0, Wd - 5, Hd), -1)
    timber(mf, mx, 0, 8, 76, True, 770)
    jib0, jib1 = mf(mx + 4, 70), mf(-40, 80)
    line(K, 7, jib0, jib1)
    line(T[3], 5, jib0, jib1)
    line(T[5], 1, (jib0[0], jib0[1] - 2), (jib1[0], jib1[1] - 2))
    line(T[1], 1, (jib0[0], jib0[1] + 2), (jib1[0], jib1[1] + 2))
    s0 = mf(mx + 4, 34)
    line(K, 5, s0, mf(-26, 72))
    line(T[3], 3, s0, mf(-26, 72))
    tip = (jib1[0], jib1[1] + 2)
    oval(K, tip[0], tip[1] + 3, 5, 5)
    oval(I[3], tip[0], tip[1] + 3, 4, 4)
    oval(I[1], tip[0], tip[1] + 3, 1, 1)
    top = (tip[0] - 1, tip[1] + 6)
    bottom = (tip[0] - 1, CRO[1] + 0.5 * 40 - 0.5 * (Wd - 5) - 16)
    chain_pts = [top, (top[0] - 1, (top[1] + bottom[1]) / 2), (bottom[0], bottom[1])]
    heavy_chain(chain_pts, step=6, big=1.25)
    if frame:
        # struck: links blued by the heat, a crawl of lightning down the chain, soot at the sheave
        for y in range(int(top[1]), int(bottom[1]) + 2):
            for x in range(int(top[0]) - 8, int(top[0]) + 9):
                if not (0 <= x < im.width and 0 <= y < im.height):
                    continue
                p_ = im.getpixel((x, y))
                if p_[3] and p_[:3] != rgb(K)[:3]:
                    if (x + y) % 3 == 0:
                        put(x, y, "2b3a63")
                    elif hf(x, y, 5) > 0.6:
                        put(x, y, ZAP[2])
        zx = top[0]
        for y in range(int(top[1]) + 4, int(bottom[1]), 3):
            zx += r(-2, 2)
            zx = max(top[0] - 4, min(top[0] + 4, zx))
            dot(ZAP[4], zx, y)
            dot(ZAP[3], zx + 1, y + 1)
        for _ in range(26):
            dot(K, tip[0] + r(-8, 6), tip[1] + r(-3, 10))
    hx, hy = chain_pts[-1]
    box(K, hx - 6, hy - 1, hx + 6, hy + 9)
    box(I[2] if not frame else "2d2c42", hx - 5, hy, hx + 5, hy + 8)
    box(I[4] if not frame else "3b3a55", hx - 5, hy, hx - 4, hy + 8)
    box(I[1] if not frame else K, hx + 3, hy, hx + 5, hy + 8)
    d.arc((hx - 7, hy + 5, hx + 7, hy + 19), 20, 200, "#" + K, 3)
    d.arc((hx - 6, hy + 6, hx + 6, hy + 18), 20, 200, "#" + (I[5] if not frame else "3b3a55"), 1)
    # stair: a sloped tread surface with a plank stringer on the open side
    sx0, sx1 = Lx + 2, Lx + 50
    sw = 12
    poly(K, cpt(sx1 + 3, -1, -2), cpt(sx0 - 1, -1, Hd), cpt(sx0 - 1, sw + 1, Hd), cpt(sx1 + 3, sw + 1, -2))
    poly(T[3], cpt(sx1 + 2, 0, -1), cpt(sx0, 0, Hd), cpt(sx0, sw, Hd), cpt(sx1 + 2, sw, -1))
    n = 12
    for i in range(1, n):
        t = i / n
        x, z = sx1 - (sx1 - sx0) * t, Hd * t
        line(T[5], 1, cpt(x, 0, z), cpt(x, sw, z))
        line(T[1], 1, cpt(x - 1.5, 0, z - 2), cpt(x - 1.5, sw, z - 2))
    poly(K, cpt(sx1 + 3, 0, -10), cpt(sx0 - 1, 0, Hd - 8), cpt(sx0 - 1, 0, Hd + 2), cpt(sx1 + 3, 0, 1))
    poly(T[4], cpt(sx1 + 2, 0, -9), cpt(sx0, 0, Hd - 7), cpt(sx0, 0, Hd + 1), cpt(sx1 + 2, 0, 0))
    line(T[5], 1, cpt(sx1 + 2, 0, 0), cpt(sx0, 0, Hd + 1))
    # handrail on the open side of the stair and posts along the front edge of the deck
    r0, r1 = cpt(sx1, 0, 26), cpt(sx0, 0, Hd + 26)
    line(K, 3, r0, r1)
    line(HEMP[1], 1, r0, r1)
    for x in range(6, Lx - 4, 20):
        a, b = cpt(x, 0, Hd), cpt(x, 0, Hd + 20)
        line(K, 3, a, b)
        line(T[4], 1, (a[0] - 1, a[1]), (b[0] - 1, b[1]))
    line(K, 3, cpt(6, 0, Hd + 19), cpt(Lx - 6, 0, Hd + 19))
    line(HEMP[1], 1, cpt(6, 0, Hd + 20), cpt(Lx - 6, 0, Hd + 20))
    # wet iron cleats and a coiled rope on the deck
    for x in (40, 70):
        a = cpt(x, 22, Hd + 2)
        oval(K, a[0], a[1], 3, 2)
        oval(HEMP[1], a[0], a[1], 2, 1)
        dot(HEMP[3], a[0] - 1, a[1] - 1)
    return im


def make_cranes():
    sheet = Image.new("RGBA", (CRW * 2, CRH))
    for k in range(2):
        sheet.alpha_composite(make_crane(k), (k * CRW, 0))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_crane", sheet)


# ------------------------------------------------------------------ lock basin
# A floorless shell. The game draws the cobbled floor and the water (tide tiles) itself, so
# the wall base can sit under moving water. One floor diamond, U x V ground units
# (screen x = u - v, y = (u + v) / 2). Walls rise LD px above the floor on the two back sides.
LU = LV = 448
LD = 44
LW, LH = 960, 340
LX0, LY0 = 480, 40  # screen position of floor corner (0, 0): the top vertex of the diamond is (480, 84)
ENT_X, ENT_W = 130, 80  # the entrance gate in the NW wall: centre and width, in wall x from the left vertex
SEA_X, SEA_W = 224, 112  # the sea gate in the NE wall, in wall x from the right vertex
GATE_H = 34


def LP(u, v, z=0):
    """Screen position of a point u, v on the floor, z above the floor."""
    return LX0 + (u - v), LY0 + LD + (u + v) / 2 - z


def erase(f, x0, x1, z0, z1):
    """Make a wall rectangle transparent (a doorway)."""
    global im, d
    mk = Image.new("L", im.size, 0)
    pts = [f(x0, z0), f(x1, z0), f(x1, z1), f(x0, z1)]
    ImageDraw.Draw(mk).polygon([(px(x), px(y)) for x, y in pts], 255)
    mk = mk.filter(ImageFilter.MaxFilter(3)) if False else mk
    im.paste(Image.new("RGBA", im.size, (0, 0, 0, 0)), mask=mk)
    for xi in range(px(x0), px(x1)):  # the column fill leaves no stray pixels on the diagonal
        X = f.o[0] + xi if f.s > 0 else f.o[0] - xi - 1
        top = floor(f.o[1] - 0.5 * xi - z1)
        bot = floor(f.o[1] - 0.5 * xi - z0)
        for y in range(top, bot):
            if 0 <= X < im.width and 0 <= y < im.height:
                im.putpixel((X, y), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)


def leaf(f, x0, w, h, lit, seed):
    """One lock gate leaf: vertical planks, iron bands, a plank walkway on top."""
    rect(f, x0 - 1, -1, w + 2, h + 2, K)
    rect(f, x0, 0, w, h, T[0])
    for k in range(w):
        c = (T[3], T[2], T[4], T[3])[k // 3 % 4] if lit else (T[1], T[0], T[2], T[1])[k // 3 % 4]
        if k % 3 == 2:
            c = T[0]
        rect(f, x0 + k, 0, 1, h, c)
    for z in (5, h // 2, h - 8):
        rect(f, x0, z, w, 3, I[1])
        rect(f, x0, z + 2, w, 1, I[4] if lit else I[2])
        for x in range(x0 + 2, x0 + w - 1, 7):
            wdot(f, x, z + 1, I[6] if lit else I[4])
    for x in range(x0, x0 + w):  # slime and wet dark along the foot
        for z in range(0, 9):
            if hf(x, z, seed) > z / 9 * 1.5 + 0.1:
                wdot(f, x, z, ALG[1] if hf(x, z, seed + 3) > 0.5 else T[0])


def basin_shell(ent_open, sea_state):
    """ent_open: 0 closed, 1 open. sea_state: 0 closed, 1 half open, 2 open."""
    begin(LW, LH, 810)
    fb = Face(LP(LU, 0), -1)  # NE wall, lit, x runs up-left from the right vertex
    fl = Face(LP(0, LV), 1)  # NW wall, shaded, x runs up-right from the left vertex
    masonry(fb, LU, LD, True, 801, damp=18, course=(8, 12))
    masonry(fl, LV, LD, False, 802, damp=18, course=(8, 12))
    # doorways
    e0, e1 = ENT_X - ENT_W // 2, ENT_X + ENT_W // 2
    s0, s1 = SEA_X - SEA_W // 2, SEA_X + SEA_W // 2
    erase(fl, e0, e1, 0, GATE_H)
    erase(fb, s0, s1, 0, GATE_H)
    # jambs and lintels in dressed stone
    for f, a, b, lit in ((fl, e0, e1, False), (fb, s0, s1, True)):
        c, hi = (S[4], S[5]) if lit else (SH[3], SH[4])
        for xx in (a - 5, b):
            rect(f, xx, 0, 5, LD, S[1] if lit else SH[0])
            rect(f, xx + (0 if xx == b else 1), 0, 4, LD, c)
        rect(f, a - 5, GATE_H, b - a + 10, LD - GATE_H, S[1] if lit else SH[0])
        rect(f, a - 5, GATE_H + 1, b - a + 10, LD - GATE_H - 1, c)
        rect(f, a - 5, LD - 2, b - a + 10, 1, hi)
        rect(f, a - 5, GATE_H, b - a + 10, 1, S[0])
    # what shows through the doorways
    def sea_fill(f, a, b):
        for z in range(GATE_H):
            c = W[1] if z < 10 else W[2] if z < 22 else W[3]
            rect(f, a, z, b - a, 1, c)
        for x in range(a + 2, b - 2, 5):
            wdot(f, x, 3 + (x * 7) % 12, W[5])
            wdot(f, x + 1, 3 + (x * 7) % 12, W[6])
        rect(f, a, GATE_H - 4, b - a, 1, W[0])

    # entrance gate, in the harbour wall: closed leaves, or open and swung flat against the wall
    wl = ENT_W // 2 - 1
    if ent_open:
        leaf(fl, e0 - 24, 22, GATE_H + 3, False, 840)
        leaf(fl, e1 + 3, 22, GATE_H + 3, False, 841)
    else:
        leaf(fl, e0, wl, GATE_H, False, 840)
        leaf(fl, e0 + wl + 2, wl, GATE_H, False, 841)
        rect(fl, e0 + wl, 0, 2, GATE_H, K)
    # the sea gate in the NE wall: sea beyond when open, three chain eyes when shut
    sw = SEA_W // 2 - 1
    if sea_state == 0:
        leaf(fb, s0, sw, GATE_H, True, 830)
        leaf(fb, s0 + sw + 2, sw, GATE_H, True, 831)
        rect(fb, s0 + sw, 0, 2, GATE_H, K)
        for ex in (s0 + 12, s0 + SEA_W // 2, s1 - 13):
            e = fb(ex, 17)
            oval(K, e[0], e[1], 5, 5)
            oval(I[3], e[0], e[1], 4, 4)
            oval(I[1], e[0], e[1], 2, 2)
            dot(I[6], e[0] - 2, e[1] - 2)
    elif sea_state == 1:
        sea_fill(fb, s0, s0 + sw + 1)  # the left half, flowing out
        leaf(fb, s0 + sw + 2, sw, GATE_H, True, 831)
        leaf(fb, s0 - 24, 22, GATE_H + 3, True, 830)
    else:
        sea_fill(fb, s0, s1)
        leaf(fb, s0 - 24, 22, GATE_H + 3, True, 830)
        leaf(fb, s1 + 3, 22, GATE_H + 3, True, 831)
    # rim: the stone top of each wall with its iron railing on the basin side
    t = 14
    for f, ln, lit, dxy in ((fb, LU, True, (t, -t / 2)), (fl, LV, False, (-t, -t / 2))):
        a, b = f(0, LD), f(ln, LD)
        poly(S[1] if lit else SH[0], a, b, (b[0] + dxy[0], b[1] + dxy[1]), (a[0] + dxy[0], a[1] + dxy[1]))
        a2, b2 = (a[0] + dxy[0] * 0.15, a[1] + dxy[1] * 0.15), (b[0] + dxy[0] * 0.15, b[1] + dxy[1] * 0.15)
        poly(S[5] if lit else SH[4], a, b, (b[0] + dxy[0] * 0.55, b[1] + dxy[1] * 0.55), (a[0] + dxy[0] * 0.55, a[1] + dxy[1] * 0.55))
        line(S[6] if lit else SH[4], 1, a, b)
        line(K, 1, (a[0] + dxy[0], a[1] + dxy[1]), (b[0] + dxy[0], b[1] + dxy[1]))
        for x in range(2, ln, 16):
            p0 = f(x, LD)
            box(I[1] if lit else I[0], p0[0], p0[1] - 13, p0[0] + 2, p0[1])
            dot(I[4], p0[0], p0[1] - 13)
        line(I[2] if lit else I[1], 1, f(2, LD + 13), f(ln - 2, LD + 13))
        line(I[4] if lit else I[2], 1, f(2, LD + 12), f(ln - 2, LD + 12))
    # where the two walls meet at the top vertex: a corner pier
    tv = LP(0, 0, LD)
    poly(K, (tv[0] - 7, tv[1] + 4), (tv[0], tv[1] - 4), (tv[0] + 7, tv[1] + 4), (tv[0], tv[1] + 11))
    poly(S[4], (tv[0] - 6, tv[1] + 4), (tv[0], tv[1] - 3), (tv[0], tv[1] + 10))
    poly(SH[3], (tv[0], tv[1] - 3), (tv[0] + 6, tv[1] + 4), (tv[0], tv[1] + 10))
    return im


def make_lock():
    """Six floorless shells in two rows of three. Row = entrance gate (0 closed, 1 open),
    column = sea gate (0 closed, 1 half open, 2 open)."""
    global im, d
    sheet = Image.new("RGBA", (LW * 3, LH * 2))
    for ent in range(2):
        for sea in range(3):
            sheet.alpha_composite(basin_shell(ent, sea), (sea * LW, ent * LH))
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_lock", sheet)


# ---------------------------------------------------------------- platforms
PLW, PLH = 220, 250  # one hanging platform and its gallows, ground point (110, 226)
PLG = (110, 226)
PL_ELEV = 56  # deck height above the floor while hung
PL_POST = 176  # post height


def platform_cell(frame):
    """Hanging platform under a timber gallows that stands on the floor beside it, so nothing floats.
    0 level on four chains, 1 struck (blue crawl on the chains), 2 falling (one side let go),
    3 sunk (a tilted corner above the water). The gallows stays in every frame."""
    global im, d
    begin(PLW, PLH, 900 + frame)
    gx, gy = PLG
    pa = (gx - 64, gy - 32)  # far post (up-left)
    pb = (gx + 64, gy + 32)  # near post (down-right)
    bt = lambda p: (p[0], p[1] - PL_POST)

    def beam_y(x):
        return bt(pa)[1] + (x - pa[0]) * 0.5

    # soft shadow on the floor under the deck
    if frame < 3:
        for yy in range(gy - 20, gy + 21):
            for xx in range(gx - 44, gx + 45):
                e = ((xx - gx) / 44) ** 2 + ((yy - gy) / 20) ** 2
                if e < 1 and (xx + yy) % 2 == 0 and hf(xx, yy, 5) > 0.15 + e * 0.5:
                    put(xx, yy, K, 90)
    # far post, then the deck chains behind, then near post in front
    def post(p, seed):
        fl_, fr_ = Face(p, -1), Face(p, 1)
        timber(fr_, 0, 0, 8, PL_POST, False, seed + 1)
        timber(fl_, 0, 0, 8, PL_POST, True, seed)
        for z in (30, 80, 130):
            rect(fl_, -1, z, 10, 3, I[1])
            rect(fr_, 0, z, 9, 3, I[0])
            wdot(fl_, 4, z + 1, I[5])
        # foot stone
        poly(S[2], (p[0] - 12, p[1] + 1), (p[0], p[1] - 5), (p[0] + 12, p[1] + 1), (p[0], p[1] + 7))
        poly(S[4], (p[0] - 11, p[1] + 1), (p[0], p[1] - 4), (p[0], p[1] + 6))
        poly(SH[3], (p[0], p[1] - 4), (p[0] + 11, p[1] + 1), (p[0], p[1] + 6))

    post(pa, 11)
    # beam and its straps, slope 1:2 like every iso edge
    t0, t1 = bt(pa), bt(pb)
    line(K, 8, (t0[0] - 5, t0[1] - 2), (t1[0] + 5, t1[1] - 2))
    line(T[3], 6, (t0[0] - 5, t0[1] - 2), (t1[0] + 5, t1[1] - 2))
    line(T[5], 1, (t0[0] - 5, t0[1] - 5), (t1[0] + 5, t1[1] - 5))
    line(T[1], 1, (t0[0] - 5, t0[1] + 0), (t1[0] + 5, t1[1] + 0))
    for x in (t0[0] + 2, t1[0] - 2):
        line(K, 3, (x, beam_y(x) - 6), (x, beam_y(x) + 4))
        line(I[3], 1, (x, beam_y(x) - 6), (x, beam_y(x) + 4))
    # deck: centre, tilt and drop depend on the frame
    drop = [0, 0, 26, 52][frame]
    tilt = [0, 0, 12, 18][frame]
    cx, cy = gx, gy - PL_ELEV + drop
    hw, hh, th = 38, 19, 9
    W_ = (cx - hw, cy + tilt)
    N_ = (cx, cy - hh + tilt // 2)
    E_ = (cx + hw, cy - tilt)
    S_ = (cx, cy + hh - tilt // 2)
    down = lambda p, k=th: (p[0], p[1] + k)
    # chains from deck corners up to the beam
    def chain_up(p, x_top, slack=0, hot=False):
        top = (x_top, beam_y(x_top) + 3)
        heavy_chain([(p[0], p[1] - 2), (p[0] + slack, (p[1] + top[1]) / 2), top], step=6, big=1.0)

    if frame < 2:
        chain_up(N_, cx - 2)
        chain_up(W_, cx - 38)
        chain_up(E_, cx + 38)
    elif frame == 2:
        chain_up(N_, cx - 2, 4)
        chain_up(E_, cx + 38, 6)
    # deck: side faces, top planks
    poly(K, W_, S_, down(S_, th + 1), down(W_, th + 1))
    poly(T[3], (W_[0] + 1, W_[1]), (S_[0], S_[1]), (S_[0], S_[1] + th), (W_[0] + 1, W_[1] + th))
    poly(K, S_, E_, down(E_, th + 1), down(S_, th + 1))
    poly(T[1], (S_[0], S_[1]), (E_[0] - 1, E_[1]), (E_[0] - 1, E_[1] + th), (S_[0], S_[1] + th))
    for k in range(2, th, 3):
        line(T[2], 1, (W_[0] + 1, W_[1] + k), (S_[0], S_[1] + k))
        line(T[0], 1, (S_[0], S_[1] + k), (E_[0] - 1, E_[1] + k))
    line(T[5], 1, (W_[0] + 1, W_[1] + 1), (S_[0], S_[1] + 1))
    poly(K, W_, N_, E_, S_)
    poly(T[4], (W_[0] + 2, W_[1]), (N_[0], N_[1] + 1), (E_[0] - 2, E_[1]), (S_[0], S_[1] - 1))
    for i in range(1, 7):
        t = i / 7
        a0 = (W_[0] + (S_[0] - W_[0]) * t, W_[1] + (S_[1] - W_[1]) * t)
        a1 = (N_[0] + (E_[0] - N_[0]) * t, N_[1] + (E_[1] - N_[1]) * t)
        line(T[2] if i % 2 else T[3], 1, a0, a1)
    line(T[5], 1, (W_[0] + 2, W_[1]), (N_[0], N_[1] + 1))
    line(T[5], 1, (N_[0], N_[1] + 1), (E_[0] - 2, E_[1]))
    for p in (W_, N_, E_, S_):
        box(I[1], p[0] - 2, p[1] - 1, p[0] + 2, p[1] + 3)
        dot(I[5], p[0] - 2, p[1] - 1)
    if frame < 2:
        chain_up(S_, cx + 2)
    elif frame == 2:
        heavy_chain([(W_[0], W_[1] - 1), (W_[0] + 3, W_[1] - 30)], step=6, big=1.0)
        heavy_chain([(S_[0], S_[1] - 1), (S_[0] - 6, S_[1] - 20), (S_[0] - 14, S_[1] - 36)], step=6, big=1.0)
    if frame == 1:
        for p, xt in ((N_, cx - 2), (W_, cx - 38), (E_, cx + 38), (S_, cx + 2)):
            zx = p[0]
            for y in range(int(p[1]) - 6, int(beam_y(xt)) + 4, -3):
                zx += r(-2, 2)
                zx = max(min(p[0], xt) - 3, min(max(p[0], xt) + 3, zx))
                dot(ZAP[4], zx, y)
                dot(ZAP[2], zx + 1, y + 1)
        for _ in range(40):
            dot(ZAP[3] if r(0, 2) else ZAP[1], r(cx - 44, cx + 44), r(int(beam_y(cx)) + 6, int(cy)))
        # the strike runs on up the posts as well
        for p in (pa, pb):
            zx = p[0] + 4
            for y in range(p[1] - 8, p[1] - PL_POST, -5):
                zx += r(-1, 1)
                dot(ZAP[3], zx, y)
    if frame == 2:
        for _ in range(40):
            dot(W[7] if r(0, 2) else W[6], r(gx - 52, gx + 52), r(gy - 6, gy + 24))
    if frame == 3:
        for rx_, ry_, a_ in ((34, 11, 0), (46, 16, 1)):
            for ang in range(0, 360, 4):
                x = gx - 6 + rx_ * cos(radians(ang))
                y = gy + 6 + ry_ * sin(radians(ang))
                if (ang // 4 + a_) % 3:
                    dot(W[6], x, y)
    post(pb, 21)
    return im


def make_platform():
    global im, d
    sheet = Image.new("RGBA", (PLW * 4, PLH))
    for k in range(4):
        sheet.alpha_composite(platform_cell(k), (k * PLW, 0))
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_platform", sheet)


# ---------------------------------------------------------------------- boat
BTW, BTH = 184, 116


def boat_frame(k):
    """Clinker rowing boat on the water, bow to the lower right. k is the bob frame 0..3."""
    global im, d
    begin(BTW, BTH, 950)
    bob = [0, 1, 1, 0][k]
    rock = [0, 0, 1, 1][k]
    cx, cy = 90, 62 + bob
    Lh, Wb, depth = 62, 15, 13

    def P(u, v, z=0):
        return cx + (u - v), cy + (u + v) / 2 - z

    def half(u):
        return Wb * max(0.0, 1 - (u / Lh) ** 2) ** 0.55

    us = list(range(-Lh, Lh + 1, 2))
    # waterline ring under the hull, a dark shadow and a few ripples
    for yy in range(BTH):
        for xx in range(BTW):
            X, Y = xx - cx, yy - (cy + 4)
            u, v = Y + X / 2, Y - X / 2
            e = (u / (Lh + 8)) ** 2 + (v / (Wb + 6)) ** 2
            if e < 1:
                if e > 0.86 and hf(xx, yy, k + 4) > 0.35:
                    put(xx, yy, W[5], 190)
                elif e > 0.62:
                    put(xx, yy, W[1], 150)
                else:
                    put(xx, yy, W[0], 170)
    # hull: outer side faces, the lit one on the +v side (down-left)
    left = [P(u, half(u), 0) for u in us]
    right = [P(u, -half(u), 0) for u in us]
    keel = [P(u, 0.35 * half(u), -depth * (1 - 0.4 * (u / Lh) ** 2) + 0) for u in us]
    poly(K, *left, *reversed(keel))
    poly(T[3], *[(x, y) for x, y in left], *[(x, y - 0) for x, y in reversed([(a, b + depth * (1 - 0.35 * (u / Lh) ** 2) + 0) for (a, b), u in zip(left, us)])])
    for j in range(2, depth, 3):
        pts = [(a, b + j * (1 - 0.35 * (u / Lh) ** 2)) for (a, b), u in zip(left, us)]
        line(T[2], 1, *pts)
        line(T[5] if j == 2 else T[4], 1, *[(a, b - 1) for a, b in pts])
    # keel strip and bow stem post
    line(T[0], 1, *[(a, b + depth * (1 - 0.35 * (u / Lh) ** 2)) for (a, b), u in zip(left, us)])
    # gunwale ring and interior
    ring = left + list(reversed(right))
    poly(K, *ring)
    inner = [P(u, half(u) - 1.3) for u in us] + list(reversed([P(u, -half(u) + 1.3) for u in us]))
    poly(T[1], *inner)
    # inside of the far (-v) side is visible and lit, floor boards
    far = [P(u, -half(u) + 1.3, 0) for u in us]
    far2 = [P(u, -half(u) + 1.3, -5) for u in us]
    poly(T[3], *far, *reversed(far2))
    poly(T[0], *[P(u, half(u) - 1.3, -5) for u in us], *reversed(far2)) if False else None
    for u in range(-Lh + 8, Lh - 6, 8):
        line(T[0], 1, P(u, -half(u) + 1.3, 0), P(u, -half(u) + 1.3, -5))
    for u in range(-Lh + 5, Lh - 3, 6):
        line(T[2], 1, P(u, -half(u) * 0.6, -5), P(u, half(u) * 0.6, -5))
    # thwarts: two planks across
    for u in (-20, 14):
        a0, a1 = P(u, -half(u) + 1, -2), P(u, half(u) - 1, -2)
        line(K, 3, a0, a1)
        line(T[4], 1, (a0[0], a0[1] - 1), (a1[0], a1[1] - 1))
        line(T[5], 1, (a0[0], a0[1] - 2), (a1[0], a1[1] - 2))
    # gunwale: lit near edge (left), lighter wood
    line(T[5], 1, *[(a, b - 1) for a, b in left])
    line(T[3], 1, *right)
    line(T[4], 1, *[(a, b) for a, b in right])
    # oarlocks and two oars shipped inboard, blades out over the stern and bow
    for u in (-20, 14):
        pl = P(u, half(u), 1)
        box(I[2], pl[0] - 1, pl[1] - 3, pl[0] + 1, pl[1])
        dot(I[5], pl[0] - 1, pl[1] - 3)
    for sgn, (u0, u1) in ((1, (-50, 38)), (-1, (-36, 50))):
        a0 = P(u0, sgn * half(u0) * 0.2, -2)
        a1 = P(u1, sgn * (half(u1) + 2) * 0.1 + sgn * 11, 6)
        line(K, 3, a0, a1)
        line(T[4], 1, (a0[0], a0[1] - 1), (a1[0], a1[1] - 1))
        b0 = P(u1 - 2, sgn * 11, 6)
        b1 = P(u1 + 17, sgn * 11, 6)
        poly(K, (b0[0] - 3, b0[1] - 2), (b1[0] + 1, b1[1] - 4), (b1[0] + 3, b1[1] + 1), (b0[0] - 2, b0[1] + 3))
        poly(T[3], (b0[0] - 2, b0[1] - 1), (b1[0], b1[1] - 3), (b1[0] + 1, b1[1]), (b0[0] - 1, b0[1] + 2))
        line(T[5], 1, (b0[0] - 2, b0[1] - 1), (b1[0], b1[1] - 3))
    # a small iron ring at the bow, a coil of line, a bailer
    br = P(Lh - 5, 0, 1)
    oval(K, br[0], br[1], 3, 3)
    oval(I[4], br[0], br[1], 2, 2)
    oval(T[0], br[0], br[1], 1, 1)
    cl = P(Lh - 26, 0, -2)
    for j in range(3):
        oval(HEMP[1], cl[0], cl[1] - j, 5 - j, 2)
        oval(HEMP[2], cl[0] - 1, cl[1] - j - 1, 2, 1)
    # a hanging lantern on a short pole at the stern: unlit, cold
    st = P(-Lh + 5, 0, 1)
    line(K, 2, st, (st[0], st[1] - 15))
    box(I[1], st[0] - 3, st[1] - 24, st[0] + 3, st[1] - 14)
    box(I[3], st[0] - 2, st[1] - 22, st[0] + 2, st[1] - 16)
    return im


def make_boat():
    sheet = Image.new("RGBA", (BTW * 4, BTH))
    for k in range(4):
        sheet.alpha_composite(boat_frame(k), (k * BTW, 0))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_boat", sheet)


# ---------------------------------------------------------------------- ship
SHW, SHH = 288, 176


def ship_frame(k):
    """The king's ship, far off in the weather. A navy silhouette fading into mist at the
    waterline. Three stern lanterns burn: the glow breathes between frames."""
    global im, d
    begin(SHW, SHH, 960)
    ink = "1a2438"
    lit = "27354c"
    far = "202c42"
    # hull: long, high stern at the right
    hull = [(26, 116), (44, 126), (96, 132), (200, 130), (236, 122), (250, 104), (250, 80), (238, 76), (232, 90), (200, 100), (60, 104), (34, 108)]
    poly(ink, *hull)
    # stern castle with a balcony and a stern rail
    poly(ink, (206, 100), (206, 70), (252, 70), (252, 104))
    poly(lit, (206, 70), (252, 70), (252, 74), (206, 74))
    for x in range(208, 252, 4):
        line(ink, 1, (x, 62), (x, 70))
    line(lit, 1, (208, 62), (250, 62))
    # a plank line along the hull, a gunwale, gun ports in a row
    line(lit, 1, (34, 108), (60, 104), (200, 100), (232, 90))
    for x in range(70, 196, 14):
        box("0f1624", x, 112, x + 3, 115)
    # masts, furled yards, and rigging
    for mx, top in ((78, 20), (132, 8), (186, 24)):
        line(ink, 3, (mx, 104), (mx, top))
        line(lit, 1, (mx - 1, 104), (mx - 1, top))
        for yy, wy in ((top + 10, 22), (top + 32, 28), (top + 54, 24)):
            line(ink, 2, (mx - wy // 2, yy), (mx + wy // 2, yy))
            # furled sail bundled on the yard
            box(far, mx - wy // 2 + 2, yy + 1, mx + wy // 2 - 2, yy + 3)
    line(ink, 3, (30, 112), (4, 96))  # bowsprit
    for mx, top in ((78, 20), (132, 8), (186, 24)):
        line(far, 1, (mx, top + 2), (mx + 30, 104))
        line(far, 1, (mx, top + 2), (mx - 28, 104))
    line(far, 1, (4, 96), (78, 24))
    line(far, 1, (186, 28), (250, 72))
    # a plum and bronze pennant on the main, just two pixels of colour
    poly(PLM[1], (132, 8), (146, 10), (132, 13))
    dot(BRZ[2], 140, 10)
    # three lanterns on the stern rail
    for i, lx in enumerate((214, 229, 244)):
        ly = 82
        glow = 2 + ((k + i) % 2)
        for rr_ in range(glow + 2, 0, -1):
            a = [50, 90, 150, 200][min(3, glow + 1 - rr_ + 1 if rr_ <= glow + 1 else 0)] if rr_ <= glow + 1 else 0
            for ang in range(0, 360, 20):
                x, y = lx + rr_ * cos(radians(ang)), ly + rr_ * sin(radians(ang))
                if 0 <= x < SHW and 0 <= y < SHH:
                    c = im.getpixel((px(x), px(y)))
                    put(px(x), px(y), LAMP[1], 60 if rr_ > glow else 120)
        box(K, lx - 2, ly - 3, lx + 2, ly + 3)
        box(LAMP[1], lx - 1, ly - 2, lx + 1, ly + 2)
        box(LAMP[3], lx, ly - 1, lx, ly + 1)
        dot(LAMP[4], lx, ly)
        line(I[1], 1, (lx, ly - 4), (lx, ly - 7))
    # mist: dither the lower hull into the sea and add a soft vapour band
    for y in range(96, SHH):
        for x in range(SHW):
            p_ = im.getpixel((x, y))
            fade = (y - 112) / 22
            if p_[3] and fade > 0 and hf(x, y, 33) < fade:
                im.putpixel((x, y), (0, 0, 0, 0))
    for y in range(116, 142):
        for x in range(10, 270):
            t = 1 - abs(y - 128) / 14
            if t > 0 and hf(x, y, 44 + k) < 0.35 * t and (x + y) % 2 == 0:
                put(x, y, "5b6f8a", 130)
    # waterline reflection of the lanterns, a broken warm streak
    for i, lx in enumerate((214, 229, 244)):
        for j in range(8):
            if hf(i, j, 5 + k) > 0.3:
                put(lx + (1 if j % 2 else -1) * (j // 3), 138 + j * 2, LAMP[1], 150 - j * 14)
    return im


def make_ship():
    sheet = Image.new("RGBA", (SHW * 2, SHH))
    for k in range(2):
        sheet.alpha_composite(ship_frame(k), (k * SHW, 0))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_ship", sheet)


# ====================================================== loyalist variants
# netter, hookman and guard_sergeant reuse the exact guard body from art/knight.py.
# The base sword cannot be erased from a finished sprite, and the hook pole and the
# sergeant's high guard need a different weapon line, so these three are complete
# 1152x864 sheets on the same 8x6 grid as guard.png (same cell, same feet), not
# transparent overlays. knight.py is read, never modified or imported for writing.
sys.path.insert(0, str(HERE))
import knight as _knight  # noqa: E402  (needs the path line above)

GUARD_PAL = "100e19 251d29 503333 885341 c48049 f2bc68 fff1ab 301531 572158 853485 ba60ab fa9985 e94327 ffa335 fffec9".split()


class Variant:
    """Rebuilds knight.frame with hooks for the weapon, the weapon angle, the hand
    position and extra drawing. The source text is patched in memory only."""

    def __init__(self, weapon=None, angle=None, hand=None, front=None, back=None, finish=None):
        src = inspect.getsource(_knight.frame)
        src = src.replace("if rear: sword()", "if rear: _SW(locals(), sword)")
        src = src.replace("if not rear: sword()", "if not rear: _SW(locals(), sword)")
        src = src.replace("    arm(1,(X+18-round(6*step),Y+36))", "    hand=_HO(locals(), hand)\n    arm(1,(X+18-round(6*step),Y+36))", 1)
        src = src.replace("angle=radians(", "angle=_AN(radians, i, row, rear, slash, step, ", 1)
        head, tail = src.rsplit("    return img", 1)
        src = head + "    _EX(locals())\n    return img" + tail
        self.weapon, self.angle, self.handf, self.front, self.back, self.finish = weapon, angle, hand, front, back, finish

        def _SW(c, orig):
            if not c["rear"] and self.front:
                self.front(c)
            if self.weapon:
                self.weapon(c)
            else:
                orig()

        def _HO(c, hnd):
            return self.handf(c, hnd) if self.handf else hnd

        def _AN(rad, i, row, rear, slash, step, val):
            return rad(self.angle(i, row, rear, slash, step, val) if self.angle else val)

        def _EX(c):
            if c["rear"] and self.back:
                self.back(c)
            if self.finish:
                self.finish(c)

        ns = dict(Image=Image, ImageDraw=ImageDraw, sin=sin, cos=cos, radians=radians, pi=pi, _SW=_SW, _HO=_HO, _AN=_AN, _EX=_EX)
        exec(compile(src, "knight_variant", "exec"), ns)
        self.frame = ns["frame"]

    def sheet(self):
        sheet = Image.new("RGBA", (1152, 864))
        for row in range(6):
            for i in range(8):
                sheet.alpha_composite(self.frame(1, row, i), (144 * i, 144 * row))
        return sheet


def bpoly(c, pts, img_draw, ox=0, oy=0):
    img_draw.polygon([(px(x + ox), px(y + oy)) for x, y in pts], "#" + c)


def rot(u, v, a):
    return u * cos(a) - v * sin(a), u * sin(a) + v * cos(a)


def pole_hook(c, reach=44, thick=4):
    """The hookman's boat-hook: a tarred pole through the hand, an iron socket and a hook."""
    dr, hand_ = c["draw"], c["hand"]
    row, i, rear, slash, step = c["row"], c["i"], c["rear"], c["slash"], c["step"]
    if slash and i in (4, 5, 6):
        reach = 28
    a = HOOK_ANGLE(i, row, rear, slash, step, None)
    a = radians(a)
    hx, hy = hand_

    def at(u, v=0):
        x, y = rot(u, v, a)
        return hx + x, hy + y

    def stroke(col, w, *pts):
        dr.line([(px(x), px(y)) for x, y in pts], "#" + col, w)

    stroke(K, thick + 2, at(-18), at(reach))
    stroke(T[4], thick, at(-18), at(reach))
    stroke(T[5], 1, *[(at(-18)[0] - 1, at(-18)[1] - 1), (at(reach)[0] - 1, at(reach)[1] - 1)])
    stroke(T[2], 1, at(-18, 1.5), at(reach, 1.5))
    # iron band under the hand and the socket and hook at the far end
    for u in (14, 20):
        stroke(I[1], 5, at(u), at(u + 2))
        stroke(I[5], 1, at(u, -1), at(u + 2, -1))
    stroke(K, 6, at(reach - 8), at(reach + 8))
    stroke(I[2], 4, at(reach - 7), at(reach + 7))
    stroke(I[5], 1, at(reach - 7, -1), at(reach + 7, -1))
    hook = [at(reach + 7), at(reach + 12, -1), at(reach + 15, -6), at(reach + 13, -11), at(reach + 8, -13), at(reach + 6, -9)]
    stroke(K, 5, *hook)
    stroke(I[3], 3, *hook)
    stroke(I[6], 1, *[(x - 1, y - 1) for x, y in hook[:4]])
    # a barb at the point
    


def HOOK_ANGLE(i, row, rear, slash, step, val):
    if slash:
        return [-70, -100, -92, -48, 6, 30, 28, 8][i] - (20 if rear else 0)
    return -66 + step * 8 - (18 if rear else 0)


def coil(dr, cx, cy, rx, ry, n=4):
    for k in range(n):
        yy = cy - k * 2
        dr.ellipse((px(cx - rx), px(yy - ry), px(cx + rx), px(yy + ry)), "#" + HEMP[0])
        dr.ellipse((px(cx - rx + 1), px(yy - ry + 1), px(cx + rx - 1), px(yy + ry - 1)), "#" + (HEMP[2] if k % 2 else HEMP[1]))
    dr.ellipse((px(cx - rx + 2), px(cy - 2 * (n - 1) - ry + 2), px(cx + rx - 2), px(cy - 2 * (n - 1) + ry - 2)), "#" + HEMP[0])
    dr.point((px(cx - 2), px(cy - 2 * (n - 1) - ry + 1)), "#" + HEMP[4])


def netter_front(c):
    """Net bundle in the off hand, a bandolier of lead weights across the chest."""
    dr, X, Y, i, row, step, slash = c["draw"], c["X"], c["Y"], c["i"], c["row"], c["step"], c["slash"]
    # bandolier from the left shoulder to the right hip
    pts = [(X - 14, Y + 29), (X - 2, Y + 36), (X + 8, Y + 46)]
    dr.line([(px(x), px(y)) for x, y in pts], "#" + K, 4)
    dr.line([(px(x), px(y)) for x, y in pts], "#" + T[3], 2)
    for t_ in (0.1, 0.35, 0.6, 0.85):
        x = pts[0][0] + (pts[2][0] - pts[0][0]) * t_
        y = pts[0][1] + (pts[2][1] - pts[0][1]) * t_ + (1 if t_ > 0.5 else 0.5) * 0
        dr.ellipse((px(x - 2), px(y), px(x + 2), px(y + 4)), "#" + K)
        dr.ellipse((px(x - 1), px(y + 1), px(x + 1), px(y + 3)), "#" + I[4])
        dr.point((px(x - 1), px(y + 1)), "#" + I[6])
    # the off hand: a fat bundle of net, thrown in the late frames of the swing
    ox, oy = X + 18 - round(6 * step), Y + 36
    if slash and i >= 4:
        for k in range(4):
            dr.line([(px(ox + 2), px(oy + 2)), (px(ox + 14 + k * 3), px(oy - 8 + k * 4))], "#" + HEMP[2 if k % 2 else 1], 1)
        dr.line([(px(ox + 8), px(oy - 3)), (px(ox + 12), px(oy + 6))], "#" + HEMP[1], 1)
        for k in range(4):
            dr.point((px(ox + 14 + k * 3), px(oy - 8 + k * 4)), "#" + I[5])
    else:
        lift = 4 if (slash and i >= 2) else 0
        cx, cy = ox + 4, oy + 8 - lift
        dr.ellipse((px(cx - 11), px(cy - 8), px(cx + 11), px(cy + 7)), "#" + K)
        dr.ellipse((px(cx - 10), px(cy - 7), px(cx + 10), px(cy + 6)), "#" + HEMP[1])
        dr.ellipse((px(cx - 9), px(cy - 7), px(cx + 5), px(cy + 2)), "#" + HEMP[2])
        for k in range(-8, 9, 4):  # mesh
            dr.line([(px(cx + k), px(cy - 6)), (px(cx + k + 3), px(cy + 5))], "#" + HEMP[0], 1)
        for k in (-4, 0, 4):
            dr.line([(px(cx - 9), px(cy + k)), (px(cx + 9), px(cy + k + 2))], "#" + HEMP[0], 1)
        dr.arc((px(cx - 9), px(cy - 7), px(cx + 4), px(cy + 1)), 190, 280, "#" + HEMP[4], 1)
        for sx_, sy_ in ((-10, 5), (-6, 8), (9, 6)):  # lead weights hanging from the edge
            dr.ellipse((px(cx + sx_ - 2), px(cy + sy_), px(cx + sx_ + 2), px(cy + sy_ + 4)), "#" + K)
            dr.point((px(cx + sx_ - 1), px(cy + sy_ + 1)), "#" + I[5])


def netter_back(c):
    dr, X, Y = c["draw"], c["X"], c["Y"]
    coil(dr, X - 2, Y + 54, 12, 5, 4)
    for dx in (-12, 8):
        dr.ellipse((px(X + dx), px(Y + 56), px(X + dx + 4), px(Y + 60)), "#" + K)
        dr.point((px(X + dx + 1), px(Y + 57)), "#" + I[5])


def netter_finish(c):
    """A rolled net over the near shoulder, with a few cords hanging."""
    dr, X, Y = c["draw"], c["X"], c["Y"]
    if not c["rear"]:
        dr.ellipse((px(X - 28), px(Y + 22), px(X - 14), px(Y + 31)), "#" + K)
        dr.ellipse((px(X - 27), px(Y + 23), px(X - 15), px(Y + 30)), "#" + HEMP[1])
        dr.line([(px(X - 26), px(Y + 24)), (px(X - 17), px(Y + 24))], "#" + HEMP[3], 1)
        for k in (-24, -20, -17):
            dr.line([(px(X + k), px(Y + 23)), (px(X + k - 1), px(Y + 30))], "#" + HEMP[0], 1)
        dr.line([(px(X - 22), px(Y + 31)), (px(X - 23), px(Y + 38))], "#" + HEMP[1], 1)


def sergeant_front(c):
    """Plum sash with a bronze fringe, three bronze chevrons on the pauldron, a gorget chain."""
    dr, X, Y = c["draw"], c["X"], c["Y"]
    pts = [(X - 16, Y + 26), (X - 3, Y + 35), (X + 9, Y + 49)]
    dr.line([(px(x), px(y)) for x, y in pts], "#" + K, 6)
    dr.line([(px(x), px(y)) for x, y in pts], "#" + PLM[1], 4)
    dr.line([(px(x), px(y) - 1) for x, y in pts], "#" + PLM[2], 1)
    for k in range(5):
        x, y = X + 4 + k * 2, Y + 44 + k
        dr.line([(px(x), px(y)), (px(x - 1), px(y + 5 + k % 2))], "#" + BRZ[3], 1)
    for k in range(3):  # chevrons on the near pauldron
        x, y = X - 21, Y + 26 + k * 3
        dr.line([(px(x), px(y)), (px(x + 4), px(y + 3)), (px(x + 8), px(y))], "#" + K, 3)
        dr.line([(px(x), px(y)), (px(x + 4), px(y + 3)), (px(x + 8), px(y))], "#" + BRZ[3], 1)
    for k in range(6):  # gorget chain
        dr.point((px(X - 8 + k * 3), px(Y + 24 + (k % 2))), "#" + BRZ[4])
    dr.line([(px(X - 9), px(Y + 24)), (px(X + 9), px(Y + 24))], "#" + BRZ[2], 1)


def sergeant_back(c):
    dr, X, Y = c["draw"], c["X"], c["Y"]
    pts = [(X - 14, Y + 26), (X, Y + 38), (X + 12, Y + 54)]
    dr.line([(px(x), px(y)) for x, y in pts], "#" + K, 6)
    dr.line([(px(x), px(y)) for x, y in pts], "#" + PLM[1], 4)
    dr.line([(px(x), px(y) - 1) for x, y in pts], "#" + PLM[2], 1)
    for k in range(3):
        x, y = X - 21, Y + 26 + k * 3
        dr.line([(px(x), px(y)), (px(x + 4), px(y + 3)), (px(x + 8), px(y))], "#" + BRZ[3], 1)


def sergeant_finish(c):
    """A bronze and plum crest standing a hand higher than the guard plume."""
    dr, X, Y = c["draw"], c["X"], c["Y"]
    cx, cy = X + 2, Y - 1
    sway = [0, 1, 1, 0, 0, -1, -1, 0][c["i"]]
    pts = [(cx - 7, cy + 1), (cx - 9, cy - 8), (cx - 5 + sway, cy - 17), (cx + 2 + sway, cy - 22), (cx + 8 + sway, cy - 18), (cx + 6, cy - 9), (cx + 8, cy + 1)]
    dr.polygon([(px(x), px(y)) for x, y in pts], "#" + K)
    inner = [(cx - 6, cy), (cx - 7, cy - 7), (cx - 4 + sway, cy - 15), (cx + 2 + sway, cy - 20), (cx + 6 + sway, cy - 16), (cx + 5, cy - 8), (cx + 6, cy)]
    dr.polygon([(px(x), px(y)) for x, y in inner], "#" + PLM[1])
    dr.polygon([(px(x), px(y)) for x, y in inner[:4] + [(cx - 1 + sway, cy - 12), (cx - 3, cy - 4)]], "#" + PLM[2])
    dr.line([(px(cx - 6), px(cy - 1)), (px(cx - 4 + sway), px(cy - 14))], "#" + PLM[3], 1)
    dr.line([(px(cx - 6), px(cy + 1)), (px(cx + 6), px(cy + 1))], "#" + BRZ[3], 2)
    dr.point((px(cx), px(cy + 1)), "#" + BRZ[4])


def sergeant_angle(i, row, rear, slash, step, val):
    if slash:
        return val
    # high guard: blade straight up in front of the face, a little forward
    return -88 + step * 3 - (24 if rear else 0)


def sergeant_hand(c, hnd):
    if c["slash"]:
        return hnd
    X, Y, rear = c["X"], c["Y"], c["rear"]
    return (X + 17, Y + 30 - rear * 3)


def hookman_front(c):
    """A rope bandolier across the chest, a coil over the near shoulder."""
    dr, X, Y = c["draw"], c["X"], c["Y"]
    pts = [(X - 18, Y + 26), (X - 4, Y + 35), (X + 9, Y + 48)]
    for dy, col in ((0, K), (0, HEMP[1])):
        dr.line([(px(x), px(y)) for x, y in pts], "#" + col, 5 if col == K else 3)
    for k in range(5):
        x = pts[0][0] + (pts[2][0] - pts[0][0]) * k / 4
        y = pts[0][1] + (pts[2][1] - pts[0][1]) * k / 4
        dr.point((px(x), px(y) - 1), "#" + HEMP[3])
        dr.point((px(x + 1), px(y + 1)), "#" + HEMP[0])
    coil(dr, X - 15, Y + 29, 6, 3, 3)


def hookman_back(c):
    dr, X, Y = c["draw"], c["X"], c["Y"]
    coil(dr, X, Y + 52, 11, 5, 4)
    dr.line([(px(X - 11), px(Y + 46)), (px(X + 11), px(Y + 40))], "#" + K, 3)
    dr.line([(px(X - 11), px(Y + 45)), (px(X + 11), px(Y + 39))], "#" + HEMP[1], 1)


def hookman_finish(c):
    """Tar-stained oilskin hood hanging at the nape and a sprig of tar on the helm."""
    dr, X, Y = c["draw"], c["X"], c["Y"]
    for k in range(7):
        dr.point((px(X - 6 + k * 3), px(Y + 11 + (k % 2))), "#" + K)


def make_loyalists():
    res = {}
    res["netter"] = Variant(front=netter_front, back=netter_back, finish=netter_finish).sheet()
    res["hookman"] = Variant(weapon=pole_hook, angle=lambda i, row, rear, slash, step, v: HOOK_ANGLE(i, row, rear, slash, step, v), front=hookman_front, back=hookman_back, finish=hookman_finish).sheet()
    res["guard_sergeant"] = Variant(angle=sergeant_angle, hand=sergeant_hand, front=sergeant_front, back=sergeant_back, finish=sergeant_finish).sheet()
    return res


# ======================================================= hand drawn characters
from PIL import ImageFilter  # noqa: E402

SKIN = ["7a4a38", "bf8861", "d9a67c", "f0c79c"]
HAIR = ["1a1420", "2d2230", "46363f", "6a5558"]
OIL = ["4a3118", "8a6224", "b98b32", "dcb55a"]  # tarred oilskin, mustard going to straw
TROU = ["1f2622", "2e382f", "435046", "5f7060"]
BOOT = ["15111c", "241a22", "3a2a2d", "563e39"]
LINEN = ["8c8272", "b6ab94", "d9cfb6", "f1e9d2"]
HEMPR = ["4a3b2c", "7d6a4c", "b09c70", "d8c898"]
STEEL = ["262531", "3b3a47", "56545f", "7a7882"]
STEELB = ["3b3a47", "56545f", "7a7882", "a3a1aa"]
BRONZE = ["503333", "885341", "c48049", "f2bc68"]
PLUM = ["301531", "572158", "853485", "ba60ab"]
TARB = ["1d1520", "2e2028", "44302f", "5e4237"]
WOOD = ["2e2028", "44302f", "5e4237", "7c5a45"]
IRONR = ["14131d", "262531", "3b3a47", "56545f"]


def part(pts, ramp, out=K, tex=0.0, seed=0, rim=True):
    """A bevelled polygon: outline, a lit rim on the upper left, a dark rim on the lower
    right, optional speckle. ramp is (shade, base, light, high) as hex strings."""
    global im, d
    mk = Image.new("L", im.size, 0)
    ImageDraw.Draw(mk).polygon([(px(x), px(y)) for x, y in pts], 255)
    mp = mk.load()
    w, h = im.size
    if out:
        edge = mk.filter(ImageFilter.MaxFilter(3))
        ep = edge.load()
        for y in range(h):
            for x in range(w):
                if ep[x, y] and not mp[x, y]:
                    im.putpixel((x, y), rgb(out))
    for y in range(h):
        for x in range(w):
            if not mp[x, y]:
                continue
            up = y == 0 or not mp[x, y - 1]
            lf = x == 0 or not mp[x - 1, y]
            dn = y == h - 1 or not mp[x, y + 1]
            rt = x == w - 1 or not mp[x + 1, y]
            if rim and (up or lf) and not (dn and rt):
                c = ramp[3] if (up and lf) or hf(x, y, seed) > 0.8 else ramp[2]
            elif rim and (dn or rt):
                c = ramp[0]
            else:
                c = ramp[1]
                if tex and hf(x, y, seed + 5) < tex:
                    c = ramp[0] if hf(x, y, seed + 6) > 0.5 else ramp[2]
            im.putpixel((x, y), rgb(c))


def seg(x0, y0, x1, y1, w0, w1=None):
    """A tapered limb as a polygon."""
    w1 = w0 if w1 is None else w1
    dx, dy = x1 - x0, y1 - y0
    n = sqrt(dx * dx + dy * dy) or 1
    nx, ny = -dy / n, dx / n
    return [(x0 + nx * w0 / 2, y0 + ny * w0 / 2), (x1 + nx * w1 / 2, y1 + ny * w1 / 2), (x1 - nx * w1 / 2, y1 - ny * w1 / 2), (x0 - nx * w0 / 2, y0 - ny * w0 / 2)]


def hand_px(x, y, short=True, back=False):
    """A bare hand about 6x5 px. Her left hand has the little finger short at the joint."""
    part([(x - 3, y - 2), (x + 3, y - 2), (x + 3, y + 3), (x - 3, y + 3)], SKIN, out=K, rim=True)
    for k in range(4):
        fx = x - 3 + k * 2
        ln = 3 if not (short and k == 3) else 1
        dot(SKIN[2], fx, y + 3) if ln >= 1 else None
        if ln >= 3:
            dot(SKIN[1], fx, y + 4)


def ilse_frame(row, i):
    """row 0..2 front (idle, walk, rowing), 3..5 the same seen from behind."""
    global im, d
    back = row >= 3
    kind = row % 3
    begin(144, 144, 1000 + row * 8 + i)
    ph = i * pi / 4
    bob = round(sin(ph)) if kind == 0 else round(2 * abs(sin(ph))) if kind == 1 else 0
    sw = sin(ph) if kind == 1 else 0
    X, FY = 72, 110
    seated = kind == 2
    # --- legs
    if not seated:
        for s, far in ((-1, True), (1, False)):
            stride = round(8 * sw * s)
            lift = round(max(0, -s * cos(ph)) * 6) if kind == 1 else 0
            fx, fy = X + s * 7 + stride, FY - lift
            hx, hy = X + s * 6, 94 + bob
            part(seg(hx, hy, fx, fy - 10, 10, 9), TROU, tex=0.05, seed=7)
            # tall tar boot, turned-down cuff, toe pointing right
            part([(fx - 5, fy - 17), (fx + 4, fy - 17), (fx + 4, fy - 5), (fx + 10, fy - 3), (fx + 10, fy + 1), (fx - 5, fy + 1)], BOOT)
            part([(fx - 6, fy - 19), (fx + 5, fy - 19), (fx + 5, fy - 14), (fx - 6, fy - 14)], TARB)
            dot(BOOT[3], fx - 4, fy - 18)
    else:
        # seated: thighs forward, shins down
        for s, far in ((-1, True), (1, False)):
            kx, ky = 94 + s * 3, 90 + s * 2
            part(seg(66, 96, kx, ky, 11, 10), TROU, tex=0.05, seed=9)
            part(seg(kx, ky, kx + 3, 106, 9, 9), TROU)
            part([(kx - 4, 101), (kx + 6, 101), (kx + 6, 108), (kx + 12, 110), (kx + 12, 113), (kx - 4, 113)], BOOT)
    # --- arms drawn before the torso when behind
    swing = round(6 * sw)
    # --- torso: oilskin coat, belted with rope, open at the front
    t0 = 73 + bob
    lean = 0
    if seated:
        lean = [-3, -5, -6, -4, 2, 5, 3, 0][i]
    coat = [(56 + lean, t0), (89 + lean, t0), (92 + lean * 0.5, 97 + bob), (50 + lean * 0.5, 100 + bob)]
    # hood bundle rolled on the shoulders, behind the head
    part([(56 + lean, t0 - 3), (74 + lean, t0 - 5), (86 + lean, t0 - 2), (88 + lean, t0 + 4), (54 + lean, t0 + 5)], OIL, tex=0.025, seed=3)
    # skirt of the coat
    sk = [(51 + lean * 0.5, 94 + bob), (92 + lean * 0.5, 94 + bob), (95 + lean * 0.3, 104), (88, 106 - (1 if i % 2 else 0)), (74, 105), (60, 106), (47, 104)]
    if not seated:
        part(sk, OIL, tex=0.03, seed=11)
    else:
        part([(51, 92), (86, 90), (89, 100), (50, 101)], OIL, tex=0.03, seed=11)
    part(coat, OIL, tex=0.025, seed=13)
    if not back:
        # open front: linen shirt and the laced yoke
        part([(70 + lean, t0 + 1), (80 + lean, t0 + 1), (82 + lean * 0.7, 96 + bob), (70 + lean * 0.7, 98 + bob)], LINEN, out=OIL[0], rim=False)
        for k in range(0, 18, 4):
            dot(HEMPR[1], 75 + lean * 0.8, t0 + 4 + k)
        line(OIL[0], 1, (69 + lean, t0 + 2), (69 + lean * 0.7, 98 + bob))
        line(OIL[3], 1, (82 + lean, t0 + 2), (83 + lean * 0.7, 98 + bob))
        dot(OIL[3], 62 + lean, t0 + 3)
    else:
        for k in range(5):  # seams down the back, and a net bag
            line(OIL[0], 1, (66 + k * 5 + lean, t0 + 4), (65 + k * 5 + lean * 0.7, 94 + bob))
        part([(60 + lean, t0 + 8), (82 + lean, t0 + 8), (84 + lean, t0 + 26), (58 + lean, t0 + 26)], HEMPR, tex=0.15, seed=19)
        for k in range(0, 20, 4):
            line(HEMPR[0], 1, (59 + lean, t0 + 9 + k), (83 + lean, t0 + 12 + k))
    # rope belt with a knot and a gutting knife
    part([(52 + lean * 0.5, 91 + bob), (91 + lean * 0.5, 91 + bob), (92 + lean * 0.5, 95 + bob), (51 + lean * 0.5, 95 + bob)], HEMPR, tex=0.2, seed=17)
    if not back:
        part([(80, 89 + bob), (86, 89 + bob), (86, 97 + bob), (80, 97 + bob)], HEMPR)
        part([(84, 94 + bob), (88, 94 + bob), (88, 105 + bob), (84, 105 + bob)], HEMPR)
        dot(IRONR[3], 87, 99 + bob)
    # --- arms
    near_hand = (88 + swing + lean, 94 + bob)
    far_hand = (56 - swing + lean, 92 + bob)
    if seated:
        # both hands on the oar handles, pulled in and pushed out through the stroke
        reach = [14, 10, 4, -2, -4, 0, 8, 14][i]
        near_hand = (82 + reach, 82 + reach // 3 + bob)
        far_hand = (76 + reach, 85 + reach // 3 + bob)
    elif kind == 0:
        far_hand = (57, 92 + bob + (1 if i % 4 == 2 else 0))
        near_hand = (88, 96 + bob)
    shoulder_n = (86 + lean, t0 + 5)
    shoulder_f = (60 + lean, t0 + 5)
    # far arm
    ea = (shoulder_f[0] - 4, (shoulder_f[1] + far_hand[1]) / 2 + 2)
    part(seg(shoulder_f[0], shoulder_f[1], ea[0], ea[1], 10, 9), OIL, tex=0.03, seed=21)
    part(seg(ea[0], ea[1], far_hand[0], far_hand[1] - 2, 9, 8), OIL, tex=0.03, seed=22)
    hand_px(far_hand[0], far_hand[1], short=False)
    # near arm: sleeve rolled to the elbow, forearm bare, the left hand with a short finger
    en = ((shoulder_n[0] + near_hand[0]) / 2 + 3, (shoulder_n[1] + near_hand[1]) / 2 + 1)
    part(seg(shoulder_n[0], shoulder_n[1], en[0], en[1], 11, 10), OIL, tex=0.03, seed=23)
    part(seg(en[0], en[1], near_hand[0], near_hand[1] - 2, 8, 7), SKIN)
    part([(en[0] - 5, en[1] - 4), (en[0] + 5, en[1] - 4), (en[0] + 5, en[1] + 2), (en[0] - 5, en[1] + 2)], OIL, tex=0.03, seed=24)
    hand_px(near_hand[0], near_hand[1], short=True)
    # rowing: oars through the hands, a coil of line over the idle shoulder
    if not seated and kind == 0 and not back:
        for k in range(3):
            part([(86 + k, t0 - 4 + k * 4), (94, t0 - 6 + k * 4), (99 - k, t0 - 3 + k * 4), (98 - k, t0 + 1 + k * 4), (90, t0 + 3 + k * 4), (85 + k, t0 + k * 4)], HEMPR, tex=0.03, seed=31 + k)
        dot(HEMPR[3], 90, t0 - 3)
    # --- head
    hx, hy = 73 + lean * 0.6, 60 + bob - (2 if seated else 0)
    # neck and collar
    part([(hx - 4, hy + 8), (hx + 4, hy + 8), (hx + 5, hy + 15), (hx - 5, hy + 15)], SKIN)
    part([(hx - 10, hy + 12), (hx + 10, hy + 12), (hx + 12, hy + 17), (hx - 12, hy + 17)], OIL, tex=0.025, seed=41)
    face = [(hx - 10, hy - 2), (hx - 8, hy - 9), (hx + 1, hy - 12), (hx + 9, hy - 9), (hx + 11, hy - 1), (hx + 10, hy + 7), (hx + 4, hy + 12), (hx - 3, hy + 12), (hx - 9, hy + 8)]
    if not back:
        part(face, SKIN)
        # hair swept back from a high forehead, dark with a grey streak, cut at the jaw
        part([(hx - 12, hy + 2), (hx - 11, hy - 8), (hx - 4, hy - 14), (hx + 6, hy - 13), (hx + 11, hy - 8), (hx + 9, hy - 6), (hx + 3, hy - 9), (hx - 4, hy - 6), (hx - 8, hy + 2), (hx - 8, hy + 9), (hx - 12, hy + 8)], HAIR)
        for k in range(5):
            dot("8d8f98" if k % 2 else "6b6e78", hx - 7 + k, hy - 11 + k // 2)
        # brows, then eyes two pixels tall with a catch-light, crow's feet, a lit cheekbone
        line(HAIR[1], 1, (hx - 7, hy - 5), (hx - 2, hy - 5))
        line(HAIR[1], 1, (hx + 2, hy - 5), (hx + 8, hy - 5))
        box(K, hx - 5, hy - 3, hx - 4, hy - 1)
        box(K, hx + 4, hy - 3, hx + 5, hy - 1)
        dot(LINEN[3], hx - 5, hy - 3)
        dot(LINEN[3], hx + 4, hy - 3)
        dot(SKIN[0], hx - 8, hy - 1)
        dot(SKIN[0], hx + 8, hy)
        dot(SKIN[1], hx, hy + 2)  # nose
        dot(SKIN[0], hx + 1, hy + 3)
        dot(SKIN[3], hx - 6, hy + 3)
        dot(SKIN[3], hx - 5, hy + 4)
        dot(SKIN[1], hx + 6, hy + 4)
        dot(IRONR[3], hx - 10, hy + 4)  # a small ring in the ear
        line(SKIN[0], 1, (hx - 2, hy + 7), (hx + 4, hy + 7))  # mouth, set
        dot(SKIN[3], hx - 6, hy + 4)  # a lit cheekbone
        dot(SKIN[3], hx - 5, hy + 5)
        dot(IRONR[3], hx - 10, hy + 4)  # a small ring in the ear
    else:
        part(face, HAIR)
        part([(hx - 12, hy - 2), (hx - 5, hy - 13), (hx + 7, hy - 13), (hx + 12, hy - 4), (hx + 10, hy + 9), (hx - 10, hy + 9)], HAIR, tex=0.03, seed=43)
        for k in range(6):
            dot("8d8f98", hx - 3 + k, hy - 11 + (k % 2))
        # a short knot of hair held with a cord
        part([(hx - 5, hy + 1), (hx + 4, hy + 1), (hx + 4, hy + 8), (hx - 5, hy + 8)], HAIR)
        line(HEMPR[2], 1, (hx - 5, hy + 3), (hx + 4, hy + 3))
    # --- oars when rowing, drawn over the figure
    if seated:
        ph2 = ph
        lockn = (86, 100)
        for s, (lx, ly, ox, oy) in ((1, (86, 98, 0.9, 0.45)), (-1, (58, 82, -0.9, -0.45))):
            pass
        for s in (1, -1):
            lx, ly = 72 + s * 24, 94 - s * 10 + 0
            dxb, dyb = s * 1.0, -s * 0.5
            sweep = [24, 12, -4, -18, -24, -8, 10, 22][i]
            handle = near_hand if s == 1 else far_hand
            tipx = lx + dxb * 20 + sweep * 0.42
            tipy = ly + dyb * 20 + sweep * 0.21
            hx_, hy_ = handle
            line(K, 4, (hx_, hy_), (tipx, tipy))
            line(WOOD[2], 2, (hx_, hy_), (tipx, tipy))
            line(WOOD[3], 1, (hx_ - 1, hy_ - 1), (tipx - 1, tipy - 1))
            bx, by = tipx, tipy
            bl = [(bx - 3, by - 3), (bx + 9 * s - 2, by + 3 * -s), (bx + 9 * s + 2, by + 3 * -s + 3), (bx + 1, by + 5)]
            part([(bx - 4 * s, by - 3), (bx + 10 * s, by - 3 - 5 * s * 0.5), (bx + 10 * s, by + 2), (bx - 4 * s, by + 5)] if False else seg(bx, by, bx + 8 * s, by - 4 * s, 6, 5), WOOD)
            if 2 <= i <= 5:
                for k in range(8):
                    dot(W[6] if k % 2 else W[7], bx + 6 * s + r(-7, 7), by - 3 * s + 5 + r(-1, 2))
            else:
                dot(W[7], bx + 6 * s, by - 3 * s + 6)
    return im


def make_ilse():
    global im, d
    sheet = Image.new("RGBA", (1152, 864))
    for row in range(6):
        for i in range(8):
            sheet.alpha_composite(ilse_frame(row, i), (144 * i, 144 * row))
    save("ilse", sheet)
    # dialogue portrait: the same crop scene.portrait takes from an idle sheet, by eye the head
    # and shoulders. Kept as its own 48x48 PNG so the caller can use either.
    port = sheet.crop((49, 43, 97, 91))
    im = port
    d = ImageDraw.Draw(im)
    save("ilse_portrait", port)
    return sheet


# --------------------------------------------------------------- the Lockkeeper
BEARD = ["2e282c", "5b5256", "8a8284", "b9b3ae"]
RUST = ["3d1f22", "5d2d28", "8a4a2f", "b36a38"]
LKW, LKH = 144, 144
LK_ROWS = 9  # 0 idle, 1 walk, 2 hook thrust, 3-5 the same from behind, 6 net throw, 7 net throw from behind, 8 sitting beaten


def keys_ring(x, y, ph):
    """The keeper's ring of lock keys. It swings against the belt."""
    sway = round(2 * sin(ph))
    oval(K, x, y, 4, 4)
    oval(STEEL[3], x, y, 3, 3)
    oval(K, x, y, 1, 1)
    for n, (dx, ln) in enumerate(((-4, 9), (0, 11), (4, 8))):
        kx = x + dx + (sway if n != 1 else -sway // 2)
        line(K, 3, (x + dx * 0.5, y + 3), (kx, y + 3 + ln))
        line(STEEL[2] if n != 1 else BRONZE[2], 1, (x + dx * 0.5, y + 3), (kx, y + 3 + ln))
        box(K, kx - 2, y + 3 + ln - 1, kx + 2, y + 3 + ln + 3)
        box(STEEL[3] if n != 1 else BRONZE[3], kx - 1, y + 3 + ln, kx + 1, y + 3 + ln + 2)


def sluice_shield(x, y, bob, wob=0):
    """The shield is a lock paddle: oak planks, iron bands, a lifting slot and a rusted ring."""
    top = [(x - 1, y - 40 + bob), (x + 21, y - 45 + bob + wob)]
    bot = [(x - 1, y + 4 + bob), (x + 21, y - 1 + bob + wob)]
    pts = [top[0], top[1], bot[1], bot[0]]
    part(pts, WOOD, tex=0.12, seed=51)
    # planks
    for k in range(1, 5):
        t = k / 5
        a = (top[0][0] + (top[1][0] - top[0][0]) * t, top[0][1] + (top[1][1] - top[0][1]) * t)
        b = (bot[0][0] + (bot[1][0] - bot[0][0]) * t, bot[0][1] + (bot[1][1] - bot[0][1]) * t)
        line(WOOD[0], 1, a, b)
        line(WOOD[3], 1, (a[0] - 1, a[1] + 1), (b[0] - 1, b[1] - 1)) if k % 2 else None
    # three iron bands
    for t0 in (0.12, 0.5, 0.86):
        a = (top[0][0], top[0][1] + (bot[0][1] - top[0][1]) * t0)
        b = (top[1][0], top[1][1] + (bot[1][1] - top[1][1]) * t0)
        line(K, 5, a, b)
        line(IRONR[3], 3, a, b)
        line(STEEL[3], 1, (a[0], a[1] - 1), (b[0], b[1] - 1))
        for t in (0.15, 0.5, 0.85):
            dot(STEELB[3], a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    # the lifting slot near the top: a dark gap with a lit lower edge
    sa = (top[0][0] + 5, top[0][1] + 8)
    part([(sa[0], sa[1]), (sa[0] + 11, sa[1] - 2), (sa[0] + 11, sa[1] + 3), (sa[0], sa[1] + 5)], ["0b0a12", "0b0a12", "0b0a12", "0b0a12"], out=K, rim=False)
    # algae and wet darkness along the foot, rust bleed from the rings
    for k in range(22):
        dot(ALG[1 + k % 3], x + (k * 7) % 21, y - 1 + bob + (k % 4) - 3 + (wob * (k % 21)) // 21)
    for k in range(7):
        dot(RUST[2], x + 8 + k % 3, y - 20 + bob + k * 2)
    # the rusted ring handle in the middle band
    oval(K, x + 10, y - 18 + bob + wob // 2, 4, 4)
    oval(RUST[2], x + 10, y - 18 + bob + wob // 2, 3, 3)
    oval(WOOD[1], x + 10, y - 18 + bob + wob // 2, 1, 1)
    dot(RUST[3], x + 8, y - 20 + bob + wob // 2)


def hook_pole_lk(hx, hy, ang, reach=60, back=22):
    a = radians(ang)

    def at(u, v=0):
        x, y = rot(u, v, a)
        return hx + x, hy + y

    line(K, 6, at(-back), at(reach))
    line(WOOD[2], 4, at(-back), at(reach))
    line(WOOD[3], 1, *[(at(-back)[0] - 1, at(-back)[1] - 1), (at(reach)[0] - 1, at(reach)[1] - 1)])
    line(WOOD[0], 1, at(-back, 1.5), at(reach, 1.5))
    for u in (12, 18):  # iron grip bands
        line(K, 6, at(u), at(u + 2))
        line(IRONR[3], 4, at(u), at(u + 2))
    line(K, 8, at(reach - 9), at(reach + 7))
    line(STEEL[2], 6, at(reach - 8), at(reach + 6))
    line(STEELB[3], 1, at(reach - 8, -2), at(reach + 6, -2))
    hook = [at(reach + 6), at(reach + 13, -1), at(reach + 18, -7), at(reach + 15, -14), at(reach + 8, -16), at(reach + 5, -11)]
    line(K, 6, *hook)
    line(STEEL[3], 4, *hook)
    line(STEELB[3], 1, *[(x - 1, y - 1) for x, y in hook[:4]])
    # a rusty barb on the inner curve
    line(K, 3, at(reach + 5, -11), at(reach + 1, -12))
    line(RUST[2], 1, at(reach + 5, -11), at(reach + 2, -12))
    return at


def lk_kettle_hat(hx, hy, back=False, tilt=0):
    """Kettle hat of dull iron with a rolled plum cockade."""
    part([(hx - 20, hy - 1 + tilt), (hx - 12, hy - 4), (hx + 14, hy - 4), (hx + 22, hy - 1 - tilt), (hx + 16, hy + 3), (hx - 14, hy + 3)], STEEL, tex=0.08, seed=61)
    part([(hx - 11, hy - 3), (hx - 9, hy - 14), (hx - 2, hy - 19), (hx + 6, hy - 18), (hx + 11, hy - 12), (hx + 12, hy - 3)], STEEL, tex=0.08, seed=62)
    line(STEELB[3], 1, (hx - 17, hy - 1), (hx - 11, hy - 3))
    line(STEELB[3], 1, (hx - 9, hy - 13), (hx - 2, hy - 18), (hx + 4, hy - 17))
    for k in range(7):
        dot(RUST[1 + k % 2], hx - 6 + k * 3, hy - 4 + k % 2)
    if not back:
        part([(hx - 15, hy - 11), (hx - 9, hy - 14), (hx - 8, hy - 7), (hx - 14, hy - 5)], PLUM)
        dot(BRONZE[3], hx - 12, hy - 10)


def lk_face(hx, hy, expr=0):
    """Grizzled face under the brim. expr 1: eyes shut, head down."""
    part([(hx - 10, hy - 2), (hx - 8, hy - 8), (hx + 7, hy - 8), (hx + 10, hy - 2), (hx + 9, hy + 7), (hx + 3, hy + 12), (hx - 4, hy + 12), (hx - 8, hy + 7)], SKIN)
    if expr == 0:
        box(K, hx - 6, hy - 3, hx - 3, hy - 2)
        box(K, hx + 3, hy - 3, hx + 6, hy - 2)
        dot(LINEN[3], hx - 5, hy - 3)
        dot(LINEN[3], hx + 4, hy - 3)
    else:
        line(K, 1, (hx - 6, hy - 2), (hx - 3, hy - 2))
        line(K, 1, (hx + 3, hy - 2), (hx + 6, hy - 2))
    line(SKIN[0], 1, (hx - 7, hy - 5), (hx - 2, hy - 4))  # heavy brow
    line(SKIN[0], 1, (hx + 2, hy - 4), (hx + 7, hy - 5))
    dot(SKIN[3], hx - 1, hy - 1)
    dot(SKIN[2], hx, hy)
    dot(SKIN[0], hx + 1, hy + 1)
    dot(SKIN[0], hx - 9, hy)
    dot(SKIN[0], hx + 9, hy + 1)
    # a grizzled beard clipped square, a grey moustache over a set mouth
    part([(hx - 9, hy + 4), (hx - 4, hy + 3), (hx + 4, hy + 3), (hx + 9, hy + 4), (hx + 8, hy + 10), (hx + 4, hy + 15), (hx - 4, hy + 15), (hx - 8, hy + 10)], BEARD, tex=0.07, seed=71)
    line(BEARD[3], 1, (hx - 7, hy + 5), (hx - 2, hy + 4))
    line(BEARD[3], 1, (hx + 2, hy + 4), (hx + 7, hy + 5))
    line(BEARD[0], 1, (hx - 3, hy + 7), (hx + 3, hy + 7))
    for k in range(3):
        dot(BEARD[3], hx - 5 + k * 4, hy + 11 + k % 2)


def lk_figure(row, i):
    """Main body for the idle, walk, thrust and net rows. Returns nothing, draws on im."""
    global im, d
    kind = row % 3 if row < 6 else (3 if row == 6 else 4)
    rear = row in (3, 4, 5, 7)
    ph = i * pi / 4
    step = sin(ph) if kind == 1 else 0
    thr = kind == 2
    net = kind in (3, 4)
    lean = [0, -3, -2, 3, 6, 5, 3, 1][i] if thr else [0, -2, -3, -1, 4, 6, 3, 1][i] if net else (3 if kind == 1 else 0)
    bob = round(3 * cos(ph * 2)) if kind == 1 else [0, 2, -2, -1, 3, 4, 2, 1][i] if (thr or net) else round(sin(ph))
    X, Y = 72 + lean, 42 + bob
    # --- cape behind, short and plum
    h = 36 + round(3 * cos(ph)) - (12 if kind == 1 else 0) + (6 if rear else 0)
    tail = -40 + round(3 * sin(ph)) - (12 if kind == 1 else 0)
    cape = [(X - 4, Y + 22), (X - 20, Y + 24), (X + tail * 0.4, Y + h * 0.8), (X + tail * 0.6, Y + h + 4), (X - 8, Y + h - 2), (X + 6, Y + h + 5), (X + 18, Y + h - 4), (X + 22, Y + 24)]
    if not rear or True:
        part(cape, PLUM, tex=0.1, seed=81)
    # --- legs: greaves and square toes, one behind the other
    for s in (-1, 1):
        stride = s * step
        dx = round(11 * stride)
        lift = round(max(0, -s * cos(ph)) * 8) if kind == 1 else 0
        fx, fy = 72 + s * 8 + dx, 110 - (3 if rear else 0) - s * 2 - lift
        hxx, hyy = X + s * 7, Y + 44
        part(seg(hxx, hyy, fx, fy - 12, 12, 11), TARB, tex=0.08, seed=91)
        part([(fx - 7, fy - 17), (fx + 6, fy - 17), (fx + 6, fy - 5), (fx + 12, fy - 3), (fx + 12, fy + 1), (fx - 7, fy + 1)], BOOT)
        part([(fx - 8, fy - 20), (fx + 7, fy - 20), (fx + 7, fy - 12), (fx - 8, fy - 12)], STEEL)
        dot(STEELB[3], fx - 6, fy - 19)
        dot(RUST[2], fx + 3, fy - 14)
    # --- torso: apron of tarred leather, breastplate in Guard bronze
    part([(X - 18, Y + 42), (X + 18, Y + 42), (X + 21, Y + 56), (X + 12, Y + 60), (X + 4, Y + 57), (X - 4, Y + 60), (X - 12, Y + 57), (X - 21, Y + 56)], TARB, tex=0.1, seed=101)
    part([(X - 17, Y + 22), (X + 17, Y + 22), (X + 19, Y + 44), (X - 19, Y + 44)], BRONZE, tex=0.04, seed=103)
    if not rear:
        # a small crown cut in the plate, plum-lined; riveted edge
        for k in range(5):
            line(BRONZE[0], 1, (X - 6 + k * 3, Y + 28 - (3 if k % 2 == 0 else 0)), (X - 6 + k * 3, Y + 32))
        line(BRONZE[0], 1, (X - 6, Y + 32), (X + 6, Y + 32))
        for x_ in (-14, 14):
            dot(BRONZE[3], X + x_, Y + 25)
            dot(BRONZE[3], X + x_, Y + 41)
        line(BRONZE[2], 1, (X - 16, Y + 23), (X + 16, Y + 23))
    else:
        line(BRONZE[0], 1, (X, Y + 23), (X, Y + 43))
        part([(X - 14, Y + 28), (X + 14, Y + 28), (X + 15, Y + 40), (X - 15, Y + 40)], TARB, tex=0.2, seed=105)
    # belt, and the key ring hung on it
    part([(X - 20, Y + 43), (X + 20, Y + 43), (X + 20, Y + 48), (X - 20, Y + 48)], WOOD, tex=0.1, seed=107)
    box(BRONZE[3], X + 1, Y + 43, X + 6, Y + 48)
    box(K, X + 2, Y + 44, X + 5, Y + 47)
    # shoulders: one great pauldron in bronze on the near side, a plain one on the far
    part([(X - 25, Y + 28), (X - 20, Y + 18), (X - 9, Y + 16), (X - 7, Y + 26)], BRONZE, tex=0.04, seed=111)
    part([(X + 7, Y + 26), (X + 9, Y + 16), (X + 20, Y + 18), (X + 26, Y + 28), (X + 22, Y + 33), (X + 10, Y + 33)], BRONZE, tex=0.04, seed=113)
    for k in range(3):
        dot(BRONZE[3], X + 12 + k * 5, Y + 20 + k)
    # plum sash
    if not rear:
        part([(X - 14, Y + 22), (X - 7, Y + 22), (X + 18, Y + 46), (X + 11, Y + 48)], PLUM)
    # head with the kettle hat
    hx_, hy_ = X + 1, Y + 7
    part([(hx_ - 5, hy_ + 12), (hx_ + 5, hy_ + 12), (hx_ + 6, hy_ + 20), (hx_ - 6, hy_ + 20)], SKIN)
    if rear:
        part([(hx_ - 9, hy_ - 2), (hx_ + 9, hy_ - 2), (hx_ + 10, hy_ + 9), (hx_ + 6, hy_ + 14), (hx_ - 6, hy_ + 14), (hx_ - 10, hy_ + 9)], BEARD, tex=0.1, seed=121)
        part([(hx_ - 9, hy_ + 11), (hx_ + 9, hy_ + 11), (hx_ + 10, hy_ + 17), (hx_ - 10, hy_ + 17)], TARB, tex=0.15, seed=122)
    else:
        lk_face(hx_, hy_ + 4)
    lk_kettle_hat(hx_, hy_ - 5, back=rear)
    # --- arms and gear
    if kind in (3, 4):
        sh = (X + 19, Y + 25)
        ts = [0, 1, 2, 3, 4, 5, 6, 7][i]
        hnd = [(X + 14, Y + 6), (X + 8, Y + 0), (X + 6, Y - 6), (X + 12, Y - 10), (X + 28, Y - 4), (X + 34, Y + 12), (X + 34, Y + 24), (X + 30, Y + 30)][i]
    else:
        sh = (X + 20, Y + 27)
        if thr:
            hnd = [(X + 22, Y + 43), (X + 14, Y + 38), (X + 12, Y + 34), (X + 22, Y + 40), (X + 22, Y + 45), (X + 24, Y + 47), (X + 23, Y + 47), (X + 22, Y + 46)][i]
        else:
            hnd = (X + 22 + round(step * 2), Y + 43)
    elbow = ((sh[0] + hnd[0]) / 2 + 3, (sh[1] + hnd[1]) / 2 + 3)
    # pole arm drawn after the shield arm for the front view
    sluice = (X - 37, Y + 54) if not rear else (X - 4, Y + 52)
    if not rear:
        wob = [0, 1, 1, 0, 0, -1, -1, 0][i]
        sluice_shield(X - 38, Y + 52, 0 if not thr else [0, 2, 3, 2, -1, -2, -2, 0][i], wob)
        # shield arm behind the plank, shown as a fist at the edge and the vambrace above
        part(seg(X - 22, Y + 28, X - 28, Y + 40, 11, 10), BRONZE, tex=0.06, seed=131)
    else:
        # strapped across the back, a grey disc of planks
        part([(X - 20, Y + 24), (X + 18, Y + 20), (X + 20, Y + 56), (X - 18, Y + 60)], WOOD, tex=0.12, seed=141)
        for k in range(1, 5):
            x_ = X - 20 + k * 8
            line(WOOD[0], 1, (x_, Y + 23 - k // 2), (x_ + 1, Y + 58))
        for t in (0.2, 0.7):
            line(K, 4, (X - 20, Y + 24 + t * 36), (X + 19, Y + 20 + t * 36))
            line(IRONR[3], 2, (X - 20, Y + 24 + t * 36), (X + 19, Y + 20 + t * 36))
        part([(X - 24, Y + 25), (X + 22, Y + 21), (X + 22, Y + 27), (X - 24, Y + 31)], HEMPR)
    part(seg(sh[0], sh[1], elbow[0], elbow[1], 12, 11), BRONZE, tex=0.06, seed=151)
    part(seg(elbow[0], elbow[1], hnd[0], hnd[1], 10, 9), STEELB if False else BRONZE, tex=0.06, seed=152)
    part([(hnd[0] - 4, hnd[1] - 3), (hnd[0] + 4, hnd[1] - 3), (hnd[0] + 4, hnd[1] + 4), (hnd[0] - 4, hnd[1] + 4)], STEEL)
    for k in range(3):
        dot(STEELB[3], hnd[0] - 3 + k * 3, hnd[1] - 2)
    # the pole, held at the hand
    if kind == 0:
        ang = -73 + round(2 * sin(ph)) - (22 if rear else 0)
        hook_pole_lk(hnd[0], hnd[1], ang, reach=50)
    elif kind == 1:
        ang = -68 + step * 6 - (22 if rear else 0)
        hook_pole_lk(hnd[0], hnd[1], ang, reach=50)
    elif kind == 2:
        ang = [-72, -112, -128, -78, -2, 18, 14, -14][i] - (14 if rear else 0)
        hook_pole_lk(hnd[0], hnd[1], ang, reach=50 if i < 3 else 22 if i in (3, 7) else 10, back=22 if i < 3 else 36)
    else:
        # the pole is slung on his back, a diagonal behind him; the net is in hand
        a0, a1 = (X - 28, Y + 62), (X + 30, Y - 8)
        line(K, 6, a0, a1)
        line(WOOD[2], 4, a0, a1)
        line(WOOD[3], 1, (a0[0] - 1, a0[1] - 1), (a1[0] - 1, a1[1] - 1))
        hh = [(a1[0], a1[1]), (a1[0] + 5, a1[1] - 6), (a1[0] + 5, a1[1] - 12), (a1[0] + 1, a1[1] - 14)]
        line(K, 5, *hh)
        line(STEEL[3], 3, *hh)
        # net bundle in the throwing hand, opening out as the swing completes
        n = [3, 3, 4, 4, 6, 8, 9, 7][i]
        cx, cy = hnd[0] + 4, hnd[1] - 4
        for k in range(n):
            ax_ = cx + (k - n / 2) * (1 + i / 8)
            line(HEMPR[2] if k % 2 else HEMPR[1], 1, (hnd[0], hnd[1]), (ax_ + 2 + i // 2, cy - 6 + i))
        if i < 4:
            part([(cx - 6, cy - 5), (cx + 6, cy - 6), (cx + 8, cy + 4), (cx - 5, cy + 5)], HEMPR, tex=0.2, seed=161)
            for k in range(3):
                line(HEMPR[0], 1, (cx - 5 + k * 4, cy - 5), (cx - 4 + k * 4, cy + 4))
        else:
            for k in range(3):
                dot(STEELB[3], hnd[0] + 3 + k * 4, hnd[1] - 3 - k * 2)
    keys_ring(X + 12, Y + 49, ph + 1)
    # steel pip: a lit rivet on the near pauldron
    dot(BRONZE[3], X + 13, Y + 20)
    return im


def lk_sitting(i):
    """Beaten, sitting in the water against his own shield. i is a slow breath cycle."""
    global im, d
    begin(144, 144, 1100 + i)
    br = [0, 0, 1, 1, 1, 0, 0, -1][i]
    X, Y = 70, 74 + br
    # ripples around him, drawn into the sprite
    for rx_, ry_, a_ in ((46, 14, 0), (56, 18, 1)):
        for ang in range(0, 360, 4):
            x = 72 + rx_ * cos(radians(ang))
            y = 112 + ry_ * sin(radians(ang))
            if (ang // 4 + a_ + i) % 3 != 0:
                dot(W[5], x, y)
    # the shield is propped behind him, cracked and slumped
    part([(X - 52, Y - 4), (X - 28, Y - 14), (X - 22, Y + 34), (X - 48, Y + 42)], WOOD, tex=0.12, seed=171)
    for k in range(1, 4):
        line(WOOD[0], 1, (X - 52 + k * 7, Y - 4 - k * 2), (X - 48 + k * 7, Y + 42 - k * 2))
    line(K, 5, (X - 52, Y + 8), (X - 26, Y - 2))
    line(IRONR[3], 3, (X - 52, Y + 8), (X - 26, Y - 2))
    line(K, 1, (X - 40, Y - 9), (X - 36, Y + 8), (X - 42, Y + 20))
    for k in range(12):
        dot(ALG[1 + k % 3], X - 50 + k * 2, Y + 40 - k // 3)
    # legs folded in, knees up, boots under water line
    part([(X - 18, Y + 36), (X + 6, Y + 30), (X + 22, Y + 34), (X + 24, Y + 44), (X - 14, Y + 48)], TARB, tex=0.1, seed=173)
    part([(X + 10, Y + 24), (X + 34, Y + 30), (X + 38, Y + 42), (X + 14, Y + 42)], TARB, tex=0.1, seed=174)
    part([(X + 30, Y + 30), (X + 44, Y + 34), (X + 44, Y + 40), (X + 32, Y + 40)], BOOT)
    # torso, leaning back, head down
    part([(X - 18, Y + 6 + br), (X + 18, Y + 2 + br), (X + 22, Y + 32), (X - 20, Y + 38)], BRONZE, tex=0.06, seed=175)
    part([(X - 22, Y + 24), (X + 24, Y + 20), (X + 24, Y + 36), (X - 22, Y + 40)], TARB, tex=0.1, seed=176)
    part([(X - 14, Y + 38), (X + 18, Y + 32), (X + 20, Y + 37), (X - 14, Y + 43)], WOOD)
    part([(X - 28, Y + 6), (X - 20, Y - 2), (X - 8, Y - 4), (X - 8, Y + 12)], BRONZE, tex=0.06, seed=177)
    part([(X + 12, Y + 4), (X + 26, Y + 2), (X + 34, Y + 12), (X + 20, Y + 16)], BRONZE, tex=0.06, seed=178)
    # head down, hat off and lying in the water, brim up
    hx_, hy_ = X + 3, Y - 8 + br
    part([(hx_ - 5, hy_ + 8), (hx_ + 5, hy_ + 8), (hx_ + 6, hy_ + 16), (hx_ - 6, hy_ + 16)], SKIN)
    lk_face(hx_, hy_, expr=1)
    part([(hx_ - 11, hy_ - 7), (hx_ - 4, hy_ - 13), (hx_ + 6, hy_ - 12), (hx_ + 11, hy_ - 6), (hx_ + 8, hy_ - 4), (hx_ - 9, hy_ - 3)], BEARD, tex=0.25, seed=179)
    part([(X + 36, Y + 38), (X + 52, Y + 34), (X + 54, Y + 40), (X + 46, Y + 46), (X + 34, Y + 44)], STEEL, tex=0.1, seed=180)
    part([(X + 40, Y + 34), (X + 48, Y + 28), (X + 52, Y + 34)], STEEL)
    dot(PLM[3], X + 41, Y + 38)
    # arms: one hand open on the knee, one trailing in the water, the pole snapped beside him
    part(seg(X + 20, Y + 14, X + 30, Y + 30, 11, 10), BRONZE, tex=0.06, seed=181)
    part([(X + 26, Y + 28), (X + 34, Y + 28), (X + 34, Y + 35), (X + 26, Y + 35)], SKIN)
    part(seg(X - 18, Y + 14, X - 28, Y + 34, 11, 10), BRONZE, tex=0.06, seed=182)
    part([(X - 32, Y + 32), (X - 24, Y + 32), (X - 24, Y + 39), (X - 32, Y + 39)], SKIN)
    line(K, 5, (X - 60, Y + 44), (X - 28, Y + 52))
    line(WOOD[2], 3, (X - 60, Y + 44), (X - 28, Y + 52))
    hk = [(X - 60, Y + 44), (X - 66, Y + 39), (X - 65, Y + 32), (X - 60, Y + 31)]
    line(K, 5, *hk)
    line(STEEL[3], 3, *hk)
    # keys scattered at the waterline
    keys_ring(X + 22, Y + 50, 0)
    # a few glints on the water over his legs, so they read as half submerged
    for k in range(40):
        dot(W[3 if k % 2 else 2], X - 24 + (k * 7) % 56, Y + 46 + (k * 5) % 9)
    return im


def lk_frame(row, i):
    if row == 8:
        return lk_sitting(i)
    begin(LKW, LKH, 1200 + row * 8 + i)
    return lk_figure(row, i)


def make_lockkeeper():
    sheet = Image.new("RGBA", (1152, 144 * LK_ROWS))
    for row in range(LK_ROWS):
        for i in range(8):
            sheet.alpha_composite(lk_frame(row, i), (144 * i, 144 * row))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("lockkeeper", sheet)


# ====================================================================== fx
NETW, NETH = 112, 80


def net_frame(i):
    """The Netter's net. 0-2 a bundle opening in the air, 3-4 spread and dropping, 5 lands
    flat, 6-7 lies on the ground and fades. The ground point is (56, 58)."""
    global im, d
    begin(NETW, NETH, 1300 + i)
    gx, gy = 56, 58
    # ground shadow grows as the net comes down
    spread = [0.25, 0.5, 0.8, 1.0, 1.0, 1.0, 1.0, 1.0][i]
    height = [24, 26, 24, 16, 7, 0, 0, 0][i]
    rx, ry = 30 * spread, 15 * spread
    if i >= 2:
        for yy in range(NETH):
            for xx in range(NETW):
                e = ((xx - gx) / max(1, rx)) ** 2 + ((yy - gy) / max(1, ry)) ** 2
                if e < 1 and (xx + yy) % 2 == 0 and hf(xx, yy, 7) > 0.2 + (0.4 if i < 5 else 0):
                    put(xx, yy, K, 110)
    cx, cy = gx, gy - height
    n = 14
    pts = []
    for k in range(n):
        a = 2 * pi * k / n + (0.15 if i % 2 else 0)
        pts.append((cx + rx * cos(a), cy + ry * sin(a)))
    fade = i >= 6
    cord = HEMP[2]
    cord_d = HEMP[0]
    # mesh: radial cords and three rings, both drawn in the flattened plane
    rings = [0.35, 0.68, 1.0]
    if i <= 1:
        # a loose bundle trailing cords
        bx, by = cx, cy
        oval(K, bx, by, 8 + i * 2, 6 + i)
        oval(HEMP[1], bx, by, 7 + i * 2, 5 + i)
        oval(HEMP[2], bx - 2, by - 2, 4 + i, 2 + i)
        for k in range(7 + i * 3):
            a = 2 * pi * k / (7 + i * 3)
            line(cord_d, 1, (bx, by), (bx + (12 + i * 8) * cos(a), by + (6 + i * 4) * sin(a) + 3))
        for k in range(4):
            dot(STEELB[3], bx - 10 + k * 7 + i * 2, by + 9 + (k % 2) * 3)
        return im
    for ring in rings:
        rp = [(cx + rx * ring * cos(2 * pi * k / (n * 2)), cy + ry * ring * sin(2 * pi * k / (n * 2))) for k in range(n * 2 + 1)]
        line(cord_d, 2 if ring == 1.0 else 1, *rp)
        line(cord if ring != 1.0 else HEMP[3], 1, *[(x, y - (1 if y < cy else 0)) for x, y in rp])
    for (x, y) in pts:
        line(cord_d, 1, (cx, cy), (x, y))
        line(cord, 1, (cx, cy - 1), (x, y - (1 if y < cy else 0)))
    # lead weights at the rim, a lit pixel on each
    for (x, y) in pts:
        oval(K, x, y + 1, 2, 2)
        dot(STEELB[3], x - 1, y)
        dot(STEEL[2], x, y + 1)
    # a hole where a sword would cut it, and wet shine on the near rim
    if i >= 5:
        for k in range(4):
            dot(W[6], cx - rx * 0.6 + k * 3, cy + ry * 0.6 + (k % 2))
    if fade:
        for yy in range(NETH):
            for xx in range(NETW):
                if im.getpixel((xx, yy))[3] and hf(xx, yy, 99 + i) < (0.38 if i == 6 else 0.7):
                    im.putpixel((xx, yy), (0, 0, 0, 0))
    return im


def make_fx_net():
    global im, d
    sheet = Image.new("RGBA", (NETW * 8, NETH))
    for i in range(8):
        sheet.alpha_composite(net_frame(i), (i * NETW, 0))
    im = sheet
    d = ImageDraw.Draw(im)
    return save("fx_net", sheet)


DRW = 256


def make_fx_drizzle():
    """Four seamless 256x256 rain frames, then a strip of rain splashes below them.
    Light streaks leaning with the wind, a pale blue grey with low alpha."""
    global im, d
    sheet = Image.new("RGBA", (DRW * 4, DRW + 16))
    for f in range(4):
        rr = Random(1400 + f)
        tile = Image.new("RGBA", (DRW, DRW))
        for _ in range(95):
            x, y = rr.randint(0, DRW - 1), rr.randint(0, DRW - 1)
            ln = rr.choice((6, 8, 8, 10, 12))
            a = rr.choice((70, 90, 110, 140))
            for k in range(ln):
                xx, yy = (x + k // 4) % DRW, (y + k) % DRW
                c = W[7] if k == ln - 1 else W[6]
                tile.putpixel((xx, yy), rgb(c, a if k < ln - 1 else min(255, a + 60)))
            if rr.random() < 0.3:  # a fat drop, two pixels wide
                tile.putpixel(((x + 1) % DRW, y % DRW), rgb(W[6], a // 2))
        # a few specks of mist hanging in the air
        for _ in range(30):
            tile.putpixel((rr.randint(0, DRW - 1), rr.randint(0, DRW - 1)), rgb(W[5], 55))
        sheet.alpha_composite(tile, (f * DRW, 0))
    # splashes: 4 frames of 16x8 under the tile row
    for f in range(4):
        cx, cy = f * 16 + 8, DRW + 4
        rx = 2 + f * 2
        ry = max(1, rx // 2)
        for a in range(0, 360, 20):
            x, y = cx + rx * cos(radians(a)), cy + ry * sin(radians(a))
            sheet.putpixel((px(x), px(y)), rgb(W[7] if f < 2 else W[6], 230 - f * 45))
        if f < 2:
            sheet.putpixel((cx, cy - 2 - f), rgb(W[7], 230))
            sheet.putpixel((cx - 2, cy - 1), rgb(W[6], 200))
            sheet.putpixel((cx + 2, cy - 1), rgb(W[6], 200))
    im = sheet
    d = ImageDraw.Draw(im)
    return save("fx_drizzle", sheet)


def make_fx_conduct():
    """Lightning crawling across standing water, 6 frames. Row 0: cells of 128x64 for a puddle
    or a shallow pool (centre (64, 34)). Row 1: cells of 64x32 for a small arc between two
    enemies' feet. The core is white, the glow cyan, and it thins out as it fades."""
    global im, d
    sheet = Image.new("RGBA", (128 * 6, 64 + 32))
    pal_core = [ZAP[4], ZAP[3], ZAP[2], ZAP[1], ZAP[0], ZAP[0]]
    for row, (cw, ch, ncount) in enumerate(((128, 64, 7), (64, 32, 3))):
        for f in range(6):
            begin(cw, ch, 1500 + row * 10 + f)
            cx, cy = cw // 2, ch // 2 + 2
            life = f / 5
            reach = [0.35, 0.7, 1.0, 1.0, 0.9, 0.8][f]
            rr = Random(1500 + row * 10)  # the same arcs in every frame, only their reach changes
            arcs = []
            for k in range(ncount):
                ang = rr.uniform(0, 2 * pi)
                pts = [(cx, cy)]
                x, y = cx, cy
                steps = int((cw // 2 - 6) * 0.9 / 5)
                for s_ in range(steps):
                    ang += rr.uniform(-0.8, 0.8)
                    x += 5 * cos(ang)
                    y += 2.5 * sin(ang)
                    pts.append((x, y))
                arcs.append(pts)
                # a fork half way
                if len(pts) > 5 and rr.random() < 0.7:
                    fx_, fy_ = pts[len(pts) // 2]
                    a2 = ang + rr.choice((-1, 1)) * 1.1
                    fp = [(fx_, fy_)]
                    for s_ in range(4):
                        a2 += rr.uniform(-0.6, 0.6)
                        fx_ += 4 * cos(a2)
                        fy_ += 2 * sin(a2)
                        fp.append((fx_, fy_))
                    arcs.append(fp)
            # glow ring on the water where it spreads
            for a in range(0, 360, 5):
                rad = (cw // 2 - 8) * reach
                x, y = cx + rad * cos(radians(a)), cy + rad * 0.5 * sin(radians(a))
                if (a // 5 + f) % 2 == 0 and f > 0:
                    put(px(x), px(y), ZAP[1], 150 - f * 18)
            for pts in arcs:
                n = max(2, int(len(pts) * reach))
                seg_pts = pts[:n]
                if len(seg_pts) < 2:
                    continue
                line(ZAP[0], 3, *seg_pts) if f < 4 else None
                line(ZAP[1] if f < 5 else ZAP[0], 1, *[(x, y + 1) for x, y in seg_pts])
                line(pal_core[f], 1, *seg_pts)
                if f < 3:
                    dot(ZAP[4], *seg_pts[-1])
            # the strike point
            if f < 3:
                oval(ZAP[3], cx, cy, 2 - f // 2, 1)
                dot(ZAP[4], cx, cy)
            # a few sparks leaping off the water
            for k in range(6 if row == 0 else 2):
                sx = cx + rr.randint(-cw // 3, cw // 3)
                sy = cy + rr.randint(-ch // 4, ch // 4) - 2 - (f % 3)
                if f < 5 and hf(k, f, row) > 0.3:
                    dot(ZAP[4] if k % 2 else ZAP[2], sx, sy)
            sheet.alpha_composite(im, (f * cw if row == 0 else f * cw, 0 if row == 0 else 64))
    im = sheet
    d = ImageDraw.Draw(im)
    return save("fx_conduct", sheet)


# ================================================================== contact sheet
def contact_sheet(path):
    """A 2x contact sheet of every file, laid out as a gallery on a dark slate ground."""
    A = {k: v[0] for k, v in ASSETS.items()}
    ground = (36, 34, 52, 255)
    W_, H_ = 1900, 3300
    sh = Image.new("RGBA", (W_, H_), ground)

    def put_(img, x, y, label=None):
        sh.alpha_composite(img, (x, y))

    def cells(img, cw, ch, picks, x, y, gap=6, cols=None):
        for n, (cx_, cy_) in enumerate(picks):
            tile = img.crop((cx_ * cw, cy_ * ch, cx_ * cw + cw, cy_ * ch + ch))
            col = n % cols if cols else n
            row = n // cols if cols else 0
            sh.alpha_composite(tile, (x + col * (cw + gap), y + row * (ch + gap)))

    y = 8
    put_(A["ironhold_causeway"], 8, y)
    put_(A["ironhold_tide"], 540, y)
    sheet_p = A["ironhold_puddle"]
    for k in range(6):
        sh.alpha_composite(sheet_p.crop((k * 112, 0, k * 112 + 112, 56)), (820 + k * 100, y))
    for k in range(6):
        sh.alpha_composite(sheet_p.crop((k * 112, 56, k * 112 + 112, 112)), (820 + k * 100, y + 50))
    y += 110
    put_(A["ironhold_buildings"], 8, y)
    y += 250
    put_(A["ironhold_tower"], 8, y)
    put_(A["ironhold_wall"].crop((0, 0, MWW, MWH)), 150, y + 10)
    put_(A["ironhold_notice"], 590, y + 60)
    put_(A["ironhold_chain"], 700, y + 100)
    put_(A["ironhold_crane"].crop((0, 0, 404, 300)), 1060, y)
    put_(A["ironhold_crane"].crop((404, 0, 808, 300)), 1470, y)
    y += 330
    lock = A["ironhold_lock"]
    sh.alpha_composite(lock.crop((0, 0, LW, LH)), (0, y))
    sh.alpha_composite(lock.crop((LW, LH, LW * 2, LH * 2)), (950, y))
    y += LH + 5
    plat = A["ironhold_platform"]
    for k in range(4):
        sh.alpha_composite(plat.crop((k * PLW, 0, k * PLW + PLW, PLH)), (8 + k * 225, y))
    boat = A["ironhold_boat"]
    sh.alpha_composite(boat.crop((0, 0, 184, 116)), (690, y + 30))
    sh.alpha_composite(boat.crop((368, 0, 552, 116)), (880, y + 30))
    sh.alpha_composite(A["ironhold_ship"].crop((0, 0, 288, 176)), (1080, y + 10))
    ship2 = A["ironhold_ship"].crop((288, 0, 576, 176))
    sh.alpha_composite(ship2, (1380, y + 10))
    y += PLH - 30
    # characters. one cell per pose, idle, walk, action, plus rear and special rows
    il = A["ilse"]
    cells(il, 144, 144, [(0, 0), (4, 0), (2, 1), (6, 1), (0, 2), (3, 2), (5, 2), (0, 3), (3, 4), (4, 5)], 8, y, 4, cols=10)
    sh.alpha_composite(A["ilse_portrait"], (8 + 10 * 148 + 10, y + 40))
    y += 150
    lk = A["lockkeeper"]
    cells(lk, 144, 144, [(0, 0), (4, 0), (2, 1), (1, 2), (3, 2), (4, 2), (6, 2), (0, 3), (4, 5), (1, 6)], 8, y, 4, cols=10)
    y += 150
    cells(lk, 144, 144, [(5, 6), (6, 6), (2, 7), (5, 7), (0, 8), (3, 8), (6, 8)], 8, y, 4, cols=10)
    sh.alpha_composite(A["fx_net"].crop((0, 0, 112 * 8, 80)).resize((112 * 8 // 2 * 1, 40), Image.NEAREST) if False else A["fx_net"].crop((112 * 2, 0, 112 * 8, 80)), (1030, y + 30))
    y += 150
    for n, k in enumerate(("netter", "hookman", "guard_sergeant")):
        cells(A[k], 144, 144, [(0, 0), (2, 1), (1, 2), (3, 2), (5, 2), (7, 2), (0, 3), (3, 4), (4, 5)], 8, y + n * 150, 4, cols=9)
        cells(A["guard"] if False else Image.open(OUT / "guard.png"), 144, 144, [(0, 0)], 8 + 9 * 148 + 20, y + n * 150, 4, cols=1) if n == 0 else None
    y += 150 * 2
    y += 150
    # a mock scene to judge them on the ground tiles, at native size
    scene = Image.new("RGBA", (1000, 260), (50, 48, 64, 255))
    cw_ = A["ironhold_causeway"]
    for ty in range(-1, 10):
        for tx in range(0, 17):
            px_, py_ = tx * 64 + (32 if ty % 2 else 0) - 32, ty * 16 - 16
            scene.alpha_composite(cw_.crop((0, 0, 64, 32)) if (tx + ty) % 3 else cw_.crop((64, 0, 128, 32)), (px_, py_))
    for ty in range(5, 10):
        for tx in range(5, 17):
            px_, py_ = tx * 64 + (32 if ty % 2 else 0) - 32, ty * 16 - 16
            scene.alpha_composite(A["ironhold_tide"].crop((0, 32, 64, 64)), (px_, py_))
    scene.alpha_composite(A["ironhold_puddle"].crop((0, 0, 112, 56)), (60, 90))
    scene.alpha_composite(A["ironhold_puddle"].crop((336, 0, 448, 56)), (200, 150))
    scene.alpha_composite(A["ironhold_chain"].crop((0, 0, 136, 104)), (120, 20))
    scene.alpha_composite(A["ilse"].crop((0, 0, 144, 144)), (430, 50))
    scene.alpha_composite(A["lockkeeper"].crop((144 * 2, 0, 144 * 2 + 144, 144)), (560, 40))
    scene.alpha_composite(A["guard_sergeant"].crop((0, 0, 144, 144)), (690, 60))
    scene.alpha_composite(A["netter"].crop((0, 0, 144, 144)), (800, 90))
    drz = A["fx_drizzle"].crop((0, 0, 256, 256))
    for x_ in range(0, 1000, 256):
        scene.alpha_composite(drz, (x_, 0))
    sh.alpha_composite(scene, (8, y))
    # conduct strip and drizzle splashes
    cd = A["fx_conduct"]
    sh.alpha_composite(cd, (1030, y + 20))
    sh.alpha_composite(A["fx_drizzle"].crop((0, 256, 64, 272)), (1030, y + 130))
    out = sh.crop((0, 0, W_, min(H_, y + 270)))
    out = out.resize((out.width * 2, out.height * 2), Image.NEAREST)
    out.save(path)
    print("contact sheet", path, out.size)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    make_causeway()
    make_tide()
    make_puddle()
    make_buildings()
    make_tower()
    make_memorial()
    make_notice()
    make_chain()
    make_cranes()
    make_lock()
    make_platform()
    make_boat()
    make_ship()
    make_ilse()
    make_lockkeeper()
    for name, sheet in make_loyalists().items():
        save(name, sheet)
    make_fx_net()
    make_fx_drizzle()
    make_fx_conduct()
    if "--sheet" in sys.argv:
        contact_sheet(sys.argv[sys.argv.index("--sheet") + 1])


if __name__ == "__main__":
    main()
