"""Ironhold sprites for chapter 3. Contract: art/ironhold.md.

Run from the project root: python3 art/ironhold.py [--sheet preview.png]
Writes only the ironhold_*.png files, ilse*.png, lockkeeper.png, netter.png,
hookman.png, guard_sergeant.png and fx_*.png listed in art/ironhold.md.
It never touches another sprite. The seed is fixed, so the output is stable.
"""
import inspect
import sys
from math import atan2, cos, floor, hypot, pi, radians, sin, sqrt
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
    "ilse_portrait lockkeeper lockkeeper_broken netter hookman guard_sergeant fx_net fx_drizzle fx_conduct tarshield rodbearer crossbowman ironhold_rod_anim ironhold_toll ironhold_toll_boom ironhold_loft ironhold_gantry ironhold_moored ironhold_sluice_gate"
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


# 3x5 glyph rows stretched to seven pixels (1, 2, 1, 2, 1): the bars stay one pixel thick and the
# stems get longer, a condensed capital that survives the 2:1 shear at native size.
STRETCH = [(0, 1), (1, 2), (3, 1), (4, 2), (6, 1)]  # (first row from the top, height) per font row


def inlay(f, x, z, text, ink, shade, step=4):
    """Lead-filled letters, seven pixels tall, z is the baseline. A dark line under every stroke
    lifts them off the slate."""
    for X, j, g, i in _glyph_px(f, x, text, step):
        top, hh = STRETCH[j]
        for t in range(hh):
            wdot(f, X, z + 6 - top - t, ink)
        below = g[(j + 1) * 3 + i] != "1" if j < 4 else True
        if below:
            wdot(f, X, z + 6 - top - hh + 1 - 1, shade)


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
        for line_, z in ((a, 64), (b, 50)):
            xx = x0 + (MW_PITCH - len(line_) * 4 + 1) // 2
            if a == "KAEL":
                inlay(L, xx, z, line_, "f3ecd6", "7a7360")
            else:
                inlay(L, xx, z, line_, "a4b8c4", "0f1322")
        if a == "KAEL":  # fresh paint on bare slate, a drip under the V
            for zz in range(0, 7):
                wdot(L, x0 + MW_PITCH - 9, 49 - zz, "f3ecd6" if zz < 5 else "9c9684")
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


def make_crane(frame, two=False):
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
    if two:
        # the second stair leaves the front of the deck between the trestles and comes down toward
        # the viewer. The sea end is taken by the chain and its hook, so it cannot go there.
        istair_v(IW(CRO), -62, -2, 54, 70, Hd, seed=7100)
    return im


def make_gantry():
    """ironhold_gantry: the crane again, same size and frames, with a second stair at the sea end."""
    sheet = Image.new("RGBA", (CRW * 2, CRH))
    for k in range(2):
        sheet.alpha_composite(make_crane(k, two=True), (k * CRW, 0))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_gantry", sheet)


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

POSE = {"name": ""}  # the pose the scale-up variants are drawing right now (set by Variant.posed)
GUARD_PAL = "100e19 251d29 503333 885341 c48049 f2bc68 fff1ab 301531 572158 853485 ba60ab fa9985 e94327 ffa335 fffec9".split()


class Variant:
    """Rebuilds knight.frame with hooks for the weapon, the weapon angle, the hand
    position and extra drawing. The source text is patched in memory only."""

    def __init__(self, weapon=None, angle=None, hand=None, front=None, back=None, finish=None, offset=None):
        src = inspect.getsource(_knight.frame)
        src = src.replace("X,Y=72+lean,40+bob", "X,Y=72+lean+_OF(i,row)[0],40+bob+_OF(i,row)[1]", 1)
        src = src.replace("if rear: sword()", "if rear: _SW(locals(), sword)")
        src = src.replace("if not rear: sword()", "if not rear: _SW(locals(), sword)")
        src = src.replace("    arm(1,(X+18-round(6*step),Y+36))", "    hand=_HO(locals(), hand)\n    arm(1,(X+18-round(6*step),Y+36))", 1)
        src = src.replace("angle=radians(", "angle=_AN(radians, i, row, rear, slash, step, ", 1)
        head, tail = src.rsplit("    return img", 1)
        src = head + "    _EX(locals())\n    return img" + tail
        self.weapon, self.angle, self.handf, self.front, self.back, self.finish = weapon, angle, hand, front, back, finish
        self.offset = offset

        def _OF(i, row):
            return self.offset(i, row) if self.offset else (0, 0)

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

        ns = dict(Image=Image, ImageDraw=ImageDraw, sin=sin, cos=cos, radians=radians, pi=pi, _SW=_SW, _HO=_HO, _AN=_AN, _EX=_EX, _OF=_OF)
        exec(compile(src, "knight_variant", "exec"), ns)
        self.frame = ns["frame"]

    def sheet(self):
        sheet = Image.new("RGBA", (1152, 864))
        for row in range(6):
            for i in range(8):
                sheet.alpha_composite(self.frame(1, row, i), (144 * i, 144 * row))
        return sheet

    def posed(self, rows):
        """A taller sheet. rows is a list of (knight row 0..5, pose name); the pose name is
        put in POSE so the hooks know which drawing to do. Output row n is rows[n]."""
        sheet = Image.new("RGBA", (1152, 144 * len(rows)))
        for n, (krow, pose) in enumerate(rows):
            POSE["name"] = pose
            for i in range(8):
                sheet.alpha_composite(self.frame(1, krow, i), (144 * i, 144 * n))
        POSE["name"] = ""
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


# Phase 3 variant (lockkeeper_broken.png). Off while lockkeeper.png is drawn, so that file stays identical.
LK = {"broken": False, "dx": 0, "dy": 0, "shield": None}
WETPLUM = ["1c0e1f", "3b1840", "5f2a62", "853485"]  # the cape after the flood: darker and heavier
FRESH = ["7d6b58", "a8967c", "cdbf9f", "e8dfc6"]  # freshly split oak


def sluice_stub(x, y, bob, wob=0):
    """Phase 3: what is left of the lock paddle on his forearm. Two planks still nailed to the
    lower band, a split top edge of pale new wood, one torn plank dangling by a nail, and the
    middle band bent off like a tongue."""

    def floor_y(dx):
        return y + 4 + bob - 5 * (dx + 1) / 22

    heights = [(-1, 31), (1, 26), (2.5, 33), (4, 19), (6, 23), (7.5, 14), (10, 17)]
    top = [(x + dx, floor_y(dx) - hh) for dx, hh in heights]
    pts = top + [(x + 10, floor_y(10)), (x - 1, floor_y(-1))]
    part(pts, WOOD, tex=0.12, seed=51)
    for k in (1, 2):
        xx = x - 1 + k * 4.4
        line(WOOD[0], 1, (xx, floor_y(xx - x) - 12), (xx, floor_y(xx - x)))
    # fresh split edge, and a couple of splinters standing up out of it
    for a, b in zip(top, top[1:]):
        line(FRESH[1], 1, (a[0], a[1] + 1), (b[0], b[1] + 1))
    for sx, sy in ((x + 2.5, top[2][1] - 1), (x + 7.5, top[5][1] - 1)):
        dot(FRESH[2], sx, sy)
    # lower band across the stub, rivets
    yb = floor_y(0) - 6
    line(K, 5, (x - 1, yb), (x + 10, yb - 2))
    line(IRONR[3], 3, (x - 1, yb), (x + 10, yb - 2))
    line(STEEL[3], 1, (x - 1, yb - 1), (x + 10, yb - 3))
    for t in (0.1, 0.85):
        dot(STEELB[3], x - 1 + 11 * t, yb - 2 * t)
    # middle band: torn at the break and hanging off its last rivet
    ym = y - 15 + bob
    line(K, 5, (x - 1, ym + 1), (x + 4, ym))
    line(IRONR[3], 3, (x - 1, ym + 1), (x + 4, ym))
    bend = [(x + 4, ym), (x + 8, ym + 2 + wob), (x + 9, ym + 8 + wob)]
    line(K, 4, *bend)
    line(RUST[2], 2, *bend)
    dot(RUST[3], x + 8, ym + 2 + wob)
    # the torn plank swings from the lower band by one nail
    sw = radians(8 + 14 * wob)
    pv = (x + 9, yb - 2)
    plank = [rot(du, dv, sw) for du, dv in ((-2.5, 0), (2.5, 0), (2.5, 15), (0.5, 17), (-1.5, 15), (-2.5, 17))]
    part([(pv[0] + u, pv[1] + v) for u, v in plank], WOOD, tex=0.1, seed=52)
    ex, ey = rot(0, 15, sw)
    dot(FRESH[2], pv[0] + ex, pv[1] + ey)
    dot(FRESH[3], pv[0] + ex - 1, pv[1] + ey - 1)
    dot(STEELB[3], pv[0], pv[1])
    # wet: algae along the foot and a rust bleed under the bands
    for k in range(12):
        dot(ALG[1 + k % 3], x - 1 + (k * 5) % 11, floor_y(0) - 1 - (k % 3))
    for k in range(4):
        dot(RUST[2], x + 1 + k * 2, yb + 2 + k % 2)


def back_stub(X, Y):
    """The same remnant strapped across the back, seen from behind."""
    part([(X - 20, Y + 35), (X - 17, Y + 27), (X - 14, Y + 36), (X - 10, Y + 29), (X - 6, Y + 38), (X - 4, Y + 57), (X - 18, Y + 60)], WOOD, tex=0.12, seed=141)
    for xx in (X - 15, X - 10):
        line(WOOD[0], 1, (xx, Y + 38), (xx + 1, Y + 58))
    for a, b in ((X - 20, Y + 35), (X - 17, Y + 27)), ((X - 17, Y + 27), (X - 14, Y + 36)), ((X - 14, Y + 36), (X - 10, Y + 29)), ((X - 10, Y + 29), (X - 6, Y + 38)):
        line(FRESH[2], 1, (a[0], a[1] + 1), (b[0], b[1] + 1))
    line(K, 4, (X - 20, Y + 52), (X - 4, Y + 51))
    line(IRONR[3], 2, (X - 20, Y + 52), (X - 4, Y + 51))
    part([(X - 22, Y + 30), (X + 20, Y + 26), (X + 20, Y + 32), (X - 22, Y + 36)], HEMPR)


def scorch(X, Y):
    """Soot branches on the breastplate from the lightning that dropped the platform."""
    # the plate left of the sash: a burn that forks down to the belt
    for a, b in (((X - 15, Y + 27), (X - 10, Y + 32)), ((X - 10, Y + 32), (X - 6, Y + 37)), ((X - 6, Y + 37), (X - 7, Y + 42)), ((X - 10, Y + 32), (X - 14, Y + 37)), ((X - 14, Y + 37), (X - 13, Y + 42))):
        line("24141a", 2, a, b)
    for px_, py_ in ((X - 15, Y + 27), (X - 11, Y + 33), (X - 7, Y + 38), (X - 14, Y + 38), (X - 13, Y + 42)):
        dot(ZAP[2], px_, py_)
    for k in range(14):
        dot("3a2528", X - 16 + (k * 5) % 12, Y + 27 + (k * 3) % 15)


def drips(X, Y, i):
    """Water running off the cape and the sodden apron: a few specks, a step further each frame."""
    for k, (dx, dy) in enumerate(((-14, 58), (-2, 60), (13, 57))):
        t = (i * 3 + k * 5) % 12
        dot(W[6], X + dx, Y + dy + t)
        if t < 8:
            dot(W[4], X + dx, Y + dy + t + 1)


def sluice_shield(x, y, bob, wob=0):
    """The shield is a lock paddle: oak planks, iron bands, a lifting slot and a rusted ring."""
    if LK["broken"]:
        return sluice_stub(x, y, bob, wob)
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


def lk_kettle_hat(hx, hy, back=False, tilt=0, broken=False):
    """Kettle hat of dull iron with a rolled plum cockade. Phase 3: dented, and the cockade hangs."""
    part([(hx - 20, hy - 1 + tilt), (hx - 12, hy - 4), (hx + 14, hy - 4), (hx + 22, hy - 1 - tilt), (hx + 16, hy + 3), (hx - 14, hy + 3)], STEEL, tex=0.08, seed=61)
    part([(hx - 11, hy - 3), (hx - 9, hy - 14), (hx - 2, hy - 19), (hx + 6, hy - 18), (hx + 11, hy - 12), (hx + 12, hy - 3)], STEEL, tex=0.08, seed=62)
    line(STEELB[3], 1, (hx - 17, hy - 1), (hx - 11, hy - 3))
    line(STEELB[3], 1, (hx - 9, hy - 13), (hx - 2, hy - 18), (hx + 4, hy - 17))
    for k in range(7):
        dot(RUST[1 + k % 2], hx - 6 + k * 3, hy - 4 + k % 2)
    if broken:
        # a dent in the crown and a flat spot on the brim
        part([(hx - 3, hy - 18), (hx + 5, hy - 17), (hx + 2, hy - 13), (hx - 4, hy - 14)], STEEL[:3] + [STEEL[1]], rim=False)
        line(STEEL[0], 1, (hx - 4, hy - 14), (hx + 2, hy - 13), (hx + 5, hy - 17))
        dot(STEELB[3], hx - 3, hy - 18)
        line(STEEL[0], 1, (hx + 14, hy - 3), (hx + 19, hy - 1))
    if not back and broken:
        part([(hx - 15, hy - 11), (hx - 9, hy - 14), (hx - 9, hy - 8), (hx - 12, hy - 1), (hx - 14, hy - 2), (hx - 13, hy - 6)], WETPLUM)
        dot(BRONZE[2], hx - 12, hy - 10)
    elif not back:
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


# The phase 3 spin (rows 6 and 7 of lockkeeper_broken.png): 0-3 coil over the 1.05 s windup, 4-7 the 0.34 s sweep.
SPIN_REAR = [False, False, False, True, False, True, False, False]  # which frames show his back in row 6
SPIN_LEAN = [0, -2, -5, -3, -14, 6, -14, 0]
SPIN_BOB = [0, 3, 6, 7, 1, 0, 2, 5]
SPIN_HAND = [(22, 43), (20, 46), (14, 47), (6, 45), (20, 40), (-4, 40), (20, 41), (22, 44)]
SPIN_POLE = [(-73, 50), (-105, 50), (-158, 46), (-176, 36), (6, 44), (176, 44), (10, 44), (38, 26)]  # screen angle, reach
SPIN_ARC = {4: (160, 20), 5: (360, 190), 6: (160, 15), 7: (60, 25)}  # sweep start and end, degrees around him, 90 = toward the viewer


def spin_smear(X, Y, i, behind):
    """The sweep of the pole around him on the game's 2:1 ground: a dashed arc and thrown water.
    The half behind him is painted before the body, the half in front after it."""
    if i not in SPIN_ARC:
        return
    a0, a1 = SPIN_ARC[i]
    step = -3 if a1 < a0 else 3
    # the swish at belt height, a short bright arc trailing the pole, and the ring of spray on the floor
    for ring, (cy, rx, ry) in enumerate(((Y + 43, 52, 13), (Y + 64, 60, 24))):
        for n, a in enumerate(range(a0, a1, step)):
            sy = sin(radians(a))
            if (sy < 0) != behind:
                continue
            x = X + 4 + rx * cos(radians(a))
            y = cy + ry * sy
            if ring == 0:
                if n % 4 != 3:
                    dot(LINEN[3] if n % 2 else W[7], x, y)
                    dot(W[6], x, y + 1)
                continue
            if n % 3 == 2:
                continue
            dot(W[7] if n % 2 else W[6], x, y)
            dot(W[5], x, y + 1)
            if n % 5 == 0:
                dot(W[6], x + (n % 3) - 1, y - 3 - n % 4)
                dot(W[7], x + 1, y - 5 - n % 3)


def lk_figure(row, i):
    """Main body for the idle, walk, thrust and net rows. Returns nothing, draws on im.
    With LK["broken"] on, rows 6 and 7 are the spin instead of the net throw."""
    global im, d
    kind = row % 3 if row < 6 else (3 if row == 6 else 4)
    rear = row in (3, 4, 5, 7)
    spin = LK["broken"] and row in (6, 7)
    if spin:
        kind = 5
        rear = (row == 7) != SPIN_REAR[i]
    ph = i * pi / 4
    step = sin(ph) if kind == 1 else 0
    thr = kind == 2
    net = kind in (3, 4)
    lean = SPIN_LEAN[i] if spin else [0, -3, -2, 3, 6, 5, 3, 1][i] if thr else [0, -2, -3, -1, 4, 6, 3, 1][i] if net else (3 if kind == 1 else 0)
    bob = SPIN_BOB[i] if spin else round(3 * cos(ph * 2)) if kind == 1 else [0, 2, -2, -1, 3, 4, 2, 1][i] if (thr or net) else round(sin(ph))
    lean += LK["dx"]
    bob += LK["dy"]
    X, Y = 72 + lean, 42 + bob
    if spin:
        spin_smear(X, Y, i, True)
    # --- cape behind, short and plum
    h = 36 + round(3 * cos(ph)) - (12 if kind == 1 else 0) + (6 if rear else 0)
    tail = -40 + round(3 * sin(ph)) - (12 if kind == 1 else 0)
    cape = [(X - 4, Y + 22), (X - 20, Y + 24), (X + tail * 0.4, Y + h * 0.8), (X + tail * 0.6, Y + h + 4), (X - 8, Y + h - 2), (X + 6, Y + h + 5), (X + 18, Y + h - 4), (X + 22, Y + 24)]
    if not rear or True:
        part(cape, WETPLUM if LK["broken"] else PLUM, tex=0.1, seed=81)
    # --- legs: greaves and square toes, one behind the other
    for s in (-1, 1):
        stride = s * step
        dx = round(11 * stride)
        lift = round(max(0, -s * cos(ph)) * 8) if kind == 1 else 0
        fx, fy = 72 + s * (8 + (5 if spin and i >= 1 else 0)) + dx, 110 - (3 if rear else 0) - s * 2 - lift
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
        if LK["broken"]:
            scorch(X, Y)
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
    lk_kettle_hat(hx_, hy_ - 5, back=rear, broken=LK["broken"])
    # --- arms and gear
    if kind in (3, 4):
        sh = (X + 19, Y + 25)
        ts = [0, 1, 2, 3, 4, 5, 6, 7][i]
        hnd = [(X + 14, Y + 6), (X + 8, Y + 0), (X + 6, Y - 6), (X + 12, Y - 10), (X + 28, Y - 4), (X + 34, Y + 12), (X + 34, Y + 24), (X + 30, Y + 30)][i]
    else:
        sh = (X + 20, Y + 27)
        if thr:
            hnd = [(X + 22, Y + 43), (X + 14, Y + 38), (X + 12, Y + 34), (X + 22, Y + 40), (X + 22, Y + 45), (X + 24, Y + 47), (X + 23, Y + 47), (X + 22, Y + 46)][i]
        elif spin:
            hnd = (X + SPIN_HAND[i][0], Y + SPIN_HAND[i][1])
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
    elif LK["broken"]:
        back_stub(X, Y)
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
    elif kind == 5:
        hook_pole_lk(hnd[0], hnd[1], SPIN_POLE[i][0], reach=SPIN_POLE[i][1], back=14)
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
    if LK["broken"]:
        drips(X, Y, i)
    if spin:
        spin_smear(X, Y, i, False)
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


# --------------------------------------------- the Lockkeeper, phase 3 (shield broken)
BREAK_DX = [0, -2, 5, 7, 5, 3, 1, 0]  # recoil of the body in the shield-break row
BREAK_DY = [0, 0, -1, -2, 0, 1, 0, 0]
# (dx, dy from the shield centre, angle) of the two big pieces, frames 2 to 6
PIECE_A = {2: (-9, -13, -28), 3: (-17, -28, -62), 4: (-21, -34, -98), 5: (-24, -16, -135), 6: (-26, 28, -172)}
PIECE_B = {2: (-3, -1, 12), 3: (-12, -12, 38), 4: (-19, -16, 72), 5: (-24, 4, 104), 6: (-21, 33, 90)}


def lk_piece(cx, cy, ang, big):
    """A broken-off piece of the paddle, turning in the air. The big one still has the iron band,
    the lifting slot and the rusted ring; both show fresh pale wood where they split."""
    a = radians(ang)

    def at(u, v):
        x, y = rot(u, v, a)
        return cx + x, cy + y

    if big:
        pts = [at(-7, -12), at(-2, -13), at(1, -9), at(7, -12), at(8, 13), at(-7, 12)]
    else:
        pts = [at(-3, -10), at(0, -11), at(3, -9), at(3, 10), at(-3, 10)]
    part(pts, WOOD, tex=0.12, seed=53 + big)
    line(FRESH[2], 1, pts[0], pts[1], pts[2], *([pts[3]] if big else []))
    if big:
        line(K, 4, at(-7, 5), at(8, 6))
        line(IRONR[3], 2, at(-7, 5), at(8, 6))
        part([at(-4, -6), at(4, -6), at(4, -3), at(-4, -3)], ["0b0a12"] * 4, rim=False)
        oval(RUST[2], *at(0, 1), 2, 2)
        dot(RUST[3], *at(-1, 0))
    else:
        line(WOOD[0], 1, at(0, -8), at(0, 9))
        dot(FRESH[3], *at(-2, 10))


def lk_break(i):
    """One-shot, 8 frames: the blow lands on the paddle, it cracks, bursts, the pieces fly off
    and drop in the water while he reels. From frame 2 on the stub is on his arm, so the row
    hands over to the phase 3 idle."""
    global im, d
    LK["broken"] = i >= 2
    LK["dx"], LK["dy"] = BREAK_DX[i], BREAK_DY[i]
    begin(LKW, LKH, 1400 + i)
    lk_figure(0, 1 if i < 2 else 0)
    X, Y = 72 + LK["dx"], 42 + LK["dy"] + (round(sin(pi / 4)) if i < 2 else 0)
    sx, sy = X - 28, Y + 34  # centre of the paddle
    LK["broken"], LK["dx"], LK["dy"] = False, 0, 0
    if i == 0:
        # the blow: a white star on the planks
        for a_ in range(0, 360, 45):
            ln = 9 if a_ % 90 == 0 else 6
            line(LAMP[4], 1, (sx, sy - 4), (sx + ln * cos(radians(a_)), sy - 4 + ln * sin(radians(a_)) * 0.8))
        oval(LAMP[4], sx, sy - 4, 2, 2)
        dot("ffffff", sx, sy - 4)
    if i == 1:
        # the crack runs the height of the paddle, the top leaf has lifted
        zz = [(sx - 2, sy - 22), (sx + 1, sy - 15), (sx - 3, sy - 8), (sx + 2, sy - 1), (sx - 2, sy + 7), (sx + 1, sy + 14), (sx - 1, sy + 20)]
        line(K, 3, *zz)
        line(FRESH[2], 1, *[(x - 1, y) for x, y in zz])
        for k, (cx_, cy_) in enumerate(((sx - 14, sy - 12), (sx - 17, sy - 2), (sx - 12, sy + 8), (sx + 8, sy - 20), (sx - 19, sy - 20))):
            dot(FRESH[2 + k % 2], cx_, cy_)
            dot(WOOD[3], cx_ + 1, cy_ + 1)
        for a_ in range(0, 360, 90):
            line(LAMP[3], 1, (sx - 1, sy - 3), (sx - 1 + 5 * cos(radians(a_)), sy - 3 + 4 * sin(radians(a_))))
    if 2 <= i <= 6:
        for k, (name, tab, big) in enumerate((("A", PIECE_A, True), ("B", PIECE_B, False))):
            dx_, dy_, an_ = tab[i]
            lk_piece(sx + dx_, sy + dy_, an_, big)
        for k in range(7 - i):
            fx_ = sx - 6 - k * 3 - i * 2 + (k * 7) % 5
            fy_ = sy - 8 - k * 4 + i * 5 + (k * 5) % 7
            dot(FRESH[2 + k % 2], fx_, fy_)
            dot(WOOD[3], fx_ + 1, fy_)
    if i >= 6:
        # the pieces meet the flooded floor
        gx, gy = sx - 25, 113
        t = i - 6
        for rr in range(2 + t * 3, 3 + t * 5 + 6, 4):
            for a_ in range(0, 360, 14):
                if (a_ // 14 + rr) % 3 == 0:
                    continue
                dot(W[6] if rr < 8 else W[5], gx + rr * 1.9 * cos(radians(a_)), gy + rr * 0.8 * sin(radians(a_)))
        for k in range(8 - t * 3):
            ang_ = radians(200 + k * 17)
            hh = (3 + k % 3) * (2 - t * 0.7)
            dot(W[7], gx + 6 * cos(ang_) * (1 + t), gy - hh * 2 - 2 + t * 4 * (k % 2))
    return im


def lk_broken_frame(row, i):
    if row == 8:
        return lk_break(i)
    LK["broken"] = True
    begin(LKW, LKH, 1500 + row * 8 + i)
    out = lk_figure(row, i)
    LK["broken"] = False
    return out


def make_lockkeeper_broken():
    """lockkeeper_broken.png: rows 0-5 as lockkeeper.png, 6-7 the spin, 8 the shield breaking."""
    sheet = Image.new("RGBA", (1152, 144 * LK_ROWS))
    for row in range(LK_ROWS):
        for i in range(8):
            sheet.alpha_composite(lk_broken_frame(row, i), (144 * i, 144 * row))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("lockkeeper_broken", sheet)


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


# ===================================================== chapter 3 scale-up: new enemies
# Tarshield, Rodbearer and Crossbowman are complete sheets on the guard grid (144 px cell,
# feet at about (72, 108)), built with the same Variant trick as the loyalists above, plus
# an `offset` hook that moves the hips so a pose can lean, stagger or recoil.


def _paste(img, layer, cx, cy, rot=0):
    """Put an opaque pixel layer on a cell, centred on (cx, cy), optionally turned (nearest)."""
    if rot:
        layer = layer.rotate(rot, resample=Image.NEAREST, expand=True)
    img.paste(layer, (px(cx - layer.width / 2), px(cy - layer.height / 2)), layer)


def _under(img, layer, cx, cy, rot=0):
    """Same, but behind what is already on the cell (the shield held out of sight from behind)."""
    if rot:
        layer = layer.rotate(rot, resample=Image.NEAREST, expand=True)
    back = Image.new("RGBA", img.size)
    back.paste(layer, (px(cx - layer.width / 2), px(cy - layer.height / 2)), layer)
    img.paste(Image.alpha_composite(back, img))


def _poly_l(g, pts, col):
    g.polygon([(px(x), px(y)) for x, y in pts], "#" + col)


TS_W, TS_H = 44, 56


def tar_shield_img(scorch=0, seed=0, back=False):
    """The Tarshield's tower shield from the front. A Royal Guard shield of oak planks with
    its bronze diamond, and a bucket of tar poured over the top: black down to a ragged edge,
    long drips, bare brown wood below it. The tar keeps a cold shine on its edges.
    scorch 1..3 adds the blue burn of lightning that did not get through."""
    img = Image.new("RGBA", (TS_W, TS_H))
    g = ImageDraw.Draw(img)
    rr = Random(4141)
    outer = [(5, 0), (38, 0), (43, 5), (43, 36), (36, 50), (22, 55), (8, 50), (0, 36), (0, 5)]
    rim = [(6, 1), (37, 1), (42, 6), (42, 36), (35, 49), (22, 54), (9, 49), (1, 36), (1, 6)]
    face = [(7, 3), (36, 3), (40, 7), (40, 35), (34, 47), (22, 52), (10, 47), (3, 35), (3, 7)]
    _poly_l(g, outer, K)
    _poly_l(g, rim, I[2])
    g.line([(px(x), px(y)) for x, y in rim[8:] + rim[:1]], "#" + I[5], 1)
    g.line([(px(x), px(y)) for x, y in rim[:3]], "#" + I[4], 1)
    g.line([(px(x), px(y)) for x, y in rim[3:7]], "#" + I[1], 1)
    _poly_l(g, face, T[2])
    pl = Image.new("RGBA", img.size)
    pg = ImageDraw.Draw(pl)
    x = 3
    tone = 0
    cols = {}
    while x < 41:
        w = rr.choice((5, 6, 6, 7))
        base = [T[2], T[3], T[2], T[3]][tone % 4]
        pg.rectangle((x, 0, x + w - 1, TS_H), "#" + base)
        pg.line((x, 0, x, TS_H), "#" + T[4], 1)
        pg.line((x + w - 1, 0, x + w - 1, TS_H), "#" + T[1], 1)
        for _ in range(w * 3):
            pg.point((x + rr.randint(1, w - 2), rr.randint(2, 52)), "#" + (T[1] if rr.random() < 0.6 else T[4]))
        for xx in range(x, x + w):
            cols[xx] = (x, w)
        x += w
        tone += 1
    # tar: the depth of the pour for every column, deep where a drip runs
    depth = {}
    for xx in range(3, 41):
        depth[xx] = 13 + int(7 * vn(xx * 3, 5, 64, 4141, 6))
    for x0, ln in ((6, 16), (11, 30), (16, 21), (24, 36), (29, 18), (33, 27), (37, 14)):
        for k in range(3 + (ln > 20)):
            depth[x0 + k] = max(depth.get(x0 + k, 0), ln - k * 3)
    if back:
        depth = {}
    for xx, dd in depth.items():
        pg.line((xx, 0, xx, dd), "#" + TARB[0], 1)
        if xx > 3 and depth.get(xx - 1, 0) < dd - 1:  # a lit edge where a drip begins
            pg.line((xx, 3, xx, dd - 1), "#" + TARB[2], 1)
        pg.point((xx, dd + 1 if rr.random() < 0.5 else dd), "#" + TARB[0])
    for xx, dd in depth.items():  # the beads at the ends still shine
        if dd > 17 and depth.get(xx - 1, 0) < dd - 1:
            pg.point((xx, dd - 1), "#" + I[4])
            pg.point((xx, dd - 4), "#" + I[3])
    for xx in range(4, 40, 3):  # cold shine across the pour, upper left of every swell
        if not back:
            pg.point((xx, 5 + (xx % 5)), "#" + TARB[3])
    mask = Image.new("L", img.size)
    ImageDraw.Draw(mask).polygon([(px(a), px(b)) for a, b in face], 255)
    img.paste(pl, (0, 0), mask)
    for y0 in (15, 37):
        g.rectangle((3, y0 - 1, 40, y0 + 4), "#" + K)
        g.rectangle((3, y0, 40, y0 + 3), "#" + I[2])
        g.line((3, y0, 40, y0), "#" + I[4], 1)
        g.line((3, y0 + 3, 40, y0 + 3), "#" + I[1], 1)
        for xx in (6, 14, 22, 30, 37):
            g.point((xx, y0 + 1), "#" + I[6])
    if back:
        # the inside: bare oak, two cleats and the leather arm strap and grip
        for xx in (10, 31):
            g.rectangle((xx, 3, xx + 3, 51), "#" + K)
            g.rectangle((xx + 1, 3, xx + 2, 51), "#" + T[1])
            g.line((xx + 1, 3, xx + 1, 51), "#" + T[3], 1)
        g.rectangle((13, 24, 30, 28), "#" + K)
        g.rectangle((14, 25, 29, 27), "#" + HEMP[1])
        g.line((14, 25, 29, 25), "#" + HEMP[2], 1)
        g.rectangle((16, 36, 28, 38), "#" + K)
        g.line((17, 37, 27, 37), "#" + T[0], 1)
    # the Guard diamond, bronze, scraped, and half under the tar of the second strap
    cx, cy = 22, 29
    if back:
        cx = -99
    if not back:
        _poly_l(g, [(cx, cy - 11), (cx + 8, cy), (cx, cy + 11), (cx - 8, cy)], K)
        _poly_l(g, [(cx, cy - 9), (cx + 6, cy), (cx, cy + 9), (cx - 6, cy)], BRZ[1])
        _poly_l(g, [(cx, cy - 9), (cx - 6, cy), (cx, cy + 9)], BRZ[2])
        g.line((cx - 1, cy - 7, cx - 4, cy - 1), "#" + BRZ[3], 1)
        for _ in range(20):
            a_, b_ = cx + rr.randint(-5, 5), cy + rr.randint(-9, 4)
            if abs(a_ - cx) / 6 + abs(b_ - cy) / 9 < 1:
                g.point((a_, b_), "#" + TARB[0])
    for (a, b) in ((38, 44), (37, 45), (38, 45), (36, 46), (37, 46), (35, 47), (36, 47), (34, 48), (35, 48), (36, 48)):
        img.putpixel((a, b), (0, 0, 0, 0))
    if scorch:
        sr = Random(seed * 13 + 5)
        for _ in range(22 + scorch * 10):
            a, b = sr.randint(2, 41), sr.randint(2, 52)
            if img.getpixel((a, b))[3]:
                img.putpixel((a, b), rgb(sr.choice((K, K, ZAP[0], ZAP[1]))))
        for _ in range(10 + scorch * 4):
            t = sr.randrange(len(rim))
            x0, y0 = rim[t]
            x1, y1 = rim[(t + 1) % len(rim)]
            f = sr.random()
            a, b = px(x0 + (x1 - x0) * f), px(y0 + (y1 - y0) * f)
            img.putpixel((a, b), rgb(sr.choice((ZAP[2], ZAP[3], ZAP[4]))))
    return img


TS_SHIELD = tar_shield_img()
TS_BACK = tar_shield_img(back=True)

# pose name -> (hips dx, hips dy) per frame, and the shield (dx, dy, turn in degrees)
TS_BODY = {
    "idle": [(0, 0)] * 8,
    "walk": [(0, 0)] * 8,
    "bash": [(-2, 0), (-4, 1), (-6, 2), (-6, 2), (8, 0), (12, -1), (8, 0), (2, 0)],
    "aside": [(-3, 1), (-3, 1), (-2, 1), (-2, 2), (-3, 2), (-3, 1), (-4, 1), (-4, 1)],
    "stagger": [(-6, 1), (-9, 2), (-8, 2), (-6, 1), (-5, 1), (-4, 0), (-3, 0), (-2, 0)],
    "hit": [(-5, 0), (-7, 1), (-4, 1), (-2, 0), (-1, 0), (0, 0), (0, 0), (0, 0)],
}
TS_SHLD = {
    "idle": [(0, 0, 0)] * 8,
    "walk": [(1, 0, 0), (2, 1, 0), (1, 1, 0), (0, 0, 0), (-1, 0, 0), (-2, 1, 0), (-1, 1, 0), (0, 0, 0)],
    "bash": [(0, 0, 0), (-2, -2, 3), (-4, -4, 6), (-5, -6, 9), (12, -2, -4), (17, -2, -7), (11, -1, -3), (3, 0, 0)],
    "aside": [(-30, 8, 38), (-31, 8, 40), (-30, 9, 40), (-30, 9, 38), (-31, 8, 36), (-30, 8, 38), (-29, 9, 40), (-30, 8, 38)],
    "stagger": [(8, -10, -22), (10, -12, -26), (9, -11, -24), (7, -9, -20), (6, -7, -16), (4, -5, -12), (2, -3, -8), (1, -1, -4)],
    "hit": [(-6, 1, 5), (-9, 2, 8), (-4, 1, 4), (-1, 0, 1), (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0)],
}


def tar_offset(i, row):
    name = POSE["name"]
    if name in TS_BODY:
        return TS_BODY[name][i]
    return (0, 0)


def tar_hand(c, hnd):
    name = POSE["name"]
    X, Y = c["X"], c["Y"]
    if name == "aside":
        return (X + 14, Y + 20)  # a hand up to the face, dazed
    if name == "stagger":
        return (X + 13, Y + 26)
    return hnd


def _tar_layer(c, scorch=0):
    name, i = POSE["name"], c["i"]
    sx, sy, turn = TS_SHLD[name][i]
    X, Y = c["X"], c["Y"]
    cx, cy = X + 2 + sx, Y + 52 + sy - (2 if c["row"] == 1 and name == "walk" else 0)
    if c["rear"]:
        return TS_BACK if not scorch else tar_shield_img(scorch, i, back=True), cx, cy, turn
    return TS_SHIELD if not scorch else tar_shield_img(scorch, i), cx, cy, turn


def tar_weapon(c):
    """Front view: the shield stands in front of the body."""
    if c["rear"]:
        return
    name, i = POSE["name"], c["i"]
    scorch = {"aside": 2, "stagger": 1}.get(name, 0)
    lay, cx, cy, turn = _tar_layer(c, scorch)
    _paste(c["img"], lay, cx, cy, turn)


def tar_finish(c):
    """Seen from behind the shield is on the far side of the body: only its edges show."""
    name, i = POSE["name"], c["i"]
    img = c["img"]
    if c["rear"]:
        scorch = {"aside": 2, "stagger": 1}.get(name, 0)
        lay, cx, cy, turn = _tar_layer(c, scorch)
        _under(img, lay, cx, cy, turn)
    g = ImageDraw.Draw(img)
    X, Y = c["X"], c["Y"]
    rr = Random(900 + i * 7 + len(name))
    if name == "aside":
        # blue sparks crawl over the flung shield and a thread of smoke rises from the tar
        sx, sy, turn = TS_SHLD[name][i]
        for _ in range(7):
            a, b = X + 2 + sx + rr.randint(-14, 14), Y + 52 + sy + rr.randint(-18, 18)
            if 0 <= a < 144 and 0 <= b < 144 and img.getpixel((a, b))[3]:
                img.putpixel((a, b), rgb(rr.choice((ZAP[2], ZAP[3], ZAP[4]))))
        for k in range(5):
            a, b = X + 2 + sx - 4 + (k % 2) * (1 if i % 2 else -1), Y + 30 + sy - k * 4 - (i % 4)
            if 0 <= a < 144 and 0 <= b < 144:
                img.putpixel((a, b), (110, 104, 122, 120 - k * 18))
    if name == "stagger":
        # a few stars of ringing metal round the shield
        sx, sy, turn = TS_SHLD[name][i]
        if i < 4:
            for k in range(3):
                a, b = X + 14 + sx + rr.randint(-10, 12), Y + 40 + sy + rr.randint(-16, 4)
                if 0 <= a < 144 and 0 <= b < 144:
                    for da, db in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                        img.putpixel((a + da, b + db), rgb(LAMP[3] if (da, db) != (0, 0) else LAMP[4]))
    if name == "hit" and i < 3:
        # the tar spits where the blow lands
        for _ in range(6 - i * 2):
            a, b = X + 18 + rr.randint(-4, 14), Y + 30 + rr.randint(-10, 22)
            if 0 <= a < 144 and 0 <= b < 144:
                img.putpixel((a, b), rgb(TARB[1]))
                if a + 1 < 144:
                    img.putpixel((a + 1, b), rgb(I[3]))
    if name == "bash" and c["i"] in (4, 5):
        # dust pushed out from under the rim
        for k in range(4):
            a, b = X + 26 + k * 3 + (c["i"] - 4) * 4, Y + 66 + (k % 2)
            if 0 <= a < 144 and 0 <= b < 144:
                img.putpixel((a, b), rgb(M[4], ) if False else (139, 124, 112, 150 - k * 25))
    # tar stains on the boots and a drip trail on the cape
    for _ in range(3):
        a, b = X + rr.randint(-14, 14), Y + 36 + rr.randint(0, 20)
        if 0 <= a < 144 and 0 <= b < 144 and img.getpixel((a, b))[3] and not c["rear"] and False:
            img.putpixel((a, b), rgb(TARB[0]))


def make_tarshield():
    v = Variant(weapon=tar_weapon, hand=tar_hand, finish=tar_finish, offset=tar_offset)
    rows = [
        (0, "idle"), (1, "walk"), (2, "bash"), (3, "idle"), (4, "walk"), (5, "bash"),
        (0, "aside"), (0, "stagger"), (0, "hit"), (3, "aside"), (3, "stagger"), (3, "hit"),
    ]
    return v.posed(rows)




# ---------------------------------------------------------------- Rodbearer
def iron_rod(dr, hx, hy, ang, up=48, down=30, charge=0, spike=True, lit=0):
    """A lightning rod: a long iron shaft through (hx, hy) at `ang` degrees (up = finial end),
    banded every 12 px, a ring under a three pronged finial and a flanged spike at the foot.
    charge 0..3 blues the finial."""
    a = radians(ang)
    ca, sa = cos(a), sin(a)

    def P(u, v=0.0):
        return hx + u * ca - v * sa, hy + u * sa + v * ca

    def ln(col, w, *pts):
        dr.line([(px(x), px(y)) for x, y in pts], "#" + col, w)

    ln(K, 6, P(-down), P(up))
    ln(I[2], 4, P(-down), P(up))
    ln(I[5], 1, P(-down, -1.2), P(up, -1.2))
    ln(I[1], 1, P(-down, 1.4), P(up, 1.4))
    collars = list(range(-down + 9, up - 12, 13))  # forged collars
    for n_, u in enumerate(collars):
        on = lit and n_ >= len(collars) - lit  # the top ones glow as the rod fills
        ln(K, 7, P(u, 0), P(u + 3, 0))
        ln(ZAP[2] if on else I[4], 5, P(u, 0), P(u + 3, 0))
        ln(ZAP[4] if on else I[6], 1, P(u, -1.5), P(u + 2, -1.5))
    c0 = P(up - 8)  # ring that keeps the finial on
    dr.ellipse((px(c0[0] - 4), px(c0[1] - 4), px(c0[0] + 4), px(c0[1] + 4)), "#" + K)
    dr.ellipse((px(c0[0] - 3), px(c0[1] - 3), px(c0[0] + 3), px(c0[1] + 3)), "#" + I[4])
    dr.ellipse((px(c0[0] - 1), px(c0[1] - 1), px(c0[0] + 1), px(c0[1] + 1)), "#" + K)
    tip = (ZAP[2] if charge < 2 else ZAP[3]) if charge else I[6]
    ln(K, 5, P(up - 6), P(up + 10))
    ln(K, 5, P(up - 5), P(up + 4, -6))
    ln(K, 5, P(up - 5), P(up + 4, 6))
    ln(I[4], 3, P(up - 6), P(up + 10))
    ln(I[3], 2, P(up - 5), P(up + 4, -5))
    ln(I[3], 2, P(up - 5), P(up + 4, 5))
    for pt in (P(up + 10), P(up + 4, -6), P(up + 4, 6)):
        dr.point((px(pt[0]), px(pt[1])), "#" + tip)
    if spike:
        s0, s1 = P(-down + 6), P(-down - 7)
        ln(K, 8, P(-down + 9), P(-down + 5))
        ln(I[1], 6, P(-down + 9), P(-down + 5))  # flange
        ln(I[3], 1, P(-down + 9, -2), P(-down + 5, -2))
        ln(K, 5, s0, s1)
        ln(I[3], 3, s0, s1)
        dr.point((px(s1[0]), px(s1[1])), "#" + I[6])
    return P(-down - 7)


RB_PLANT = [  # (hand dx, hand dy from X, Y, angle, rod drawn)
    (16, 30, -98, True), (15, 20, -104, True), (13, 12, -100, True), (13, 8, -96, True),
    (15, 16, -90, True), (18, 26, -90, True), (20, 32, -89, True), (20, 32, -89, False),
]
RB_OFF = {  # hips dx, dy during the plant
    "plant": [(0, 0), (-1, 0), (-2, -1), (-2, -2), (1, 0), (3, 2), (4, 3), (3, 2)],
}


def rod_offset(i, row):
    if POSE["name"] == "plant":
        return RB_OFF["plant"][i]
    return (0, 0)


def rod_hand(c, hnd):
    X, Y, i = c["X"], c["Y"], c["i"]
    n = POSE["name"]
    if n.endswith("_nr"):
        return hnd
    if n == "plant":
        dx, dy, a, shown = RB_PLANT[i]
        return (X + dx, Y + dy) if shown else (X + 10, Y + 38)
    if n == "idle":
        return (X + 17, Y + 32)
    return (X + 15, Y + 33 + round(c["step"] * 2))


def rod_weapon(c):
    n, i = POSE["name"], c["i"]
    if n.endswith("_nr"):
        return  # the rod is planted: empty hands
    dr, X, Y = c["draw"], c["X"], c["Y"]
    hx, hy = c["hand"]
    rear = c["rear"]
    if n == "plant":
        a, shown = RB_PLANT[i][2], RB_PLANT[i][3]
        if not shown:
            return
        ang = a + (14 if rear else 0)
        iron_rod(dr, hx, hy, ang)
    elif n == "idle":
        iron_rod(dr, hx, hy, -90 + (-8 if rear else 0))
    else:
        iron_rod(dr, hx, hy, -64 + c["step"] * 7 + (-10 if rear else 0), up=46, down=28)


def rod_front(c):
    """An earthing chain from the belt to the ground, links swinging."""
    dr, X, Y, i = c["draw"], c["X"], c["Y"], c["i"]
    sw = [0, 1, 2, 1, 0, -1, -2, -1][i] if POSE["name"] == "walk" else [0, 0, 1, 1, 0, 0, -1, -1][i]
    pts = []
    for k in range(8):
        t = k / 7
        pts.append((X - 12 - 2 * t + sw * t, Y + 46 + t * 19))
    for k, (x, y) in enumerate(pts):
        dr.rectangle((px(x - 1), px(y), px(x + 1), px(y + 2)), "#" + (K if k % 2 else I[1]))
        dr.point((px(x), px(y + 1)), "#" + (I[5] if k % 2 else I[3]))
    dr.polygon([(px(X - 17 + sw), px(Y + 65)), (px(X - 11 + sw), px(Y + 65)), (px(X - 14 + sw), px(Y + 69))], "#" + K)  # the spike it drags
    dr.point((px(X - 15 + sw), px(Y + 66)), "#" + I[4])
    # spare rods on the back: three finials over the near shoulder
    for k, (a, b) in enumerate(((-21, 4), (-15, 1))):
        x0, y0 = X + a, Y + b + 12
        dr.line([(px(x0), px(y0 + 8)), (px(x0 + 1), px(y0 - 6))], "#" + K, 5)
        dr.line([(px(x0), px(y0 + 8)), (px(x0 + 1), px(y0 - 6))], "#" + I[2], 3)
        dr.point((px(x0), px(y0 - 5)), "#" + I[5])
        dr.line([(px(x0 - 2), px(y0 - 7)), (px(x0 + 1), px(y0 - 11)), (px(x0 + 4), px(y0 - 7))], "#" + K, 2)
        dr.point((px(x0 + 1), px(y0 - 11)), "#" + I[6])
    # copper wire on the forearm guard
    for k in range(2):
        dr.line([(px(X + 21 + k * 3), px(Y + 31)), (px(X + 23 + k * 3), px(Y + 36))], "#" + R[3], 1)


def rod_back(c):
    dr, X, Y = c["draw"], c["X"], c["Y"]
    # the rack: spare rods strapped across the back. Two stand up past the near shoulder, the
    # others stop under the neck so they never cross the helm.
    for k, (x0, top, bot) in enumerate(((-20, 6, 52), (-16, 9, 55), (-6, 30, 62), (15, 24, 58))):
        dr.line([(px(X + x0), px(Y + bot)), (px(X + x0 + (1 if x0 < 0 else 0)), px(Y + top))], "#" + K, 5)
        dr.line([(px(X + x0), px(Y + bot)), (px(X + x0 + (1 if x0 < 0 else 0)), px(Y + top))], "#" + I[2 + (k % 2)], 3)
        dr.line([(px(X + x0 - 1), px(Y + bot - 2)), (px(X + x0 - 1), px(Y + top + 1))], "#" + I[5], 1)
        if top < 20:
            dr.line([(px(X + x0 - 2), px(Y + top - 1)), (px(X + x0 + 1), px(Y + top - 5)), (px(X + x0 + 4), px(Y + top - 1))], "#" + K, 2)
            dr.point((px(X + x0 + 1), px(Y + top - 5)), "#" + I[6])
    for yy in (34, 48):
        dr.line([(px(X - 22), px(Y + yy)), (px(X + 19), px(Y + yy + 6))], "#" + K, 4)
        dr.line([(px(X - 22), px(Y + yy)), (px(X + 19), px(Y + yy + 6))], "#" + T[3], 2)
    sw = [0, 0, 1, 1, 0, 0, -1, -1][c["i"]]
    for k in range(4):
        dr.rectangle((px(X + 12 + sw * k / 3), px(Y + 56 + k * 4), px(X + 14), px(Y + 58 + k * 4)), "#" + (K if k % 2 else I[2]))


def rod_finish(c):
    n, i, img = POSE["name"], c["i"], c["img"]
    X, Y = c["X"], c["Y"]
    if n == "plant" and i in (5, 6):
        for k in range(7):  # dust thrown out as the spike goes in
            a = X + 20 + (k - 3) * 4 + (i - 5) * (k - 3)
            b = 108 - (k % 3) - (i - 5) * 2
            if 0 <= a < 144 and 0 <= b < 144:
                img.putpixel((a, b), (139, 124, 112, 190 - 20 * abs(k - 3)))
                if b - 1 >= 0:
                    img.putpixel((a, b - 1), (170, 154, 137, 110))


def make_rodbearer():
    v = Variant(weapon=rod_weapon, hand=rod_hand, front=rod_front, back=rod_back, finish=rod_finish, offset=rod_offset)
    return v.posed([
        (0, "idle"), (1, "walk"), (2, "plant"), (3, "idle"), (4, "walk"), (5, "plant"),
        (0, "idle_nr"), (1, "walk_nr"), (3, "idle_nr"), (4, "walk_nr"),
    ])




# ---------------------------------------------------------------- Crossbowman
def crossbow(dr, hx, hy, ang, cocked=True, bolt=True, rear=False, glint=0, flash=0):
    """A crossbow through (hx, hy), the fore grip, aimed `ang` degrees below the horizon.
    From the front it is seen in profile: a stock, the steel prod standing as a short bar at
    the far end, the string as a narrow wedge back to the nut. From behind the prod is a wide
    bar across the far end."""
    a = radians(ang)
    ca, sa = cos(a), sin(a)

    def P(u, v=0.0):
        return hx + u * ca - v * sa, hy + u * sa + v * ca

    def ln(col, w, *pts):
        dr.line([(px(x), px(y)) for x, y in pts], "#" + col, w)

    L1 = 20 if not rear else 14  # prod end
    ln(K, 6, P(-23), P(L1 + 2))
    ln(T[4], 4, P(-22), P(L1))
    ln(T[5], 1, P(-22, -1.5), P(L1, -1.5))
    ln(T[2], 1, P(-22, 1.5), P(L1, 1.5))
    # butt plate, and the cheek of the stock
    ln(K, 8, P(-25), P(-20))
    ln(T[3], 6, P(-24), P(-21))
    # steel track and the lock under the stock
    ln(I[3], 1, P(-9, -2), P(L1, -2))
    bx0, by0 = P(-12, 2)
    dr.rectangle((px(bx0 - 3), px(by0), px(bx0 + 3), px(by0 + 5)), "#" + K)
    dr.rectangle((px(bx0 - 2), px(by0 + 1), px(bx0 + 2), px(by0 + 4)), "#" + I[3])
    dr.point((px(bx0 - 2), px(by0 + 1)), "#" + I[6])
    ln(I[1], 1, (bx0 + 1, by0 + 5), (bx0 + 2, by0 + 8))  # trigger
    if not rear:
        tip0, tip1 = P(L1 - 2, -8), P(L1 - 2, 8)
        mid = P(L1 + 2, 0)
        ln(K, 5, tip0, mid, tip1)
        ln(I[3], 3, tip0, mid, tip1)
        ln(I[5], 1, (tip0[0] - 1, tip0[1]), (mid[0] - 1, mid[1] - 1))
        # stirrup ring at the foot of the prod
        st = P(L1 - 2, 11)
        dr.ellipse((px(st[0] - 3), px(st[1] - 3), px(st[0] + 3), px(st[1] + 3)), "#" + K)
        dr.ellipse((px(st[0] - 2), px(st[1] - 2), px(st[0] + 2), px(st[1] + 2)), "#" + I[4])
        dr.ellipse((px(st[0] - 1), px(st[1] - 1), px(st[0] + 1), px(st[1] + 1)), "#" + K)
        nut = P(-8)
        if cocked:
            ln(HEMP[3], 1, tip0, nut, tip1)
        else:
            ln(HEMP[3], 1, tip0, tip1)
    else:
        tip0, tip1 = P(L1, -13), P(L1, 13)
        mid = P(L1 + 4, 0)
        ln(K, 5, tip0, mid, tip1)
        ln(I[3], 3, tip0, mid, tip1)
        ln(I[5], 1, tip0, mid)
        if not cocked:
            ln(HEMP[3], 1, tip0, tip1)
        else:
            ln(HEMP[3], 1, tip0, P(-8), tip1)
    if bolt:
        b0, b1 = P(-10, -3), P(L1 + 9, -3)
        ln(K, 3, b0, b1)
        ln(I[5], 1, b0, b1)
        ln(LINEN[3], 1, P(-10, -3), P(-6, -3))
        hd = P(L1 + 9, -3)
        dr.point((px(hd[0]), px(hd[1])), "#" + I[6])
        if glint:
            for k in range(glint):
                dr.point((px(hd[0] + 1 + k), px(hd[1] - 1 - k)), "#" + LAMP[3 + (k % 2)])
                dr.point((px(hd[0] + 1 + k), px(hd[1] + 1 + k)), "#" + LAMP[3])
            dr.point((px(hd[0] + 1), px(hd[1])), "#" + LAMP[4])
    if flash:
        f0 = P(L1 + 10, 0)
        for k in range(6):
            aa = k * pi / 3
            dr.line([(px(f0[0]), px(f0[1])), (px(f0[0] + cos(aa) * (6 + flash * 3)), px(f0[1] + sin(aa) * (4 + flash * 2)))], "#" + LAMP[2 + (k % 2)], 1)
        dr.point((px(f0[0]), px(f0[1])), "#" + LAMP[4])
    return P(L1 + 9, -3)


XB_AIM = [0, 0, 1, 1, 0, 0, -1, -1]
XB_SHOT = [  # (angle, grip dx, grip dy, cocked, bolt, flash)
    (2, 23, 27, False, False, 3), (4, 23, 28, False, False, 1), (8, 24, 30, False, False, 0), (14, 24, 33, False, False, 0),
    (46, 21, 40, False, False, 0), (52, 20, 42, False, False, 0), (26, 23, 36, True, True, 0), (14, 26, 31, True, True, 0),
]
XB_HIT = [(34, 19, 38), (40, 18, 40), (30, 20, 38), (22, 22, 35), (16, 24, 33), (14, 25, 32), (13, 26, 31), (12, 26, 31)]
XB_BODY = {
    "aim": [(0, 0)] * 8,
    "warn": [(0, 0), (1, 0), (1, 1), (2, 1), (2, 1), (3, 2), (3, 2), (3, 2)],
    "shot": [(-3, -1), (-3, 0), (-2, 0), (-1, 0), (0, 1), (0, 2), (0, 1), (0, 0)],
    "hit": [(-6, 0), (-8, 1), (-5, 1), (-3, 0), (-2, 0), (-1, 0), (0, 0), (0, 0)],
}


def xb_offset(i, row):
    n = POSE["name"]
    return XB_BODY[n][i] if n in XB_BODY else (0, 0)


def xb_pose(i):
    """(angle, grip dx, grip dy, cocked, bolt, flash, glint) for this pose and frame."""
    n = POSE["name"]
    if n == "aim":
        return 12, 26, 30 + XB_AIM[i], True, True, 0, 0
    if n == "warn":
        return 12 + (i + 1) // 2, 27 + (i > 2), 31 + (i > 4), True, True, 0, 1 + i // 3
    if n == "shot":
        a, gx, gy, cock, bolt, fl = XB_SHOT[i]
        return a, gx, gy, cock, bolt, fl, 0
    a, gx, gy = XB_HIT[i]
    return a, gx, gy, True, True, 0, 0


def xb_hand(c, hnd):
    a, gx, gy = xb_pose(c["i"])[:3]
    return (c["X"] + gx, c["Y"] + gy)


def xb_weapon(c):
    ang, gx, gy, cocked, bolt, flash, glint = xb_pose(c["i"])
    hx, hy = c["hand"]
    if c["rear"]:
        crossbow(c["draw"], hx - 6, hy - 6, -38 + (ang - 12) * 0.6, cocked, bolt, True, glint, 0)
    else:
        crossbow(c["draw"], hx, hy, ang, cocked, bolt, False, glint, flash)


def xb_front(c):
    """A bandolier of bolts across the chest and a flat leather quiver peeking over the shoulder."""
    dr, X, Y = c["draw"], c["X"], c["Y"]
    pts = [(X - 14, Y + 27), (X - 2, Y + 35), (X + 9, Y + 48)]
    dr.line([(px(x), px(y)) for x, y in pts], "#" + K, 5)
    dr.line([(px(x), px(y)) for x, y in pts], "#" + T[4], 3)
    for k in range(5):
        x = pts[0][0] + (pts[2][0] - pts[0][0]) * (k + 0.5) / 5.5
        y = pts[0][1] + (pts[2][1] - pts[0][1]) * (k + 0.5) / 5.5
        dr.line([(px(x), px(y) - 1), (px(x), px(y) - 4)], "#" + K, 3)
        dr.line([(px(x), px(y)), (px(x), px(y) - 3)], "#" + I[4], 1)
        dr.point((px(x), px(y) - 4), "#" + LINEN[3])
    for k, (a, b) in enumerate(((-21, 1), (-17, -2))):
        dr.line([(px(X + a), px(Y + b + 14)), (px(X + a + 1), px(Y + b))], "#" + K, 4)
        dr.line([(px(X + a), px(Y + b + 14)), (px(X + a + 1), px(Y + b))], "#" + T[3], 2)
        dr.line([(px(X + a + 1), px(Y + b - 1)), (px(X + a + 1), px(Y + b - 6))], "#" + LINEN[2], 1)
        dr.line([(px(X + a), px(Y + b - 6)), (px(X + a + 2), px(Y + b - 4))], "#" + LINEN[3], 1)


def xb_back(c):
    dr, X, Y = c["draw"], c["X"], c["Y"]
    dr.line([(px(X - 8), px(Y + 28)), (px(X + 8), px(Y + 60))], "#" + K, 9)
    dr.line([(px(X - 8), px(Y + 28)), (px(X + 8), px(Y + 60))], "#" + T[3], 7)
    dr.line([(px(X - 9), px(Y + 29)), (px(X + 7), px(Y + 60))], "#" + T[5], 1)
    for k in range(4):
        x0 = X - 10 + k * 3
        dr.line([(px(x0), px(Y + 29)), (px(x0 - 1), px(Y + 20 - k % 2))], "#" + K, 3)
        dr.line([(px(x0), px(Y + 28)), (px(x0 - 1), px(Y + 21 - k % 2))], "#" + LINEN[1 + k % 3], 1)
    dr.line([(px(X - 16), px(Y + 28)), (px(X + 14), px(Y + 40))], "#" + K, 4)
    dr.line([(px(X - 16), px(Y + 28)), (px(X + 14), px(Y + 40))], "#" + T[4], 2)


def xb_finish(c):
    n, i, img = POSE["name"], c["i"], c["img"]
    if n == "shot" and i in (0, 1) and not c["rear"]:
        X, Y = c["X"], c["Y"]
        for k in range(5):  # a puff of smoke off the prod and the string
            a, b = X + 48 + k * 2 + i * 3, Y + 28 - k + i * -2
            if 0 <= a < 144 and 0 <= b < 144:
                img.putpixel((a, b), (150, 144, 160, 150 - k * 22))


def make_crossbowman():
    v = Variant(weapon=xb_weapon, hand=xb_hand, front=xb_front, back=xb_back, finish=xb_finish, offset=xb_offset)
    return v.posed([
        (0, "aim"), (0, "warn"), (0, "shot"), (3, "aim"), (3, "warn"), (3, "shot"), (0, "hit"), (3, "hit"),
    ])




# ---------------------------------------------------------------- the planted rod
RDW, RDH = 208, 224
RDG = (104, 172)  # ground point of the spike in every cell
RD_TOP = (104, 63)  # the finial, where lightning lands
RD_FRAMES = 6


def zig(p0, p1, rr, step=7, jit=4):
    """A jagged path from p0 to p1."""
    n = max(2, int(hypot(p1[0] - p0[0], p1[1] - p0[1]) // step))
    pts = [p0]
    for k in range(1, n):
        t = k / n
        pts.append((p0[0] + (p1[0] - p0[0]) * t + rr.randint(-jit, jit), p0[1] + (p1[1] - p0[1]) * t + rr.randint(-jit // 2, jit // 2)))
    pts.append(p1)
    return pts


def zap_line(pts, wide=1, glow=True):
    """White core, cyan edge, a faint halo, painted straight into the working image."""
    global im, d
    if glow:
        blend([[(x + dx, y + dy) for x, y in pts] + [(x + dx + 1, y + dy + 1) for x, y in reversed(pts)] for dx, dy in ((-2, 0), (2, 0))], ZAP[1], 70)
    line(ZAP[1], 3 + wide, *pts)
    line(ZAP[3], 1 + wide, *pts)
    line(ZAP[4], max(1, wide - 1) if wide > 1 else 1, *pts)


def glow_ball(cx, cy, r, alpha=120):
    global im, d
    lay = Image.new("RGBA", im.size)
    ld = ImageDraw.Draw(lay)
    for rad, a in ((r, alpha // 4), (r * 2 // 3, alpha // 2), (r // 3, alpha)):
        ld.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), (*bytes.fromhex(ZAP[2 if rad > r // 2 else 3]), a))
    im = Image.alpha_composite(im, lay)
    d = ImageDraw.Draw(im)


def rod_cell(row, k):
    """Row 0 planted and waiting (the collars lit 0..3 in cells 0..3 of row 3), row 1 a bolt
    lands on it, row 2 it lets go, row 3 four charge states."""
    global im, d
    begin(RDW, RDH, 4100 + row * 10 + k)
    rr = Random(7700 + row * 31 + k)
    gx, gy = RDG
    scorched = row == 2 and k >= 4
    charge = {0: 0, 1: 1, 2: 3, 3: k}[row]
    lit = {0: 0, 1: 1, 2: 3, 3: k}[row]
    # footing: a mound of mud with four stones, the spike goes in between them
    for _ in range(46):
        a, b = rr.randint(-14, 14), rr.randint(-5, 5)
        if (a / 14) ** 2 + (b / 5) ** 2 < 1:
            put(gx + a, gy + b, [M[1], M[2], M[2], M[3]][rr.randint(0, 3)])
    for sx_, sy_, sw in ((-11, 1, 4), (9, 2, 3), (-4, 5, 3), (4, -3, 3)):
        oval(K, gx + sx_, gy + sy_, sw, 2)
        oval(S[3], gx + sx_, gy + sy_, sw - 1, 1)
        dot(S[5], gx + sx_ - 1, gy + sy_ - 1)
    if row == 2 and k == 5:
        # all that is left: the rod bent over in the mud, scorched
        iron_rod(d, gx + 12, gy - 6, -168, up=40, down=34, spike=False)
        for _ in range(60):
            a, b = rr.randint(-26, 30), rr.randint(-8, 8)
            if (a / 30) ** 2 + (b / 9) ** 2 < 1:
                put(gx + a, gy + b, [K, "1d1520", "2e2028"][rr.randint(0, 2)], 200)
        for j in range(4):
            for q in range(5):
                put(gx + 14 + rr.randint(-2, 2) + j, gy - 12 - q * 5 - j * 2, "6d6159", 130 - q * 22)
        return im
    sway = 0
    iron_rod(d, gx, gy - 25, -90, up=74, down=18, charge=charge, lit=lit)
    if scorched:
        for _ in range(70):
            a, b = rr.randint(gx - 4, gx + 4), rr.randint(RD_TOP[1] + 4, gy - 8)
            c0 = im.getpixel((a, b))
            if c0[3]:
                put(a, b, rr.choice((K, "1d1520", "2e2028")))
    if row == 0:
        # a few static pinpricks along the shaft, never the same ones twice
        for _ in range(2 + k % 2):
            y0 = rr.randint(RD_TOP[1] + 6, gy - 30)
            put(gx + rr.choice((-3, 3)), y0, ZAP[3], 220)
        if k in (2, 3):
            put(RD_TOP[0] + rr.randint(-5, 5), RD_TOP[1] - rr.randint(0, 3), ZAP[2], 200)
    if row == 1:
        # frames: 0 the bolt, 1 bolt thinner and the head flares, 2 the charge runs down, 3 to 5 it drains
        if k <= 1:
            top = (RD_TOP[0] + rr.randint(-14, -8), 0)
            main = zig(top, (RD_TOP[0], RD_TOP[1] - 2), rr, 8, 5)
            zap_line(main, 2 if k == 0 else 1)
            if k == 0:
                zap_line(zig(main[len(main) // 2], (RD_TOP[0] + 26, RD_TOP[1] - 10), rr, 7, 3), 1, False)
            glow_ball(*RD_TOP, 20 if k == 0 else 15, 150)
        if k == 2:
            glow_ball(*RD_TOP, 12, 110)
            path = zig((RD_TOP[0], RD_TOP[1] + 6), (gx, gy - 12), rr, 7, 4)
            for x_, y_ in path:
                put(px(x_), px(y_), ZAP[4])
                put(px(x_) + 1, px(y_), ZAP[2], 180)
        if k >= 3:
            glow_ball(*RD_TOP, 10 - (k - 3) * 3, 90 - (k - 3) * 30)
            for _ in range(5 - k):
                y0 = rr.randint(RD_TOP[1] + 8, gy - 20)
                put(gx + rr.choice((-3, 3)), y0, ZAP[3], 200)
                put(gx + rr.choice((-4, 4)), y0 + 1, ZAP[2], 140)
        if k <= 2:
            for _ in range(6):  # sparks thrown off the finial
                a = rr.uniform(0, 2 * pi)
                rd = rr.randint(8, 18)
                put(px(RD_TOP[0] + cos(a) * rd), px(RD_TOP[1] + sin(a) * rd), ZAP[4 - rr.randint(0, 2)])
    if row == 2:
        # k 0: the rod flares white. 1..4 a ring runs out to 90 ground units (a 2:1 ellipse, radius 96 on screen)
        radii = [0, 28, 58, 88, 96, 0][k]
        if k <= 1:
            glow_ball(gx, gy - 56, 28 if k == 0 else 22, 200)
            line(ZAP[4], 3, (gx, gy - 24), (gx, RD_TOP[1] + 8))
        if radii:
            pts = []
            for a in range(0, 360, 6):
                j = rr.randint(-2, 2)
                pts.append((gx + (radii + j) * cos(radians(a)), gy + (radii + j) * sin(radians(a)) / 2))
            fade = k >= 4
            for x_, y_ in pts:
                if fade and rr.random() < 0.45:
                    continue
                put(px(x_), px(y_), ZAP[4] if not fade else ZAP[2])
                put(px(x_), px(y_) + 1, ZAP[1], 200)
                if rr.random() < 0.5:
                    put(px(x_), px(y_) - 1, ZAP[2], 150)
            if not fade:
                blend([[(x_ , y_ ) for x_, y_ in pts]], ZAP[1], 38)
            nA = 8 if k < 4 else 4
            for q in range(nA):
                a = radians(q * 360 / nA + 20 + k * 11)
                end = (gx + radii * 0.97 * cos(a), gy + radii * 0.97 * sin(a) / 2)
                zap_line(zig((gx, gy - 2), end, rr, 8, 3), 1 if k < 3 else 0, False)
            if k == 1:
                glow_ball(gx, gy - 4, 16, 160)
    return im


def make_rod_anim():
    sheet = Image.new("RGBA", (RDW * RD_FRAMES, RDH * 4))
    for row in range(4):
        for k in range(RD_FRAMES if row < 3 else 4):
            sheet.alpha_composite(rod_cell(row, k), (k * RDW, row * RDH))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_rod_anim", sheet)




# ============================================ chapter 3 scale-up: structures
# Same projection as the crane: u runs up-left, v runs up-right, z is height, the lit
# face looks down-left (plane v = const) and the shaded face down-right (plane u = const).
class IW:
    def __init__(self, o):
        self.o = o

    def P(self, u, v, z=0):
        return (self.o[0] - u + v, self.o[1] - 0.5 * (u + v) - z)

    def Lf(self, v):
        """The wall plane v = const: x runs along u, as `Face` expects."""
        return Face((self.o[0] + v, self.o[1] - 0.5 * v), -1)

    def Rf(self, u):
        """The wall plane u = const: x runs along v."""
        return Face((self.o[0] - u, self.o[1] - 0.5 * u), 1)


def itop(W, u0, u1, v0, v1, z, c):
    poly(c, W.P(u0, v0, z), W.P(u1, v0, z), W.P(u1, v1, z), W.P(u0, v1, z))


def iedge(W, pts, c=K, w=1):
    line(c, w, *[W.P(*p) for p in pts])


def iplanks(W, u0, u1, v0, v1, z, base, dark, light, seed, along="u"):
    """A deck top: planks running along u (or v), seams, a few nail dots and knots."""
    rr = Random(seed)
    itop(W, u0, u1, v0, v1, z, base)
    if along == "u":
        v = v0 + 4
        while v < v1:
            line(dark, 1, W.P(u0, v, z), W.P(u1, v, z))
            line(light, 1, W.P(u0, v + 1, z), W.P(u1, v + 1, z))
            u = u0 + rr.randint(6, 24)
            while u < u1 - 4:
                line(dark, 1, W.P(u, v - 3, z), W.P(u, v, z))
                u += rr.randint(18, 40)
            v += 4
    else:
        u = u0 + 4
        while u < u1:
            line(dark, 1, W.P(u, v0, z), W.P(u, v1, z))
            line(light, 1, W.P(u + 1, v0, z), W.P(u + 1, v1, z))
            v = v0 + rr.randint(6, 24)
            while v < v1 - 4:
                line(dark, 1, W.P(u - 3, v, z), W.P(u, v, z))
                v += rr.randint(18, 40)
            u += 4
    for _ in range(max(2, int((u1 - u0) * (v1 - v0) / 600))):
        a = W.P(rr.randint(u0 + 2, u1 - 2), rr.randint(v0 + 2, v1 - 2), z)
        dot(dark, a[0], a[1])


def post(W, u, v, z0, z1, wd=4, lit=True, seed=1):
    """A square timber post standing at (u, v)."""
    f = W.Lf(v - wd / 2)
    timber(f, u - wd // 2, z0, wd, z1 - z0, lit, seed)
    # the shaded side
    g = W.Rf(u - wd / 2)
    rect(g, v - wd / 2, z0, wd, z1 - z0, T[1])
    rect(g, v - wd / 2, z0, 1, z1 - z0, K)


def handrail(W, pts, z, h=18, posts=True, col=HEMP[1], seed=3):
    """A rail along a path of (u, v) points: posts every few px and a rope-wrapped top bar."""
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(hypot(b[0] - a[0], b[1] - a[1]) // 18))
        for k in range(n + 1):
            u = a[0] + (b[0] - a[0]) * k / n
            v = a[1] + (b[1] - a[1]) * k / n
            if posts:
                p0, p1 = W.P(u, v, z), W.P(u, v, z + h)
                line(K, 3, p0, p1)
                line(T[4], 1, (p0[0] - 1, p0[1]), (p1[0] - 1, p1[1]))
        line(K, 3, W.P(a[0], a[1], z + h), W.P(b[0], b[1], z + h))
        line(col, 1, W.P(a[0], a[1], z + h + 0.5), W.P(b[0], b[1], z + h + 0.5))
        line(T[2], 1, W.P(a[0], a[1], z + h * 0.5), W.P(b[0], b[1], z + h * 0.5))


def istair_v(W, v_foot, v_top, u0, u1, z_top, seed=1):
    """A stair that climbs toward larger v (up-right), so it comes down toward the viewer's
    left. The shaded side (plane u = u0) shows the stepped profile, the treads show from above."""
    n = max(6, int(z_top // 9))
    dv = (v_top - v_foot) / n
    dz = z_top / n
    R = W.Rf(u0)
    rr = Random(seed)
    for s in range(n - 1, -1, -1):  # the high steps are far, draw them first
        va, vb = v_foot + s * dv, v_foot + (s + 1) * dv
        z = (s + 1) * dz
        rect(R, va - 0.5, 0, vb - va + 1, z, K)
        rect(R, va, 1, vb - va - 0.5, z - 1, [T[1], T[2]][s % 2])
        rect(R, va, z - 2, vb - va, 2, T[2])
        itop(W, u0, u1, va, vb, z, T[4] if s % 2 else T[3])
        line(K, 1, W.P(u0, va, z), W.P(u1, va, z))
        line(T[5], 1, W.P(u0, vb, z + 0.5), W.P(u1, vb, z + 0.5))
        line(T[5], 1, W.P(u0, va, z), W.P(u0, vb, z))
        for _ in range(2):
            a = W.P(rr.uniform(u0 + 1, u1 - 1), rr.uniform(va + 1, vb - 1), z)
            dot(T[1], a[0], a[1])
    # the open side toward the viewer gets a handrail on posts
    for k in range(0, n + 1, 2):
        v = v_foot + k * dv
        z = k * dz
        p0, p1 = W.P(u0 + 1, v, z), W.P(u0 + 1, v, z + 20)
        line(K, 3, p0, p1)
        line(T[4], 1, (p0[0] - 1, p0[1]), (p1[0] - 1, p1[1]))
    r0, r1 = W.P(u0 + 1, v_foot, 20), W.P(u0 + 1, v_top, z_top + 20)
    line(K, 3, r0, r1)
    line(HEMP[1], 1, (r0[0], r0[1] - 0.5), (r1[0], r1[1] - 0.5))


# ------------------------------------------------------------------ sluice gate
SLW, SLH = 208, 176
SLO = (122, 150)
SL_FRAMES = 5


def sluice_frame(k):
    """The little sluice gate for the warehouse yard: a stone head wall with a slot, a timber
    gate in iron guides, a frame with a hand winch. k 0 closed, 1 and 2 opening, 3 and 4 open
    with the water running (two frames of foam)."""
    begin(SLW, SLH, 5200 + k)
    W_ = IW(SLO)
    rr = Random(5200 + k)
    Wd, Th, Hw = 62, 22, 46  # wall length along u, thickness along v, height
    ox0, ox1, oz0, oz1 = 20, 42, 5, 36  # the slot
    raise_ = [0, 11, 22, 31, 31][k]
    # water spilling in front when open, drawn first so the wall stands on it
    if k >= 3:
        spread = [(ox0 + 2, 0), (ox1 - 2, 0), (ox1 + 16, -26), (ox1 + 22, -48), (ox0 - 20, -52), (ox0 - 14, -30)]
        blend([[W_.P(u, v, 0) for u, v in spread]], W[4], 150)
        inner = [(ox0 + 5, 0), (ox1 - 5, 0), (ox1 + 6, -22), (ox0 - 4, -22)]
        blend([[W_.P(u, v, 0) for u, v in inner]], W[6], 120)
        for _ in range(28):
            u, v = rr.randint(ox0 - 10, ox1 + 14), rr.randint(-48, -2)
            p = W_.P(u, v, 0)
            if hf(int(p[0]), int(p[1]), k) > 0.45:
                dot(W[7] if (u + v + k) % 3 else W[6], p[0], p[1])
        for q in range(3):  # ripple arcs
            v = -16 - q * 12 - (k % 2) * 3
            line(W[6], 1, W_.P(ox0 - 4 - q * 3, v, 0), W_.P(ox1 + 4 + q * 3, v, 0))
    # the wall: lit front face, shaded end face, a top with a coping
    L, R = W_.Lf(0), W_.Rf(0)
    masonry(L, Wd, Hw, True, 5210, damp=14)
    masonry(R, Th, Hw, False, 5211, damp=14)
    quoins(L, Hw, True, 5212, 7)
    itop(W_, 0, Wd, 0, Th, Hw, S[4])
    iedge(W_, [(0, 0, Hw), (Wd, 0, Hw)], S[6])
    iedge(W_, [(0, 0, Hw), (0, Th, Hw)], S[5])
    for q in range(0, Wd, 9):
        a = W_.P(q, rr.randint(3, Th - 3), Hw)
        dot(S[3], a[0], a[1])
    # the slot, dark, with wet stone around it; the gate climbs inside iron guides
    rect(L, ox0 - 2, oz0 - 2, ox1 - ox0 + 4, oz1 - oz0 + 4, K)
    rect(L, ox0, oz0, ox1 - ox0, oz1 - oz0, "0b0f1a")
    rect(L, ox0, oz0, ox1 - ox0, 2, W[1])
    for gu in (ox0 - 3, ox1 + 1):
        rect(L, gu - 1, oz0 - 3, 6, oz1 - oz0 + 7, K)
        rect(L, gu, oz0 - 2, 4, oz1 - oz0 + 5, I[2])
        rect(L, gu, oz0 - 2, 1, oz1 - oz0 + 5, I[5])
        for z in range(oz0, oz1, 8):
            wdot(L, gu + 2, z, I[6])
    # the gate itself: three planks wide, bound with two iron straps, in front of the wall
    gz0, gz1 = oz0 + raise_ - 1, oz1 + raise_ + 1
    gl = W_.Lf(-1.5)
    if raise_ < oz1 - oz0 + 10:
        rect(gl, ox0 - 1, gz0, ox1 - ox0 + 2, gz1 - gz0, K)
        for q, uu in enumerate(range(ox0, ox1, 7)):
            wd = min(7, ox1 - uu)
            rect(gl, uu, gz0 + 1, wd - 1, gz1 - gz0 - 2, [T[3], T[2], T[3]][q % 3])
            rect(gl, uu, gz0 + 1, 1, gz1 - gz0 - 2, T[5])
            rect(gl, uu + wd - 1, gz0 + 1, 1, gz1 - gz0 - 2, T[0])
        for zz in (gz0 + 5, gz1 - 9):
            rect(gl, ox0, zz, ox1 - ox0, 3, I[1])
            rect(gl, ox0, zz + 2, ox1 - ox0, 1, I[3])
            for uu in (ox0 + 3, (ox0 + ox1) // 2, ox1 - 4):
                wdot(gl, uu, zz + 1, I[6])
        # tar weeping from the top edge
        for uu in range(ox0 + 1, ox1 - 1, 5):
            for j in range(rr.randint(3, 9)):
                wdot(gl, uu, gz1 - 3 - j, TARB[0])
    # lifting stem: an iron rod from the gate to the winch
    stem_x = 31
    line(K, 4, W_.P(stem_x, -2, gz1), W_.P(stem_x, -2, Hw + 40))
    line(I[3], 2, W_.P(stem_x, -2, gz1), W_.P(stem_x, -2, Hw + 40))
    for z in range(gz1 + 4, Hw + 40, 6):
        a = W_.P(stem_x, -2, z)
        dot(I[1], a[0] + 1, a[1])
    # the frame over the wall: two posts, a crossbeam and a hand wheel, as in the crane yard
    fr = W_.Lf(-3)
    for uu in (ox0 - 5, ox1 + 3):
        timber(fr, uu, Hw - 2, 5, 52, True, 5220 + uu)
    timber(fr, ox0 - 7, Hw + 46, ox1 - ox0 + 16, 6, True, 5230)
    wheel(fr, stem_x, Hw + 24, 12, spokes=6, rim=2, c1=T[2], c2=T[5], ang0=11 + k * 17)
    c = fr(stem_x, Hw + 24)
    oval(K, c[0], c[1], 3, 3)
    oval(I[4], c[0], c[1], 2, 2)
    hx, hy = fr(stem_x + 11 * cos(radians(11 + k * 17 + 90)), Hw + 24 + 11 * sin(radians(11 + k * 17 + 90)))
    line(K, 3, (hx, hy), (hx + 1, hy - 5))
    oval(T[5], hx + 1, hy - 6, 2, 2)
    # rain weep on the wall below the slot and the green line of the waterway
    if k < 3:
        for uu in (ox0 + 3, ox0 + 10, ox1 - 3):
            for j in range(rr.randint(4, 9)):
                wdot(L, uu, oz0 + 2 + j * 0, "1d2b2e") if False else None
        for uu in range(ox0, ox1, 4):
            wdot(L, uu + 1, oz0 - 3, ALG[1])
            wdot(L, uu, oz0 - 4, ALG[2])
    return im


def make_sluice():
    sheet = Image.new("RGBA", (SLW * SL_FRAMES, SLH))
    for k in range(SL_FRAMES):
        sheet.alpha_composite(sluice_frame(k), (k * SLW, 0))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_sluice_gate", sheet)




def istair(W, u_foot, u_top, v0, v1, z_top, rail=True, seed=1, steps=None):
    """A solid timber stair that climbs toward smaller u (to the deck), seen from the lit side.
    Fewer, bigger steps than the slope would suggest, so each one reads at game size."""
    n = steps or max(5, int(z_top // 9))
    du = (u_foot - u_top) / n
    dz = z_top / n
    L = W.Lf(v0)
    rr = Random(seed)
    for s in range(n):
        ua, ub = u_foot - s * du, u_foot - (s + 1) * du  # step covers ub..ua
        z = (s + 1) * dz
        rect(L, ub - 0.5, 0, ua - ub + 1, z, K)
        rect(L, ub, 1, ua - ub - 0.5, z - 1, [T[2], T[3]][s % 2])
        rect(L, ub, 1, ua - ub, 2, T[1])
        # the shaded end of the step (the riser seen edge-on) and its tread
        itop(W, ub, ua, v0, v1, z, T[4] if s % 2 else T[3])
        line(K, 1, W.P(ub, v0, z), W.P(ub, v1, z))
        line(T[5], 1, W.P(ua, v0, z + 0.5), W.P(ua, v1, z + 0.5))
        line(T[5], 1, W.P(ub + 0.5, v0, z), W.P(ua, v0, z))
        for _ in range(2):
            a = W.P(rr.uniform(ub + 1, ua - 1), rr.uniform(v0 + 2, v1 - 2), z)
            dot(T[1], a[0], a[1])
    # the stringer on the far side keeps the stair from looking like a block
    line(K, 1, W.P(u_foot, v1, 0), W.P(u_top, v1, z_top))
    if rail:
        for k in range(0, n + 1, 2):
            u = u_foot - k * du
            z = k * dz
            p0, p1 = W.P(u, v0 + 1, z), W.P(u, v0 + 1, z + 18)
            line(K, 3, p0, p1)
            line(T[4], 1, (p0[0] - 1, p0[1]), (p1[0] - 1, p1[1]))
        r0, r1 = W.P(u_foot, v0 + 1, 18), W.P(u_top, v0 + 1, z_top + 18)
        line(K, 3, r0, r1)
        line(HEMP[1], 1, (r0[0], r0[1] - 0.5), (r1[0], r1[1] - 0.5))


def crate(W, u, v, w, d_, h, seed, lit=True, z0=0):
    L, R = W.Lf(v), W.Rf(u)
    rect(L, u, z0, w, h, K)
    rect(L, u + 1, z0 + 1, w - 2, h - 2, T[3] if lit else T[2])
    rect(L, u + 1, z0 + h - 2, w - 2, 1, T[5])
    rect(R, v, z0, d_, h, K)
    rect(R, v + 1, z0 + 1, d_ - 2, h - 2, T[1])
    itop(W, u, u + w, v, v + d_, z0 + h, T[4])
    line(K, 1, W.P(u, v, z0 + h), W.P(u + w, v, z0 + h), W.P(u + w, v + d_, z0 + h))
    line(T[2], 1, W.P(u + 1, v + 1, z0 + h), W.P(u + w - 1, v + d_ - 1, z0 + h))
    for q in (w // 3, 2 * w // 3):
        rect(L, u + q, z0 + 1, 1, h - 2, T[1])
    rect(L, u + 1, z0 + h // 2, w - 2, 1, T[1])


def sack(W, u, v, z, seed):
    rr = Random(seed)
    p = W.P(u, v, z)
    oval(K, p[0], p[1] - 5, 7, 6)
    oval(HEMP[1], p[0], p[1] - 5, 6, 5)
    oval(HEMP[2], p[0] - 2, p[1] - 7, 3, 2)
    line(HEMP[0], 1, (p[0] - 2, p[1] - 11), (p[0] + 3, p[1] - 11))
    dot(HEMP[3], p[0] - 3, p[1] - 8)
    for _ in range(3):
        dot(HEMP[0], p[0] + rr.randint(-4, 4), p[1] - rr.randint(2, 8))


def barrel(W, u, v, z, h=16):
    p = W.P(u, v, z)
    box(K, p[0] - 7, p[1] - h, p[0] + 7, p[1] + 1)
    oval(K, p[0], p[1] + 1, 7, 3)
    box(T[2], p[0] - 6, p[1] - h, p[0] + 6, p[1])
    box(T[3], p[0] - 6, p[1] - h, p[0] - 3, p[1])
    box(T[1], p[0] + 4, p[1] - h, p[0] + 6, p[1])
    oval(T[4], p[0], p[1] - h, 6, 3)
    oval(T[2], p[0], p[1] - h, 4, 2)
    for z_ in (3, h - 4):
        box(I[2], p[0] - 6, p[1] - z_, p[0] + 6, p[1] - z_ + 1)
        dot(I[5], p[0] - 5, p[1] - z_)


# ------------------------------------------------------------------ warehouse loft
LFW, LFH = 344, 280
LFO = (254, 266)
LF_DECK_Z = 62
LF_U, LF_V = 176, 64


def make_loft():
    """The warehouse loft: a timber gallery on pilings along the warehouse wall, rails on the
    open sides and a west stair at the up-left end. Crossbowmen stand on the deck."""
    begin(LFW, LFH, 6100)
    rr = Random(6100)
    W_ = IW(LFO)
    U, V, Z = LF_U, LF_V, LF_DECK_Z
    # the dark under the deck, laid on the ground
    blend([[W_.P(0, 0, 0), W_.P(U, 0, 0), W_.P(U, V, 0), W_.P(0, V, 0)]], K, 120)
    # the warehouse wall behind the gallery: tarred weatherboard, a hoist door, two hatches
    Lb = W_.Lf(V)
    WH = 66
    rect(Lb, -4, Z - 4, U + 8, WH + 4, K)
    z = Z
    k = 0
    while z < Z + WH:
        h = 5
        rect(Lb, -3, z, U + 6, h, [T[2], T[1], T[2], T[3]][k % 4])
        rect(Lb, -3, z + h - 1, U + 6, 1, T[0])
        rect(Lb, -3, z, U + 6, 1, T[4] if k % 2 else T[3])
        for _ in range(5):
            x0 = rr.randint(-3, U - 14)
            rect(Lb, x0, z + 1, rr.randint(4, 12), 1, T[1])
        z += h
        k += 1
    for uu in range(8, U, 30):  # vertical battens
        rect(Lb, uu, Z, 3, WH, T[1])
        rect(Lb, uu, Z, 1, WH, T[4])
    # hoist door: a big double door standing open a hand, dark inside, lamp-warm gap
    for (a, b, hh) in ((26, 58, 44), (118, 148, 38)):
        rect(Lb, a - 2, Z + 8, b - a + 4, hh + 4, K)
        rect(Lb, a, Z + 10, b - a, hh, "0b0a12")
        rect(Lb, a, Z + 10, b - a, 2, T[1])
        rect(Lb, a + 1, Z + 10, 2, hh, LAMP[0])
        # shutters standing half open
        rect(Lb, b - 7, Z + 10, 7, hh, T[3])
        rect(Lb, b - 7, Z + 10, 1, hh, T[5])
        rect(Lb, b - 7, Z + 10 + hh // 2, 7, 2, I[1])
        rect(Lb, a, Z + 10 + hh // 3, 4, 1, T[3])
    # the hoist beam over the middle door, a block and a hook on a rope
    bu = 42
    ba, bb = W_.P(bu, V, Z + WH - 4), W_.P(bu, V - 30, Z + WH - 4)
    line(K, 5, ba, bb)
    line(T[3], 3, ba, bb)
    line(T[5], 1, (ba[0] - 1, ba[1] - 1), (bb[0] - 1, bb[1] - 1))
    sp = W_.P(bu, V - 30, Z + WH - 4)
    line(K, 3, sp, (sp[0], sp[1] + 34))
    line(HEMP[1], 1, sp, (sp[0], sp[1] + 34))
    oval(K, sp[0], sp[1] + 36, 4, 4)
    oval(I[3], sp[0], sp[1] + 36, 3, 3)
    d.arc((sp[0] - 4, sp[1] + 38, sp[0] + 4, sp[1] + 48), 0, 180, "#" + I[4], 2)
    # slate eave along the top of the wall
    poly(K, W_.P(-6, V + 4, Z + WH), W_.P(U + 6, V + 4, Z + WH), W_.P(U + 6, V - 12, Z + WH + 8), W_.P(-6, V - 12, Z + WH + 8))
    poly(SH[3], W_.P(-5, V + 3, Z + WH), W_.P(U + 5, V + 3, Z + WH), W_.P(U + 5, V - 11, Z + WH + 7), W_.P(-5, V - 11, Z + WH + 7))
    line(S[4], 1, W_.P(-5, V - 11, Z + WH + 7), W_.P(U + 5, V - 11, Z + WH + 7))
    # back piles, behind the deck
    for uu in (16, 72, 128, 170):
        post(W_, uu, V - 5, 0, Z - 8, 6, False, 6110 + uu)
    # the west stair first, it is behind the deck's corner
    istair(W_, U + 52, U + 2, 6, 28, Z, rail=True, seed=6120)
    # deck: thick slab with a lit front fascia and a shaded end fascia
    L0, R0 = W_.Lf(0), W_.Rf(0)
    rect(L0, 0, Z - 10, U, 10, K)
    rect(L0, 1, Z - 9, U - 2, 8, T[3])
    rect(L0, 1, Z - 3, U - 2, 1, T[1])
    rect(L0, 1, Z - 2, U - 2, 1, T[5])
    for uu in range(12, U, 22):
        rect(L0, uu, Z - 9, 2, 8, T[1])
    rect(R0, 0, Z - 10, V, 10, K)
    rect(R0, 0, Z - 9, V - 1, 8, T[1])
    rect(R0, 0, Z - 2, V - 1, 1, T[2])
    iplanks(W_, 0, U, 0, V, Z, T[3], T[1], T[4], 6130, "u")
    line(T[5], 1, W_.P(0, 0, Z), W_.P(U, 0, Z))
    line(T[5], 1, W_.P(0, 0, Z), W_.P(0, V, Z))
    # front pilings with cross braces under the deck
    for uu in (8, 52, 96, 140, 170):
        post(W_, uu, 3, 0, Z - 10, 6, True, 6140 + uu)
    for ua, ub in ((8, 52), (52, 96), (96, 140)):
        a0, a1 = W_.P(ua + 3, 3, 8), W_.P(ub - 3, 3, Z - 18)
        b0, b1 = W_.P(ua + 3, 3, Z - 18), W_.P(ub - 3, 3, 8)
        for p0, p1 in ((a0, a1), (b0, b1)):
            line(K, 3, p0, p1)
            line(T[3], 1, p0, p1)
    for uu in (8, 52, 96, 140, 170):  # iron band at the head of every pile
        rect(L0, uu - 3, Z - 14, 6, 2, I[1])
        wdot(L0, uu, Z - 14, I[5])
    # rails: along the front (open at nothing), and across the up-right end
    handrail(W_, [(0, 1), (U - 2, 1)], Z, 18)
    handrail(W_, [(1, 1), (1, V - 6)], Z, 18)
    # some stock on the deck, kept to the back so the floor stays open
    crate(W_, 4, 38, 20, 18, 16, 6150, z0=Z)
    sack(W_, 70, 50, Z, 6152)
    sack(W_, 80, 54, Z, 6153)
    barrel(W_, 112, 52, Z)
    barrel(W_, 124, 56, Z, 14)
    crate(W_, 146, 40, 20, 16, 16, 6154, z0=Z)
    # a lantern hung from the rail post
    la = W_.P(174, 1, Z + 18)
    line(I[1], 1, la, (la[0], la[1] + 4))
    box(I[0], la[0] - 2, la[1] + 4, la[0] + 2, la[1] + 11)
    box(LAMP[1], la[0] - 1, la[1] + 5, la[0] + 1, la[1] + 10)
    dot(LAMP[4], la[0], la[1] + 7)
    return save("ironhold_loft")




# ------------------------------------------------------------------ toll post
TLW, TLH = 216, 204
TLO = (150, 186)
TL_DECK_Z = 54
TL_ANG = [0, 12, 30, 52, 74, 88]
TL_FRAMES = len(TL_ANG)
TL_HINGE = (-10, 0, 44)  # u, v, z of the boom pivot
TL_REACH = 112  # boom nose from the pivot


def toll_boom(W, th, seed):
    hu, hv, hz = TL_HINGE
    a = radians(th)

    def B(s, du=0):
        return W.P(hu + du, hv - s * cos(a), hz + s * sin(a))

    s0 = -18
    # counterweight hung from the tail: it drops as the nose rises
    t = B(s0)
    line(K, 3, t, (t[0], t[1] + 7))
    line(I[3], 1, t, (t[0], t[1] + 7))
    box(K, t[0] - 8, t[1] + 6, t[0] + 8, t[1] + 22)
    box(S[2], t[0] - 7, t[1] + 7, t[0] + 7, t[1] + 21)
    box(S[4], t[0] - 7, t[1] + 7, t[0] - 3, t[1] + 21)
    box(S[0], t[0] + 4, t[1] + 7, t[0] + 7, t[1] + 21)
    line(I[1], 1, (t[0] - 7, t[1] + 13), (t[0] + 7, t[1] + 13))
    # the arm, in painted bands: plum and bronze
    s = s0
    band = 0
    while s < TL_REACH:
        s1 = min(s + 14, TL_REACH)
        p0, p1 = B(s), B(s1)
        line(K, 8, p0, p1)
        band += 1
        s = s1
    s = s0
    band = 0
    while s < TL_REACH:
        s1 = min(s + 14, TL_REACH)
        p0, p1 = B(s), B(s1)
        line(PLM[1] if band % 2 else BRZ[1], 6, p0, p1)
        line(PLM[2] if band % 2 else BRZ[2], 1, (p0[0] - 1, p0[1] - 1), (p1[0] - 1, p1[1] - 1))
        band += 1
        s = s1
    for s in range(4, TL_REACH, 28):  # iron straps
        p = B(s)
        line(I[1], 6, (p[0], p[1] - 3), (p[0], p[1] + 3)) if th < 40 else line(I[1], 6, (p[0] - 3, p[1]), (p[0] + 3, p[1]))
    n = B(TL_REACH)
    oval(K, n[0], n[1], 4, 4)
    oval(I[3], n[0], n[1], 3, 3)
    dot(I[6], n[0] - 1, n[1] - 1)
    h = W.P(hu, hv, hz)  # the pivot, a big iron boss
    oval(K, h[0], h[1], 5, 5)
    oval(I[3], h[0], h[1], 4, 4)
    oval(I[5], h[0] - 1, h[1] - 1, 1, 1)
    return B


def toll_frame(k):
    """The toll gatehouse on the causeway: stone, with a watch deck on top (where two
    crossbowmen stand), a west stair and a winch on the front. The barrier is a separate
    sheet, ironhold_toll_boom. k only turns the winch crank."""
    begin(TLW, TLH, 7000 + k)
    rr = Random(7000)
    W_ = IW(TLO)
    Z = TL_DECK_Z
    Uw, Vw = 60, 52
    # a causeway stone under the footings so the building sits on the road
    for u in range(-20, Uw + 20, 4):
        for v in range(-20, Vw + 20, 4):
            if (u // 4 + v // 4) % 7 == 0:
                a = W_.P(u, v, 0)
                dot(S[1], a[0], a[1])
    # the stair on the up-left end
    istair(W_, Uw + 40, Uw + 2, 14, 34, Z, rail=True, seed=7010)
    # the block: masonry on both faces, quoins and a low arched door
    L, R = W_.Lf(0), W_.Rf(0)
    masonry(R, Vw, Z - 4, False, 7020, damp=16)
    masonry(L, Uw, Z - 4, True, 7021, damp=16)
    quoins(L, Z - 4, True, 7022, 8)
    quoins(R, Z - 4, False, 7023, 7)
    door(L, 51, 8, 26, 7024, arch=True)
    window(R, 14, 3, 26, 14, False, glow=False, bars=False)
    window(R, 38, 3, 26, 14, False, glow=False, bars=False)
    window(L, 26, 3, 36, 11, True, glow=True, bars=False)
    lantern_arm(L, 41, 44)
    guard_banner(L, 12, 40, 26)
    # the watch deck: a timber slab with a lit fascia
    rect(L, -4, Z - 6, Uw + 8, 6, K)
    rect(L, -3, Z - 5, Uw + 6, 4, T[3])
    rect(L, -3, Z - 2, Uw + 6, 1, T[1])
    rect(L, -3, Z - 1, Uw + 6, 1, T[5])
    rect(R, -4, Z - 6, Vw + 8, 6, K)
    rect(R, -3, Z - 5, Vw + 6, 4, T[1])
    iplanks(W_, -4, Uw + 4, -4, Vw + 4, Z, T[3], T[1], T[4], 7030, "u")
    # the pennant on a pole at the back corner, drawn before the parapet
    pa, pb = W_.P(Uw, Vw - 4, Z), W_.P(Uw, Vw - 4, Z + 50)
    line(K, 3, pa, pb)
    line(T[4], 1, (pa[0] - 1, pa[1]), (pb[0] - 1, pb[1]))
    poly(K, (pb[0], pb[1]), (pb[0] + 17, pb[1] + 3), (pb[0] + 11, pb[1] + 7), (pb[0] + 17, pb[1] + 12), (pb[0], pb[1] + 11))
    poly(PLM[2], (pb[0] + 1, pb[1] + 1), (pb[0] + 15, pb[1] + 3), (pb[0] + 10, pb[1] + 7), (pb[0] + 15, pb[1] + 10), (pb[0] + 1, pb[1] + 9))
    dot(BRZ[3], pb[0] + 5, pb[1] + 5)
    # stone parapet with merlons along the front (lit) and the right end (shaded)
    pl, pr = W_.Lf(-4), W_.Rf(-4)
    rect(pl, -4, Z, Uw + 8, 6, K)
    rect(pl, -3, Z + 1, Uw + 6, 5, S[3])
    rect(pl, -3, Z + 5, Uw + 6, 1, S[5])
    for uu in range(-3, Uw + 4, 14):
        rect(pl, uu, Z + 6, 9, 9, K)
        rect(pl, uu + 1, Z + 6, 7, 8, S[4])
        rect(pl, uu + 1, Z + 13, 7, 1, S[6])
        rect(pl, uu + 1, Z + 6, 1, 8, S[6])
        for _ in range(3):
            wdot(pl, uu + rr.randint(2, 7), Z + rr.randint(7, 12), S[2])
    rect(pr, -4, Z, Vw + 8, 6, K)
    rect(pr, -3, Z + 1, Vw + 6, 5, SH[2])
    for vv in range(-3, Vw + 4, 14):
        rect(pr, vv, Z + 6, 9, 9, K)
        rect(pr, vv + 1, Z + 6, 7, 8, SH[3])
        rect(pr, vv + 1, Z + 6, 1, 8, SH[4])
    # the winch on the front of the gatehouse: two uprights, a drum, a crank wheel
    fw = W_.Lf(-6)
    for uu in (4, 30):
        timber(fw, uu, 0, 5, 30, True, 7040 + uu)
    timber(fw, 2, 28, 35, 4, True, 7050)
    rect(fw, 8, 14, 22, 8, K)
    rect(fw, 8, 15, 22, 6, I[1])
    rect(fw, 8, 19, 22, 1, I[4])
    for uu in range(10, 30, 3):
        rect(fw, uu, 15, 1, 6, I[3])
    for uu in range(9, 29, 2):  # rope wound on the drum
        rect(fw, uu, 16, 1, 4, HEMP[1] if uu % 4 else HEMP[2])
    ang = 12 + k * 28
    wheel(fw, 36, 18, 11, spokes=6, rim=2, c1=T[2], c2=T[5], ang0=ang)
    c = fw(36, 18)
    oval(K, c[0], c[1], 3, 3)
    oval(I[4], c[0], c[1], 2, 2)
    hx, hy = fw(36 + 10 * cos(radians(ang + 90)), 18 + 10 * sin(radians(ang + 90)))
    line(K, 3, (hx, hy), (hx + 1, hy - 5))
    oval(T[5], hx + 1, hy - 6, 2, 2)
    return im


def make_toll():
    """One frame: the gatehouse. The crank on the winch sits at its resting turn."""
    return save("ironhold_toll", toll_frame(0))


# The barrier. Seen in the game's own projection the road runs along the screen and the
# beam lies across it from north to south, so it is a vertical strip on the screen: a
# striped beam on a stone pivot post at the north end and a forked catch post at the south
# end. Raising it turns the beam up on its pivot, so the strip shortens and flips above the
# post. 64x420 cells, 6 frames. North post ground point (32, 190), south post (32, 402).
BMW, BMH = 64, 420
BM_N, BM_S = (32, 190), (32, 402)
BM_HEIGHT = 44
BM_UP = 118  # how far the beam stands above its pivot when raised
BM_ANG = [0, 18, 38, 58, 76, 90]
BM_FRAMES = len(BM_ANG)


def boom_frame(k):
    begin(BMW, BMH, 7300 + k)
    th = radians(BM_ANG[k])
    span = BM_S[1] - BM_N[1]
    px0, py0 = BM_N[0], BM_N[1] - BM_HEIGHT  # pivot, at the top of the north post
    ex, ey = px0, py0 + span * cos(th) - BM_UP * sin(th)  # the nose of the beam
    tx, ty = px0, py0 - 24 * cos(th) + 18 * sin(th)  # the tail, with the counterweight
    # shadow on the road under the beam: a translucent strip that follows the beam to the ground
    gy1 = BM_N[1] + span * cos(th) * 0.98 - 0 if th < radians(80) else BM_N[1] + 6
    if th < radians(86):
        blend([[(px0 - 3, BM_N[1]), (px0 + 5, BM_N[1]), (px0 + 5, gy1), (px0 - 3, gy1)]], K, 70)
    # south catch post: timber, forked at the top where the nose rests
    sx, sy = BM_S
    box(K, sx - 4, sy - 42, sx + 4, sy)
    box(T[3], sx - 3, sy - 41, sx + 3, sy - 1)
    box(T[5], sx - 3, sy - 41, sx - 3, sy - 1)
    box(T[1], sx + 2, sy - 41, sx + 3, sy - 1)
    line(K, 3, (sx - 6, sy - 48), (sx - 4, sy - 40))
    line(K, 3, (sx + 6, sy - 48), (sx + 4, sy - 40))
    line(I[3], 1, (sx - 6, sy - 48), (sx - 4, sy - 42))
    line(I[3], 1, (sx + 6, sy - 48), (sx + 4, sy - 42))
    for q in range(3):
        dot(BRZ[2], sx, sy - 8 - q * 9)
    oval(K, sx, sy + 1, 7, 3)
    # north pivot post: a stone pillar with an iron boss
    nx, ny = BM_N
    box(K, nx - 8, ny - 50, nx + 8, ny)
    box(S[3], nx - 7, ny - 49, nx + 7, ny - 1)
    box(S[4], nx - 7, ny - 49, nx - 4, ny - 1)
    box(SH[2], nx + 4, ny - 49, nx + 7, ny - 1)
    for yy in range(ny - 46, ny - 2, 8):
        line(S[1], 1, (nx - 7, yy), (nx + 7, yy))
    box(S[5], nx - 8, ny - 52, nx + 8, ny - 49)
    oval(K, nx, ny + 1, 9, 3)
    # the counterweight: a stone block on a chain from the tail
    bx, by = tx, ty
    line(K, 3, (px0, py0), (bx, by))
    line(I[3], 1, (px0, py0), (bx, by))
    box(K, bx - 7, by - 2, bx + 7, by + 14)
    box(S[2], bx - 6, by - 1, bx + 6, by + 13)
    box(S[4], bx - 6, by - 1, bx - 3, by + 13)
    box(SH[1], bx + 3, by - 1, bx + 6, by + 13)
    line(I[1], 1, (bx - 6, by + 6), (bx + 6, by + 6))
    # the beam: bands of plum and bronze, 8 px wide, lit on the left edge, dark on the right
    n = 18
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        y0 = py0 + (ey - py0) * t0
        y1 = py0 + (ey - py0) * t1
        a, b = (min(y0, y1), max(y0, y1))
        box(K, px0 - 5, a - 1, px0 + 4, b + 1)
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        y0 = py0 + (ey - py0) * t0
        y1 = py0 + (ey - py0) * t1
        a, b = (min(y0, y1), max(y0, y1))
        col = PLM[1] if i % 2 else BRZ[1]
        lit = PLM[3] if i % 2 else BRZ[3]
        shd = PLM[0] if i % 2 else BRZ[0]
        box(col, px0 - 4, a, px0 + 3, b)
        box(lit, px0 - 4, a, px0 - 3, b)
        box(shd, px0 + 3, a, px0 + 3, b)
    for q in range(1, 4):  # iron straps
        yy = py0 + (ey - py0) * q / 4
        box(I[1], px0 - 5, yy - 1, px0 + 4, yy + 1)
        dot(I[5], px0 - 4, yy - 1)
    oval(K, ex, ey, 5, 4)
    oval(I[3], ex, ey, 4, 3)
    dot(I[6], ex - 1, ey - 1)
    # the boss on the pivot, over the beam
    oval(K, px0, py0, 6, 6)
    oval(I[3], px0, py0, 5, 5)
    oval(I[5], px0 - 1, py0 - 1, 2, 2)
    return im


def make_toll_boom():
    sheet = Image.new("RGBA", (BMW * BM_FRAMES, BMH))
    for k in range(BM_FRAMES):
        sheet.alpha_composite(boom_frame(k), (k * BMW, 0))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_toll_boom", sheet)




# ------------------------------------------------------------------ moored ship
MSW, MSH = 380, 292
MSO = (290, 254)
MS_U, MS_V = 250, 56  # hull length along u, beam along v
MS_DECK = 26  # main deck above the quay
MS_ANG = [72, 54, 30, 0, -34.4]  # gangplank free end above the horizon, degrees
MS_FRAMES = len(MS_ANG)
MS_HINGE = (121, 1, MS_DECK + 1)  # u, v, z where the plank is hinged on the rail
MS_PLANK = 46


def ms_top(u):
    """Height of the bulwark top along the hull: high at the stern castle, low in the waist, a lift at the bow."""
    if u < 52:
        return 64
    if u < 60:
        return 64 - (u - 52) * 3.5
    if 103 <= u <= 139:
        return 27  # the gangway: the bulwark is open where the plank is hinged
    if u < 200:
        return 36
    return 36 + (u - 200) * 0.2


def ms_v(u):
    """Where the near side of the hull is in plan: straight, then curving in toward the bow."""
    if u < 196:
        return 0.0
    return ((u - 196) / 54) ** 1.6 * 22


def ms_hull_side(W, rr):
    zb = -8
    for i in range(0, MS_U * 2 + 1):
        u = i / 2
        v = ms_v(u)
        zt = ms_top(u)
        # the strakes: alternate tones, a dark seam under each, a plum wale with bronze studs
        z = zb
        k = 0
        while z < zt:
            z1 = min(z + 5, zt)
            col = [T[2], T[3]][(k + int(u // 37)) % 2]
            if 14 <= z < 20:
                col = PLM[1]
            elif 20 <= z < 22:
                col = PLM[2]
            elif z >= 22 and z < 26:
                col = T[3] if k % 2 else T[2]
            line(col, 1, W.P(u, v, z + 1), W.P(u, v, z1))
            dot(T[0] if not 14 <= z < 22 else PLM[0], *W.P(u, v, z))
            z = z1
            k += 1
        # lit upper edge of the gunwale
        dot(T[5], *W.P(u, v, zt))
        dot(K, *W.P(u, v, zt + 1))
        dot(K, *W.P(u, v, zb - 1))
    # bronze studs along the wale, a few worn
    for u in range(8, MS_U - 4, 9):
        a = W.P(u, ms_v(u), 17)
        dot(BRZ[3] if u % 27 else BRZ[1], a[0], a[1])
    # butt joints in the planks
    for _ in range(40):
        u = rr.uniform(4, MS_U - 4)
        z = rr.randint(-6, 12)
        a, b = W.P(u, ms_v(u), z), W.P(u, ms_v(u), z + 4)
        line(T[0], 1, a, b)
    # the waterline: weed and a green slime where the hull stays wet
    for u in range(2, MS_U - 2):
        if hf(u, 5, 71) > 0.35:
            a = W.P(u, ms_v(u), -7 + int(hf(u, 6, 71) * 3))
            dot(ALG[1 + int(hf(u, 7, 71) * 3)], a[0], a[1])


def ms_frame(k):
    """The king's ship tied up at the east quay: a broad cog with a stern castle, bulwarks, a
    mast with the yard and a furled sail, and a gangplank on a hinge at the rail. k 0 the plank is
    hauled up on its rope, k 4 it lies on the quay. The water in the gap and round the hull is painted."""
    begin(MSW, MSH, 8000 + k)
    rr = Random(8000)
    W_ = IW(MSO)
    U, V, Zd = MS_U, MS_V, MS_DECK
    # water: the gap between the quay and the hull, and a ring round the rest of the hull
    zw = -6
    ring = [(-8, -16), (U + 6, -16), (U + 6, V + 8), (-8, V + 8)]
    blend([[W_.P(a, b, zw) for a, b in ring]], W[2], 190)
    gapw = [(-8, -14), (U + 6, -14), (U + 6, 4), (-8, 4)]
    blend([[W_.P(a, b, zw) for a, b in gapw]], W[0], 150)
    for _ in range(170):
        u, v = rr.uniform(-6, U + 4), rr.uniform(-14, V + 6)
        p = W_.P(u, v, zw)
        c = W[3] if hf(int(p[0]), int(p[1]), 3) > 0.5 else W[4]
        line(c, 1, p, (p[0] + rr.randint(2, 4), p[1]))
    for q in range(6):  # ripples breaking against the hull
        u = 14 + q * 40 + (k % 2) * 3
        a, b = W_.P(u, -1, zw), W_.P(u + 12, -1, zw)
        line(W[6], 1, a, b)
    # the far bulwark seen from the inside, then the deck
    far = W_.Lf(V)
    rect(far, 58, Zd, U - 70, 10, K)
    rect(far, 59, Zd + 1, U - 72, 8, T[3])
    rect(far, 59, Zd + 8, U - 72, 1, T[5])
    for uu in range(62, U - 14, 18):
        rect(far, uu, Zd + 1, 2, 8, T[1])
    iplanks(W_, 52, U - 12, 2, V, Zd, T[3], T[1], T[4], 8010, "u")
    # a hatch grating, a capstan at the bow, bollards, a coil of rope
    ha = (148, 20, 26, 24)
    itop(W_, ha[0], ha[0] + ha[2], ha[1], ha[1] + ha[3], Zd + 3, K)
    itop(W_, ha[0] + 1, ha[0] + ha[2] - 1, ha[1] + 1, ha[1] + ha[3] - 1, Zd + 3, "0b0a12")
    for q in range(ha[0] + 3, ha[0] + ha[2], 4):
        line(T[4], 1, W_.P(q, ha[1] + 1, Zd + 3), W_.P(q, ha[1] + ha[3] - 1, Zd + 3))
    for q in range(ha[1] + 4, ha[1] + ha[3], 6):
        line(T[3], 1, W_.P(ha[0] + 1, q, Zd + 3), W_.P(ha[0] + ha[2] - 1, q, Zd + 3))
    line(K, 1, W_.P(ha[0], ha[1], Zd + 3), W_.P(ha[0] + ha[2], ha[1], Zd + 3), W_.P(ha[0] + ha[2], ha[1] + ha[3], Zd + 3))
    cp = W_.P(214, 28, Zd)
    box(K, cp[0] - 6, cp[1] - 14, cp[0] + 6, cp[1])
    box(T[3], cp[0] - 5, cp[1] - 13, cp[0] + 5, cp[1] - 1)
    box(T[5], cp[0] - 5, cp[1] - 13, cp[0] - 4, cp[1] - 1)
    box(I[2], cp[0] - 7, cp[1] - 16, cp[0] + 7, cp[1] - 13)
    for dx in (-8, 8):
        line(K, 2, (cp[0] + dx, cp[1] - 15), (cp[0] + dx * 1.6, cp[1] - 18))
    for uu in (66, 186):
        bp = W_.P(uu, 8, Zd)
        box(K, bp[0] - 3, bp[1] - 7, bp[0] + 3, bp[1])
        box(I[3], bp[0] - 2, bp[1] - 6, bp[0] + 2, bp[1] - 1)
        box(I[4], bp[0] - 3, bp[1] - 8, bp[0] + 3, bp[1] - 7)
    cl = W_.P(100, 44, Zd)
    for j in range(3):
        oval(HEMP[1], cl[0], cl[1] - j * 2, 8 - j, 3)
        oval(HEMP[2], cl[0] - 2, cl[1] - j * 2 - 1, 4 - j, 1)
    # the stern castle: its deck and the wall at its front are behind the near side
    itop(W_, 0, 54, 2, V, 54, T[3])
    for q in range(6, V, 5):
        line(T[1], 1, W_.P(0, q, 54), W_.P(54, q, 54))
    line(T[5], 1, W_.P(0, 2, 54), W_.P(54, 2, 54))
    # transom: the shaded end of the hull, three windows with a lamp behind each
    R0 = W_.Rf(0)
    rect(R0, 0, -8, V, 72, K)
    for z in range(-7, 62, 5):
        rect(R0, 1, z, V - 2, 4, [T[1], T[2]][(z // 5) % 2])
        rect(R0, 1, z, V - 2, 1, T[0])
    rect(R0, 1, 20, V - 2, 4, PLM[0])
    rect(R0, 1, 22, V - 2, 2, PLM[1])
    for vv in (10, 25, 40):
        rect(R0, vv - 5, 33, 11, 15, K)
        rect(R0, vv - 4, 34, 9, 13, LAMP[1])
        rect(R0, vv - 4, 34, 9, 4, LAMP[0])
        rect(R0, vv - 3, 40, 7, 5, LAMP[3])
        rect(R0, vv, 34, 1, 13, K)
        rect(R0, vv - 4, 40, 9, 1, K)
    # mast, yard and a furled sail, shrouds to the rails
    mu, mv = 130, 28
    base, top_ = W_.P(mu, mv, Zd), W_.P(mu, mv, 150)
    line(K, 7, base, top_)
    line(T[3], 5, base, top_)
    line(T[5], 1, (base[0] - 2, base[1]), (top_[0] - 2, top_[1]))
    line(T[1], 1, (base[0] + 2, base[1]), (top_[0] + 2, top_[1]))
    y0, y1 = W_.P(mu, mv - 40, 120), W_.P(mu, mv + 40, 120)
    line(K, 5, y0, y1)
    line(T[3], 3, y0, y1)
    line(T[5], 1, (y0[0], y0[1] - 1), (y1[0], y1[1] - 1))
    s0, s1 = W_.P(mu - 2, mv - 36, 114), W_.P(mu - 2, mv + 36, 114)
    line(K, 7, s0, s1)
    line(LINEN[1], 5, s0, s1)
    line(LINEN[2], 1, (s0[0], s0[1] - 2), (s1[0], s1[1] - 2))
    for q in range(-34, 36, 9):
        a = W_.P(mu - 2, mv + q, 116)
        line(K, 1, (a[0], a[1] - 3), (a[0] + 1, a[1] + 4))
        line(HEMP[1], 1, (a[0], a[1] - 2), (a[0] + 1, a[1] + 3))
    hd = top_
    line(K, 2, hd, (hd[0], hd[1] - 7))
    poly(K, (hd[0], hd[1] - 7), (hd[0] + 18, hd[1] - 4), (hd[0] + 10, hd[1] - 1), (hd[0] + 18, hd[1] + 3), (hd[0], hd[1] + 3))
    poly(PLM[2], (hd[0] + 1, hd[1] - 6), (hd[0] + 15, hd[1] - 4), (hd[0] + 9, hd[1] - 1), (hd[0] + 15, hd[1] + 1), (hd[0] + 1, hd[1] + 2))
    dot(BRZ[3], hd[0] + 5, hd[1] - 2)
    for sv in (0, V):
        for su in (118, 142):
            line(K, 1, W_.P(mu, mv, 108), W_.P(su, sv, Zd + 12))
            line(HEMP[0], 1, (W_.P(mu, mv, 108)[0] + 1, W_.P(mu, mv, 108)[1]), (W_.P(su, sv, Zd + 12)[0] + 1, W_.P(su, sv, Zd + 12)[1]))
    # the near side of the hull, drawn last so it covers the deck's edge
    ms_hull_side(W_, rr)
    # an anchor hanging from the cathead at the bow, rail posts and a lantern on the castle
    ca = W_.P(206, ms_v(206) - 1, 30)
    line(K, 3, ca, (ca[0], ca[1] + 6))
    line(I[3], 1, ca, (ca[0], ca[1] + 6))
    ax, ay = ca[0], ca[1] + 14
    line(K, 4, (ax, ay - 7), (ax, ay + 10))
    line(I[2], 2, (ax, ay - 7), (ax, ay + 10))
    line(K, 4, (ax - 7, ay + 5), (ax, ay + 11), (ax + 7, ay + 5))
    line(I[3], 2, (ax - 7, ay + 5), (ax, ay + 11), (ax + 7, ay + 5))
    line(K, 3, (ax - 4, ay - 5), (ax + 4, ay - 5))
    line(I[4], 1, (ax - 4, ay - 5), (ax + 4, ay - 5))
    for uu in range(6, 50, 12):
        line(K, 3, W_.P(uu, 1, 64), W_.P(uu, 1, 74))
        line(T[4], 1, W_.P(uu, 1, 64), W_.P(uu, 1, 74))
    line(K, 3, W_.P(4, 1, 74), W_.P(50, 1, 74))
    line(HEMP[1], 1, W_.P(4, 1, 74.5), W_.P(50, 1, 74.5))
    lp = W_.P(2, 54, 66)
    line(I[1], 1, lp, (lp[0], lp[1] - 8))
    box(I[0], lp[0] - 3, lp[1] - 8, lp[0] + 3, lp[1] + 2)
    box(LAMP[1], lp[0] - 2, lp[1] - 7, lp[0] + 2, lp[1] + 1)
    dot(LAMP[4], lp[0], lp[1] - 3)
    # a derrick on the quay, a post with a short arm and a block: the gangplank is hauled up on its rope
    qu, qv = MS_HINGE[0] + 8, -34
    qb, qt = W_.P(qu, qv, 0), W_.P(qu, qv, 78)
    line(K, 7, qb, qt)
    line(T[3], 5, qb, qt)
    line(T[5], 1, (qb[0] - 2, qb[1]), (qt[0] - 2, qt[1]))
    arm0, arm1 = W_.P(qu, qv, 70), W_.P(qu, qv + 18, 76)
    line(K, 5, arm0, arm1)
    line(T[3], 3, arm0, arm1)
    oval(K, arm1[0], arm1[1] + 3, 3, 3)
    oval(I[3], arm1[0], arm1[1] + 3, 2, 2)
    # a windlass at the foot of the post
    wb = W_.P(qu, qv - 8, 0)
    box(K, wb[0] - 7, wb[1] - 11, wb[0] + 7, wb[1])
    box(T[3], wb[0] - 6, wb[1] - 10, wb[0] + 6, wb[1] - 1)
    box(I[2], wb[0] - 6, wb[1] - 8, wb[0] + 6, wb[1] - 5)
    ang = 15 + k * 20
    line(K, 3, (wb[0], wb[1] - 6), (wb[0] + 9 * cos(radians(ang)), wb[1] - 6 + 9 * sin(radians(ang))))
    oval(T[5], wb[0] + 9 * cos(radians(ang)), wb[1] - 6 + 9 * sin(radians(ang)), 2, 2)
    # the gangplank on its hinge
    hu, hv, hz = MS_HINGE
    th = radians(MS_ANG[k])

    def Pl(s, du=0):
        return W_.P(hu + du, hv - s * cos(th), hz + s * sin(th))

    # the plank: a broad board, 28 wide so two can pass, cleated, with a rope rail on each edge
    HWd = 13
    quadp = [Pl(0, -HWd), Pl(0, HWd), Pl(MS_PLANK, HWd), Pl(MS_PLANK, -HWd)]
    poly(K, *[(x + dx, y + dy) for (x, y), (dx, dy) in zip(quadp, ((-1, 0), (1, 0), (1, 1), (-1, 1)))])
    poly(T[3], *quadp)
    near_, far_ = (Pl(0, -HWd), Pl(MS_PLANK, -HWd)), (Pl(0, HWd), Pl(MS_PLANK, HWd))
    line(T[5], 1, *near_)
    line(T[1], 1, *far_)
    for q in range(-HWd + 6, HWd - 3, 6):  # the boards, along the plank
        line(T[2], 1, Pl(1, q), Pl(MS_PLANK - 1, q))
    for s in range(5, MS_PLANK, 7):  # cleats across it
        line(T[1], 1, Pl(s, -HWd + 1), Pl(s, HWd - 1))
        line(T[4], 1, Pl(s + 1, -HWd + 1), Pl(s + 1, HWd - 1))
    for du in (-HWd, HWd):  # rope rails
        a, b = Pl(0, du), Pl(MS_PLANK, du)
        line(HEMP[1], 1, (a[0], a[1] - 11), (b[0], b[1] - 11))
        line(K, 1, (a[0], a[1] - 8), (a[0], a[1] - 12))
        line(K, 1, (b[0], b[1] - 8), (b[0], b[1] - 12))
    # the rope from the tip of the plank up to the block on the derrick arm
    t = Pl(MS_PLANK - 4)
    line(K, 2, t, (arm1[0], arm1[1] + 6))
    line(HEMP[2], 1, t, (arm1[0], arm1[1] + 6))
    return im


def make_moored():
    sheet = Image.new("RGBA", (MSW * MS_FRAMES, MSH))
    for k in range(MS_FRAMES):
        sheet.alpha_composite(ms_frame(k), (k * MSW, 0))
    global im, d
    im = sheet
    d = ImageDraw.Draw(im)
    return save("ironhold_moored", sheet)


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


def make_scale_up():
    """Everything added for the chapter 3 scale-up (docs/CHAPTER_3.md, "Skala naik")."""
    save("tarshield", make_tarshield())
    save("rodbearer", make_rodbearer())
    save("crossbowman", make_crossbowman())
    make_rod_anim()
    make_toll()
    make_toll_boom()
    make_loft()
    make_gantry()
    make_moored()
    make_sluice()


def scale_sheet(path):
    """A contact sheet for the scale-up files only, read back from public/art so it shows what shipped."""
    def ld(n):
        return Image.open(OUT / (n + ".png")).convert("RGBA")

    ground = (36, 34, 52, 255)
    sh = Image.new("RGBA", (1900, 2330), ground)
    Z = 2

    def cell(img, c, r, w=144, h=144):
        return img.crop((c * w, r * h, c * w + w, r * h + h))

    def row(img, picks, x, y, w=144, h=144, gap=4, z=1):
        for n, (c, r_) in enumerate(picks):
            t = cell(img, c, r_, w, h)
            if z != 1:
                t = t.resize((t.width * z, t.height * z), Image.NEAREST)
            sh.alpha_composite(t, (x + n * (w * z + gap), y))

    y = 6
    ts, rb, xb = ld("tarshield"), ld("rodbearer"), ld("crossbowman")
    row(ts, [(0, 0), (2, 1), (1, 2), (3, 2), (4, 2), (5, 2), (7, 2), (0, 6), (4, 6), (0, 7), (3, 7), (0, 8), (1, 8)], 6, y)
    y += 148
    row(ts, [(0, 3), (2, 4), (1, 5), (4, 5), (0, 9), (0, 10), (0, 11)], 6, y)
    y += 148
    row(rb, [(0, 0), (2, 1), (0, 2), (1, 2), (2, 2), (3, 2), (4, 2), (5, 2), (6, 2), (7, 2), (0, 3), (2, 4), (4, 5)], 6, y)
    y += 148
    row(xb, [(0, 0), (4, 0), (7, 1), (0, 2), (1, 2), (3, 2), (6, 2), (7, 2), (0, 6), (2, 6), (0, 3), (3, 4), (1, 5), (0, 7)], 6, y)
    y += 150
    rod = ld("ironhold_rod_anim")
    for r_ in range(4):
        for c in range(6 if r_ < 3 else 4):
            t = rod.crop((c * RDW, r_ * RDH, c * RDW + RDW, r_ * RDH + RDH)).resize((RDW * 2 // 3, RDH * 2 // 3), Image.NEAREST)
            sh.alpha_composite(t, (6 + c * 142 + (r_ // 2) * 870, y + (r_ % 2) * 152))
    y += 310
    # structures on a stone and plank mock ground
    mock = Image.new("RGBA", (1888, 780), (54, 52, 70, 255))
    cw_ = ld("ironhold_causeway")
    for ty in range(-1, 52):
        for tx in range(0, 32):
            ax, ay = tx * 64 + (32 if ty % 2 else 0) - 32, ty * 16 - 16
            mock.alpha_composite(cw_.crop((0, 0, 64, 32)) if (tx + ty) % 3 else cw_.crop((64, 0, 128, 32)), (ax, ay))
    toll = ld("ironhold_toll")
    mock.alpha_composite(toll.crop((0, 0, TLW, TLH)), (0, 10))
    boom = ld("ironhold_toll_boom")
    for n, k in enumerate((0, 2, 4, 5)):
        mock.alpha_composite(boom.crop((k * BMW, 0, k * BMW + BMW, BMH)), (230 + n * 120, 10))
    loft = ld("ironhold_loft")
    mock.alpha_composite(loft, (740, 10))
    sl = ld("ironhold_sluice_gate")
    for n, k in enumerate((0, 1, 2, 3, 4)):
        mock.alpha_composite(sl.crop((k * SLW, 0, k * SLW + SLW, SLH)), (1100 + (n % 2) * 0 + n * 0, 10 + 0)) if False else None
    for n, k in enumerate((0, 2, 3)):
        mock.alpha_composite(sl.crop((k * SLW, 0, k * SLW + SLW, SLH)), (1100 + n * 200, 10))
    gt = ld("ironhold_gantry")
    mock.alpha_composite(gt.crop((0, 0, CRW, CRH)), (1110, 200))
    mock.alpha_composite(gt.crop((CRW, 0, CRW * 2, CRH)), (1490, 200))
    ms = ld("ironhold_moored")
    for n, k in enumerate((0, 2, 4)):
        mock.alpha_composite(ms.crop((k * MSW, 0, k * MSW + MSW, MSH)), (n * 380 - 10, 440))
    sh.alpha_composite(mock, (6, y))
    out = sh.crop((0, 0, 1900, y + 790))
    out = out.resize((out.width * 2, out.height * 2), Image.NEAREST)
    out.save(path)
    print("scale-up sheet", path, out.size)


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
    make_lockkeeper_broken()
    for name, sheet in make_loyalists().items():
        save(name, sheet)
    make_fx_net()
    make_fx_drizzle()
    make_fx_conduct()
    make_scale_up()
    if "--sheet" in sys.argv:
        contact_sheet(sys.argv[sys.argv.index("--sheet") + 1])
    if "--scale-sheet" in sys.argv:
        scale_sheet(sys.argv[sys.argv.index("--scale-sheet") + 1])


if __name__ == "__main__":
    main()
