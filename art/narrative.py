"""Narrative sprites for chapters 1 and 2. Contract: art/narrative.md.

Run from the project root: python3 art/narrative.py [--sheet preview.png] [--preview-new DIR]
Writes public/art/narrative_*.png and nothing else. Reads public/art/cottage.png (never writes it) to
find the glass of the window that narrative_shutter_close covers.
"""
import sys
from math import floor, sqrt
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "public/art"

# Emberfall palette shared with village.py
K, PLUM, BRN, GOLD = "201a30", "593037", "a65336", "ffc46a"
# Whispering Woods / ruins palettes shared with woods.py and ruins.py
SEA = "0c1735 102848 123e55 125765 167877 1ca58d 42c69e 86efd2 d5fff2".split()
WOOD = "100f26 201b3c 322952 514066 66517f 8375a9 b7a7e2".split()
STONE = "16162c 302b50 494774 6977a1 96aed0 d7f5ff".split()

im = d = rnd = None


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


def poly(c, *pts):
    d.polygon([(px(x), px(y)) for x, y in pts], "#" + c)


def line(c, w, *pts):
    d.line([(px(x), px(y)) for x, y in pts], "#" + c, w)


def dot(c, x, y):
    d.point((px(x), px(y)), "#" + c)


def oval(c, x, y, a, b):
    d.ellipse((px(x - a), px(y - b), px(x + a), px(y + b)), "#" + c)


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


def edge(f, x, z0, z1, c):
    rect(f, x, z0, 1, z1 - z0, c)


def blend(layer, c, alpha):
    """Alpha-composite a polygon list onto the current image."""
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
        self.base, self.dr = im, d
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


def save(name, image=None):
    image = image or im
    image.save(OUT / (name + ".png"))
    print(name, image.size, "bbox", image.getbbox())
    return image


# --------------------------------------------------------------------- house
HW, HH = 208, 232
A, BW, H = 104, 76, 84  # left face, right face, wall height
O = (114, 230)  # front corner foot, bottom row of the sprite
RISE, OH, OVE = 54, 8, 6
M = A // 2
DOOR_X, DOOR_W, DOOR_H = 32, 17, 40
WIN_X, WIN_W, WIN_Z, WIN_H = 82, 8, 36, 26  # half width


def L():
    return Face(O, -1)


def R():
    return Face(O, 1)


def RP(x, w):
    """Point on the visible roof plane. x runs up-left, w runs up-right."""
    z = H + RISE / M * x
    return O[0] - x + w, O[1] - 0.5 * x - 0.5 * w - z


def beam(f, lit, x0, z0, x1, z1):
    line(K, 7, f(x0, z0), f(x1, z1))
    line(PLUM if lit else "392336", 4, f(x0, z0), f(x1, z1))
    line("a55a39" if lit else "673544", 1, f(x0 + 1, z0 + 2), f(x1 + 1, z1 + 2))


def plinth(f, w, lit):
    pal = "896159 986c5b b38062 835956" if lit else "494058 554458 644858 433951"
    rect(f, 0, 0, w, 14, "372539")
    for z in (0, 7):
        for a in range(-7 if z else 0, w, 14):
            x = max(a, 0)
            bw = min(a + 13, w) - x
            rect(f, x, z + 1, bw, 6, pick(pal.split()))
            rect(f, x, z + 6, bw, 1, "d59a73" if lit else "806071")


def wall(f, w, lit):
    base = "d8a875" if lit else "85524f"
    rect(f, 0, 0, w, H, base)
    spec = "c98f5e e6bb82 d29c67".split() if lit else "6f4245 98615a 7b4a4a".split()
    for _ in range(w * H // 40):
        rect(f, r(0, w - 5), r(14, H - 5), r(1, 5), r(1, 3), pick(spec))
    # damp stain climbing from the plinth
    for _ in range(w // 3):
        x = r(2, w - 3)
        rect(f, x, 14, r(1, 3), r(3, 9), "b88358" if lit else "6b4147")
    plinth(f, w, lit)


def shutter_leaf(f, x, z, w, h, lit=True):
    """A plank shutter with a diagonal brace, drawn flat on the wall plane."""
    pal = "6b3a35 8a4a3a 5a2e32 7a4137".split() if lit else "4a2530 5c3038 3e2029".split()
    rect(f, x, z, w, h, K)
    for i in range(0, w - 1, 3):
        rect(f, x + 1 + i, z + 1, 2 if i + 3 < w else 1, h - 2, pick(pal))
    line("2b1b30", 2, f(x + 1, z + 2), f(x + w - 1, z + h - 3))
    if lit:
        line("b0694a", 1, f(x + 1, z + h - 2), f(x + w - 1, z + h - 2))
    rect(f, x + w - 3, z + h // 2 - 1, 2, 3, "6977a1" if lit else "494774")  # latch


def sill(f, xc, hw, z, lit=True):
    rect(f, xc - hw - 6, z - 6, 2 * hw + 12, 4, PLUM)
    rect(f, xc - hw - 6, z - 4, 2 * hw + 12, 1, "d68248" if lit else "7b4a4a")
    rect(f, xc - hw - 6, z - 7, 2 * hw + 12, 1, K)


def opening(f, xc, hw, z, h):
    return [f(xc - hw, z), f(xc + hw, z), f(xc + hw, z + h), f(xc - hw, z + h)]


def window_frame(f, xc, hw, z, h, lit=True):
    for i, c in [(4, PLUM if lit else "392336"), (3, K), (1, BRN if lit else "6b3a3e")]:
        rect(f, xc - hw - i, z - i, 2 * hw + 2 * i, h + 2 * i, c)
    sill(f, xc, hw, z, lit)


def door_arch(f, c, grow=0, bottom=0):
    for i in range(-DOOR_W - grow, DOOR_W + grow):
        top = DOOR_H + int(sqrt(max(0, (DOOR_W + grow) ** 2 - (i + 0.5) ** 2)))
        rect(f, DOOR_X + i, bottom, 1, top - bottom, c)


def door_frame():
    f = L()
    door_arch(f, K, 5)
    door_arch(f, PLUM, 4)
    door_arch(f, K, 1)
    # voussoir ticks on the lintel
    for i in range(-DOOR_W - 3, DOOR_W + 3, 5):
        top = DOOR_H + int(sqrt(max(0, (DOOR_W + 3) ** 2 - (i + 0.5) ** 2)))
        rect(f, DOOR_X + i, top - 3, 1, 3, "a55a39")


def door_leaf(gap):
    """Closed leaf. gap is the width of the slit at the latch side."""
    f = L()
    plank = "7a3f35 8f4b38 a65336 8a4535 6e3832".split()
    x0, x1 = DOOR_X - DOOR_W, DOOR_X + DOOR_W
    for x in range(x0, x1 - gap, 6):
        w = min(6, x1 - gap - x)
        for i in range(w):
            top = DOOR_H + int(sqrt(max(0, DOOR_W**2 - (x + i - DOOR_X + 0.5) ** 2)))
            rect(f, x + i, 0, 1, top, pick(plank) if i < w - 1 else K)
    for x in range(x0 + 1, x1 - gap - 1):
        for _ in range(2):
            z = r(2, DOOR_H + 10)
            dot("5a2e32", *f(x, z))
    for z in (12, 33):  # iron straps from the hinge side
        rect(f, x0, z, (x1 - gap) - x0 - 4, 4, K)
        rect(f, x0, z + 1, (x1 - gap) - x0 - 5, 2, "3a3a50")
        rect(f, x0, z + 3, (x1 - gap) - x0 - 5, 1, "6977a1")
        for x in range(x0 + 3, x1 - gap - 6, 9):
            dot("c3d2e6", *f(x, z + 2))
    # ring handle and keyhole on the latch side
    hx = x1 - gap - 8
    oval(K, *f(hx, 22), 4, 4)
    oval("6977a1", *f(hx, 22), 3, 3)
    oval(PLUM, *f(hx, 22), 2, 2)
    dot("d7f5ff", *f(hx - 1, 25))
    rect(f, hx - 1, 27, 2, 3, K)


BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def spill(f, x0, x1):
    """Warm light thrown out of a door: a stippled fan that fades before the canvas edge."""
    global im, d
    a, b = f(x0, 0), f(x1, 0)
    e1 = (b[0] - a[0], b[1] - a[1])
    e2 = (-26, 13)
    det = e1[0] * e2[1] - e1[1] * e2[0]
    layer = Image.new("RGBA", im.size)
    ld = ImageDraw.Draw(layer)
    for y in range(im.height):
        for x in range(im.width):
            qx, qy = x + 0.5 - a[0], y + 0.5 - a[1]
            u = (qx * e2[1] - qy * e2[0]) / det
            t = (e1[0] * qy - e1[1] * qx) / det
            if not (0 <= u <= 1 and 0 <= t <= 1):
                continue
            v = (1 - t) ** 1.3 * (1 - 0.7 * abs(u - 0.5))
            if v * 16 > BAYER[y % 4][x % 4]:
                ld.point((x, y), (255, 240, 174, 150) if v > 0.5 else (255, 196, 106, 110))
    im = Image.alpha_composite(im, layer)
    d = ImageDraw.Draw(im)


def step(light=False, bread=False):
    f = L()
    x0, x1 = DOOR_X - DOOR_W - 3, DOOR_X + DOOR_W + 3
    p = 9
    a, b = f(x0, 0), f(x1, 0)
    top = [(a[0], a[1] - 4), (b[0], b[1] - 4), (b[0] - p, b[1] - 4 + p / 2), (a[0] - p, a[1] - 4 + p / 2)]
    poly("a98978", *top)
    # lit lip and front face
    poly("86697b", (a[0] - p, a[1] - 4 + p / 2), (b[0] - p, b[1] - 4 + p / 2), (b[0] - p, b[1] + p / 2), (a[0] - p, a[1] + p / 2))
    line("d1b49a", 1, top[3], top[2])
    line("56404f", 1, (a[0] - p, a[1] + p / 2), (b[0] - p, b[1] + p / 2))
    if light:
        spill(f, DOOR_X - DOOR_W + 3, DOOR_X + DOOR_W - 6)
    if bread:
        cx, cy = (a[0] + b[0]) / 2 - p + 4, (a[1] + b[1]) / 2 - 4 + p / 2
        oval("593037", cx, cy + 1, 6, 3)
        oval("c98a4a", cx, cy, 6, 3)
        oval("e3a964", cx - 1, cy - 1, 4, 1)
        for i in (-3, 0, 3):
            line("8c5a35", 1, (cx + i, cy - 2), (cx + i + 1, cy + 1))


def house_walls():
    f, g = L(), R()
    wall(g, BW, False)
    wall(f, A, True)
    # frame of the shaded face
    for x in (2, 38, BW - 2):
        beam(g, False, x, 14, x, H)
    beam(g, False, 0, 14, BW, 14)
    beam(g, False, 0, H, BW, H)
    beam(g, False, 5, 17, 34, H - 4)
    # frame of the lit face
    for x in (2, 59, A - 2):
        beam(f, True, x, 14, x, H)
    beam(f, True, 0, 14, A, 14)
    beam(f, True, 0, H, A, H)
    beam(f, True, 61, H - 3, A - 4, 60)
    # gable
    poly("d8a875", f(0, H), f(M, H + RISE), f(A, H))
    for _ in range(90):
        x = r(10, A - 14)
        z = H + r(3, 30)
        if (z - H) < (RISE - 5) * (1 - abs(x - M) / M):
            rect(f, x, z, r(1, 4), r(1, 2), pick("c98f5e e6bb82 d29c67".split()))
    beam(f, True, M, H, M, H + RISE - 6)
    # closed gable vent
    window_frame(f, M, 6, H + 10, 12)
    shutter_leaf(f, M - 6, H + 10, 6, 12)
    shutter_leaf(f, M, H + 10, 6, 12)
    # shaded face window, shuttered and cold
    window_frame(g, 56, 7, 36, 22, False)
    shutter_leaf(g, 49, 36, 7, 22, False)
    shutter_leaf(g, 56, 36, 7, 22, False)
    # dead creeper climbing the corner post
    for _ in range(26):
        x = r(0, 7) if rnd.random() < 0.6 else r(A - 9, A - 1)
        z = r(16, 62)
        oval(pick(["3a2a2e", "5a4a2e", "6e5a34"]), *f(x, z), 2, 2)
        dot(pick(["8a7440", "a8934d"]), f(x, z)[0] - 1, f(x, z)[1] - 1)
    line("3a2a2e", 1, f(1, 14), f(2, 40), f(5, 64))


def house_roof():
    # rows from the ridge down so lower tiles overlap higher ones
    pal = "6b3340 7a3a45 8c4248 9b4a4b 7d3c44 a35450".split()
    moss = "3d5234 4d6340 5d7446".split()
    row = 0
    x = M
    while x > -OH:
        x0 = max(x - 6, -OH)
        w = -OVE - (row % 2) * 6
        while w < BW + OVE:
            w1 = min(w + 12, BW + OVE)
            wa = max(w, -OVE)
            col = pick(pal)
            if rnd.random() < 0.07:
                col = pick(moss)
            poly("2b1b30", RP(x0, wa), RP(x0, w1), RP(x + 2, w1), RP(x + 2, wa))
            poly(col, RP(x0 + 1, wa + 1), RP(x0 + 1, w1 - 1), RP(x + 2, w1 - 1), RP(x + 2, wa + 1))
            line("c98474", 1, RP(x0 + 0.5, wa + 1), RP(x0 + 0.5, w1 - 1))
            if rnd.random() < 0.05:  # a slipped tile
                poly("2b1b30", RP(x0 + 1, wa + 2), RP(x0 + 1, w1 - 2), RP(x + 1, w1 - 2), RP(x + 1, wa + 2))
                line("593037", 1, RP(x0 + 2, wa + 2), RP(x0 + 2, w1 - 2))
            w = w1
        x = x0
        row += 1
    # eave board and gable boards
    line(K, 5, RP(-OH, -OVE), RP(-OH, BW + OVE))
    line(PLUM, 3, RP(-OH + 0.5, -OVE), RP(-OH + 0.5, BW + OVE))
    line("a55a39", 1, RP(-OH + 1.5, -OVE), RP(-OH + 1.5, BW + OVE))
    for a, b in [(RP(-OH, -OVE), RP(M, -OVE))]:
        line(K, 6, a, b)
        line(PLUM, 4, a, b)
        line("a55a39", 1, (a[0], a[1] - 1), (b[0], b[1] - 1))
    far = lambda x: (O[0] - x - OVE, O[1] - 0.5 * x + 0.5 * OVE - (H + RISE / M * (A - x)))
    line(K, 5, far(M), far(A + OH))
    line(PLUM, 3, far(M), far(A + OH))
    # ridge cap
    for c, n in [(K, 7), ("2b1b30", 5), ("7d3c44", 3), ("c98474", 1)]:
        line(c, n if c != "c98474" else 1, RP(M, -OVE - 3), RP(M, BW + OVE + 3))


def house_chimney():
    p = RP(24, 58)
    for s in (-1, 1):
        f = Face(p, s)
        pal = "896159 986c5b b38062 835956" if s < 0 else "494058 554458 644858 433951"
        rect(f, 0, -10, 18, 58, "372539")
        for z in range(-10, 48, 7):
            for a in range(-7 if (z // 7) % 2 else 0, 18, 14):
                x = max(a, 0)
                rect(f, x, z + 1, min(a + 13, 18) - x, 6, pick(pal.split()))
                rect(f, x, z + 6, min(a + 13, 18) - x, 1, "d59a73" if s < 0 else "806071")
    top = [(p[0] - 18, p[1] - 48 - 9), (p[0], p[1] - 48 - 18), (p[0] + 18, p[1] - 48 - 9), (p[0], p[1] - 48)]
    poly("b38062", *[(x, y - 4) for x, y in top])
    poly(K, (p[0] - 12, p[1] - 57 - 4), (p[0], p[1] - 63 - 4), (p[0] + 12, p[1] - 57 - 4), (p[0], p[1] - 51 - 4))
    poly("120c1c", (p[0] - 9, p[1] - 57 - 4), (p[0], p[1] - 61 - 4), (p[0] + 9, p[1] - 57 - 4), (p[0], p[1] - 53 - 4))
    line("d59a73", 1, (p[0] - 18, p[1] - 61), (p[0], p[1] - 52))


def door_overlay(state):
    """state: shut | gap | open"""
    f = L()
    if state == "shut":
        door_frame()
        door_leaf(1)
        # the old leaf sits crooked: a one pixel dark slit at the latch side
        for z in range(0, DOOR_H + 6):
            dot("120c1c", *f(DOOR_X + DOOR_W - 1, z))
        step()
        return
    if state == "gap":
        door_frame()
        door_leaf(5)
        x1 = DOOR_X + DOOR_W
        rect(f, x1 - 5, 0, 5, DOOR_H + 2, "1a0f1c")
        rect(f, x1 - 4, 0, 1, DOOR_H + 2, "ff983c")
        rect(f, x1 - 3, 2, 2, DOOR_H - 4, "ffe971")
        step(bread=True, light=True)
        return
    door_frame()
    # leaf swung inward, seen edge-on at the hinge side, warm room behind
    x0, x1 = DOOR_X - DOOR_W, DOOR_X + DOOR_W
    for i in range(x0, x1):
        top = DOOR_H + int(sqrt(max(0, DOOR_W**2 - (i - DOOR_X + 0.5) ** 2)))
        t = (i - x0) / (x1 - x0)
        for z in range(0, top, 2):
            k = z / max(top, 1)
            c = "2a1722" if t < 0.18 else ("ffd776" if (t > 0.5 and k < 0.55) else "c8702e" if t > 0.35 else "7a3a2e")
            if t < 0.18:
                c = "2a1722"
            rect(f, i, z, 1, 2, c)
    for i in range(x0, x0 + 6):  # leaf edge, planks catching the light
        top = DOOR_H + int(sqrt(max(0, DOOR_W**2 - (i - DOOR_X + 0.5) ** 2)))
        rect(f, i, 0, 1, top, "8f4b38" if i % 2 else "a65336")
    rect(f, x0 + 5, 0, 1, DOOR_H + 3, K)
    rect(f, x0, 12, 6, 3, "3a3a50")
    rect(f, x0, 33, 6, 3, "3a3a50")
    # table and a lantern deep inside
    rect(f, x0 + 18, 0, 12, 14, "4a2530")
    rect(f, x0 + 18, 14, 12, 2, "8a4a3a")
    oval("fff0ae", *f(x0 + 25, 25), 3, 3)
    oval("ffd776", *f(x0 + 25, 25), 2, 2)
    step(light=True)


def window_overlay(state):
    """state: peek | open"""
    f = L()
    hw = WIN_W
    z, h = WIN_Z, WIN_H
    # leaves swung back flat against the wall on both sides
    for x in (WIN_X - hw - 4 - 8, WIN_X + hw + 4):
        shutter_leaf(f, x, z, 8, h)
        for zz in (z + 5, z + h - 8):
            rect(f, x + (4 if x < WIN_X else 0), zz, 4, 2, "3a3a50")
    pts = opening(f, WIN_X, hw, z, h)
    cx, cy = f(WIN_X, z + h / 2)
    with Clip(pts):
        # room behind the window, warmer towards the lantern
        for k in range(h):
            c = "3a1e2a" if k < h // 3 else "5a2a30" if k < 2 * h // 3 else "7a3a2e"
            rect(f, WIN_X - hw, z + k, 2 * hw, 1, c)
        lamp = (cx + (4 if state == "peek" else -5), cy - 5)
        for rr, c in [(11, "7a3a2e"), (8, "c8702e"), (5, "ffb15a"), (3, "ffe971")]:
            oval(c, *lamp, rr, rr)
        if state == "peek":
            # the courier: head wrapped in linen, teal cloak, hair and shoulder
            oval("1d4a52", cx + 1, cy + 14, 13, 8)
            oval("2d7a7a", cx, cy + 13, 12, 7)
            poly("2d7a7a", (cx - 5, cy + 6), (cx + 5, cy + 6), (cx + 8, cy + 14), (cx - 8, cy + 14))
            oval("c9825f", cx, cy + 6, 2, 2)
            oval("6b3a2a", cx - 1, cy - 1, 6, 7)
            oval("c9825f", cx + 1, cy + 1, 5, 6)
            oval("e8a67a", cx + 1, cy, 4, 5)
            poly("6b3a2a", (cx - 6, cy - 5), (cx + 3, cy - 8), (cx + 6, cy - 3), (cx + 2, cy - 4), (cx - 3, cy - 2))
            poly("f4ead2", (cx - 6, cy - 3), (cx + 6, cy - 4), (cx + 6, cy), (cx - 6, cy + 1))
            line("c9bfa8", 1, (cx - 6, cy + 1), (cx + 6, cy))
            poly("f4ead2", (cx - 6, cy - 3), (cx - 10, cy + 3), (cx - 7, cy + 5), (cx - 5, cy + 1))
            dot(K, cx + 3, cy + 3)
            dot(K, cx + 3, cy + 4)
        else:
            # a figure leaning out, dark against the lamp, mouth open
            oval("120c1c", cx - 1, cy + 14, 12, 9)
            oval("2b1b30", cx - 1, cy + 3, 6, 8)
            poly("120c1c", (cx - 8, cy + 8), (cx + 6, cy + 8), (cx + 9, cy + 16), (cx - 10, cy + 16))
            oval("6e3f44", cx - 5, cy + 1, 1, 4)
            oval("ffb15a", cx - 6, cy + 2, 1, 3)
            dot("ffb15a", cx - 6, cy - 4)
            oval("0b0710", cx - 4, cy + 5, 1, 1)
    # frame over the figure, and a hand on the sill when open
    window_frame_edge = [(4, PLUM), (3, K)]
    for i, c in window_frame_edge:
        for edge_x in (WIN_X - hw - i, WIN_X + hw + i - 1):
            rect(f, edge_x, z - i, 1, h + 2 * i, c)
    rect(f, WIN_X - hw - 6, z - 6, 2 * hw + 12, 4, PLUM)
    rect(f, WIN_X - hw - 6, z - 4, 2 * hw + 12, 1, "d68248")
    rect(f, WIN_X - hw - 6, z - 7, 2 * hw + 12, 1, K)
    if state == "open":
        sx, sy = f(WIN_X + 3, z - 2)
        oval("745143", sx + 2, sy + 3, 5, 2)
        oval("2b1b30", sx - 1, sy, 4, 3)
        oval("e8a67a", sx - 1, sy - 1, 3, 2)
        for i in range(3):
            line("c9825f", 1, (sx - 4 + i * 2, sy - 1), (sx - 5 + i * 2, sy + 1))


def make_house():
    begin(HW, HH, 61)
    house_walls()
    door_overlay("shut")
    window_frame(L(), WIN_X, WIN_W, WIN_Z, WIN_H)
    f = L()
    shutter_leaf(f, WIN_X - WIN_W, WIN_Z, WIN_W, WIN_H)
    shutter_leaf(f, WIN_X, WIN_Z, WIN_W, WIN_H)
    house_roof()
    house_chimney()
    base = save("narrative_house")
    out = {"base": base}
    for name, fn, arg in [
        ("narrative_house_gap", door_overlay, "gap"),
        ("narrative_house_open", door_overlay, "open"),
        ("narrative_window_peek", window_overlay, "peek"),
        ("narrative_window_open", window_overlay, "open"),
    ]:
        begin(HW, HH, 62)
        fn(arg)
        out[name] = save(name)
    return out


# ---------------------------------------------------------------------- chalk
def make_chalk():
    """Knock lines fanning off a dot, chalk on a left face (slope -0.5)."""
    from math import cos, radians, sin

    begin(16, 18, 7)
    f = Face((15, 17), -1)
    ox, oz = 2.5, 8.5
    for ang, n in [(-50, 6), (0, 8), (50, 6)]:
        a = (ox + 3.5 * cos(radians(ang)), oz + 3.5 * sin(radians(ang)) * 1.5)
        b = (ox + (3.5 + n) * cos(radians(ang)), oz + (3.5 + n) * sin(radians(ang)) * 1.5)
        line("8f8470", 1, f(a[0], a[1] - 1), f(b[0], b[1] - 1))
        line("f6ecd2", 1, f(*a), f(*b))
    oval("c9bfa8", *f(ox, oz), 1.5, 1.5)
    dot("f6ecd2", *f(ox, oz))
    return save("narrative_chalk")


# ---------------------------------------------------------------------- knock
KNOCK_WARM = "fff3b0 ffd36a f0a040 c8702e 8c4a35 593037".split()
KNOCK_COLD = "f4ffff aaf4ff 56d0f0 2e8fc0 2c5a8a 2b3a63".split()


def make_knock():
    W, Hh = 64, 48
    sheet = Image.new("RGBA", (6 * W, 2 * Hh))
    for row, pal in enumerate((KNOCK_WARM, KNOCK_COLD)):
        base_rng = Random(90 + row)
        sparks = [(base_rng.uniform(-1, 1), base_rng.uniform(0.6, 1.5), base_rng.uniform(5, 16)) for _ in range(9)]
        for i in range(6):
            begin(W, Hh, 5)
            t = i / 5
            cx, cy = 32, 34
            rx = 5 + t * 25
            col = pal[min(5, i)]
            # ground ring, dithered as it fades
            for a in range(0, 360, 2):
                from math import cos, radians, sin

                x = cx + rx * cos(radians(a))
                y = cy + rx * 0.5 * sin(radians(a))
                if i >= 3 and (px(x) + px(y)) % 2:
                    continue
                dot(col, x, y)
                if i < 3:
                    dot(pal[min(5, i + 1)], x, y + 1)
            # impact flash a little above the ground
            if i < 3:
                s = 5 - i * 2
                fy = cy - 7
                line(pal[0], 1, (cx - s, fy), (cx + s, fy))
                line(pal[0], 1, (cx, fy - s), (cx, fy + s))
                oval(pal[1], cx, fy, 2 - i // 2, 2 - i // 2)
                dot(pal[0], cx, fy)
            # sparks with a little gravity
            for dx, v, life in sparks:
                if i * 3 > life + 2:
                    continue
                x = cx + dx * v * i * 4.2
                y = cy - 7 - v * i * 4 + i * i * 1.1
                dot(pal[min(5, 1 + i // 2)], x, y)
                if i < 3:
                    dot(pal[min(5, 2 + i // 2)], x - dx, y + 1)
            sheet.paste(im, (i * W, row * Hh))
    sheet.save(OUT / "narrative_knock.png")
    print("narrative_knock", sheet.size)
    return sheet


# ---------------------------------------------------------------------- grave
GW, GH = 120, 96
GX, GY = 60, 64
SOIL = "241a30 33253f 4a3550 62496a".split()


def ground(seed):
    # earth patch, 2:1 ellipse with a ragged grassy fringe
    for k in range(60):
        a = r(0, 628) / 100
        from math import cos, sin

        for rad, pal in [(48, SEA[1:4]), (43, SEA[2:5])]:
            x = GX + cos(a) * rad * rnd.uniform(0.85, 1.05)
            y = GY + sin(a) * rad * 0.5 * rnd.uniform(0.85, 1.05)
            oval(pick(pal), x, y, r(3, 7), r(2, 3))
    for rad_x, rad_y, c in [(44, 22, SOIL[0]), (40, 20, SOIL[1]), (33, 16, SOIL[2])]:
        oval(c, GX, GY, rad_x, rad_y)
    for k in range(3):  # the mound catches the light on its upper left
        d.arc((GX - 33 + k, GY - 16 + k, GX + 33 - k, GY + 16 - k), 185, 270, "#" + SOIL[3], width=1)
    for _ in range(140):  # crumbs of soil, lit from the left
        x = GX + r(-36, 36)
        y = GY + r(-15, 15)
        if ((x - GX) / 38) ** 2 + ((y - GY) / 18) ** 2 < 1:
            oval(pick(SOIL[2:]), x, y, 1, 1)
            dot(SOIL[3], x - 1, y - 1)
    # fringe tufts
    for _ in range(46):
        a = r(0, 628) / 100
        from math import cos, sin

        x = GX + cos(a) * 44
        y = GY + sin(a) * 22
        for j in range(r(2, 4)):
            line(pick(SEA[4:8]), 1, (x + j - 1, y), (x + j - 1 + r(-1, 1), y - r(2, 5)))


def roots(grave_marker):
    # roots pushing up through the mound, thick at the base
    def root(pts, w):
        for i, c in enumerate([WOOD[1], WOOD[2], WOOD[3], WOOD[4]]):
            line(c, max(1, w - i * 2 + (1 if i == 3 else 0)), *[(x, y - i * 0.5) for x, y in pts])
        line(WOOD[5], 1, *[(x - 1, y - w // 2 - 1) for x, y in pts])

    root([(34, 70), (42, 66), (50, 68), (58, 64), (70, 62)], 5)
    root([(30, 58), (38, 60), (44, 57), (52, 60)], 3)
    root([(88, 74), (80, 70), (74, 71), (68, 66)], 4)
    root([(94, 58), (86, 57), (80, 60)], 3)
    # a root that has lifted the earth over the shoulder of the coat
    root([(72, 52), (80, 49), (90, 51), (99, 56)], 4)


def coat():
    # A pauldron lying on its side, half in the earth. The open end faces right
    # and the mender's patch shows in the lining.
    cx, cy = 77, 60
    d.pieslice((cx - 15, cy - 14, cx + 15, cy + 14), 180, 360, "#" + STONE[0])
    d.pieslice((cx - 14, cy - 13, cx + 13, cy + 13), 180, 360, "#" + STONE[1])
    d.pieslice((cx - 13, cy - 12, cx + 9, cy + 12), 180, 360, "#" + STONE[2])
    d.pieslice((cx - 12, cy - 11, cx + 4, cy + 11), 180, 360, "#" + STONE[3])
    for k, c in [(3, STONE[2]), (7, STONE[2]), (11, STONE[2])]:  # lames
        d.arc((cx - 14 + k * 0.3, cy - 13 + k * 0.3, cx + 13 - k * 0.3, cy + 13 - k * 0.3), 205, 335, "#" + c)
    d.arc((cx - 12, cy - 11, cx + 3, cy + 11), 210, 262, "#" + STONE[5])
    d.arc((cx - 11, cy - 10, cx + 2, cy + 10), 214, 252, "#" + STONE[4])
    for a in (222, 246, 270):  # rivets along the rim
        from math import cos, radians, sin

        dot("fbd06b", cx - 1 + 11 * cos(radians(a)), cy + 11 * sin(radians(a)))
    # the lining has slipped out of the shell and lies on the soil, patch up
    flap = [(cx + 8, cy + 1), (cx + 20, cy - 3), (cx + 25, cy + 3), (cx + 12, cy + 9)]
    poly(K, *[(x, y + 1) for x, y in flap])
    poly("5a1f2c", *flap)
    for k in range(-6, 14, 4):
        line("7a2a35", 1, (cx + 10 + k, cy + 8), (cx + 18 + k, cy - 2))
    line("a3282f", 1, flap[1], flap[2])
    line("a3282f", 1, flap[0], flap[1])
    patch = [(cx + 13, cy + 1), (cx + 19, cy - 1), (cx + 21, cy + 3), (cx + 15, cy + 6)]
    poly("4a6f8a", *patch)
    line("5d86a3", 1, patch[0], patch[1])
    for a, b in zip(patch, patch[1:] + patch[:1]):
        for t in (0.15, 0.5, 0.85):
            dot("d38136", a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    # soil and clods covering the lower half
    for _ in range(16):
        x = cx + r(-16, 22)
        y = cy + r(5, 10)
        oval(pick(SOIL[1:]), x, y, r(2, 4), r(1, 2))
        dot(SOIL[3], x - 1, y - 1)


def marker():
    # A squared field stone with its top corner broken off. Varric hung a lantern
    # on it for six months, the iron hook and the cold lantern are still there.
    x0, x1, top, base = 42, 66, 20, 64
    depth = 6
    edge_top = [(x0, top + 9), (x0 + 3, top + 3), (x0 + 12, top), (x1 - 9, top + 1), (x1 - 5, top + 6), (x1, top + 8)]
    blend([[(x1, base), (x1 + 18, base - 9), (x1 + 16, base - 3), (x1 - 2, base + 4)]], "0c0a1a", 120)
    # shade face and top face
    poly(STONE[1], (x1, base), (x1 + depth, base - 3), (x1 + depth, top + 5), (x1, top + 8))
    poly(
        STONE[4],
        *edge_top,
        *[(x + depth, y - depth / 2) for x, y in reversed(edge_top)],
    )
    # front face
    poly(STONE[2], (x0, base), *edge_top, (x1, base))
    poly(STONE[3], (x0 + 2, base - 2), (x0 + 2, top + 10), (x0 + 5, top + 5), (x0 + 13, top + 2), (x0 + 13, base - 2))
    for _ in range(46):  # weathering specks
        dot(pick([STONE[1], STONE[2], STONE[4], STONE[3]]), x0 + r(2, 22), r(top + 7, base - 2))
    line(STONE[5], 1, (x0 + 1, base - 3), (x0 + 1, top + 9), (x0 + 4, top + 4), (x0 + 12, top + 1))
    line(STONE[0], 1, (x0, base), (x0, top + 9), *edge_top[1:], (x1, base))
    line(STONE[0], 1, (x0, base), (x1, base))
    line(STONE[0], 1, (x1 - 5, top + 6), (x1 - 4, top + 11), (x1 - 7, top + 14))  # crack
    # KAEL cut in 4x5 letters, the shadow of each stroke below
    glyph = {
        "K": ["1001", "1010", "1100", "1010", "1001"],
        "A": ["0110", "1001", "1111", "1001", "1001"],
        "E": ["1111", "1000", "1110", "1000", "1111"],
        "L": ["1000", "1000", "1000", "1000", "1111"],
    }
    tx, ty = x0 + 3, top + 17
    for n, ch in enumerate("KAEL"):
        for j, row in enumerate(glyph[ch]):
            for i, b in enumerate(row):
                if b == "1":
                    dot(STONE[3], tx + n * 5 + i, ty + j + 1)
                    dot(STONE[0], tx + n * 5 + i, ty + j)
    # moss and grass
    for _ in range(16):
        oval(pick(SEA[3:6]), x1 - r(2, 9), top + r(1, 4), r(1, 3), 1)
    for x in (x0 + 3, x0 + 9, x1 - 5):
        line(SEA[5], 1, (x, base - 1), (x + 1, base - 5))
        line(SEA[6], 1, (x + 2, base - 1), (x + 2, base - 4))
    # iron hook and the cold lantern
    hx, hy = x0 - 1, top + 13
    line(STONE[0], 2, (hx, hy), (hx - 9, hy), (hx - 9, hy + 3))
    line(STONE[3], 1, (hx, hy - 1), (hx - 9, hy - 1))
    lx, ly = hx - 9, hy + 3
    line(STONE[0], 1, (lx, ly), (lx, ly + 2))
    poly(STONE[0], (lx - 4, ly + 4), (lx, ly + 2), (lx + 4, ly + 4))
    poly(STONE[3], (lx - 3, ly + 4), (lx, ly + 3), (lx, ly + 4))
    d.rectangle((lx - 4, ly + 4, lx + 4, ly + 14), fill="#" + STONE[0])
    d.rectangle((lx - 3, ly + 5, lx + 3, ly + 13), fill="#1b1a49")
    line(STONE[1], 1, (lx, ly + 5), (lx, ly + 13))
    line(STONE[3], 1, (lx - 3, ly + 5), (lx - 3, ly + 9))
    d.rectangle((lx - 1, ly + 10, lx + 1, ly + 13), fill="#d9c9a0")  # burnt-down candle
    dot(K, lx, ly + 9)
    poly(STONE[0], (lx - 5, ly + 14), (lx + 5, ly + 14), (lx + 4, ly + 16), (lx - 4, ly + 16))


def socket():
    # where the marker stood: a dark socket in broken earth, loose stones
    oval(SOIL[0], 54, 63, 17, 6)
    oval("0e0a18", 54, 64, 13, 4)
    oval(SOIL[3], 41, 61, 4, 2)
    oval(SOIL[2], 66, 66, 5, 2)
    for x, y in [(38, 66), (45, 68), (62, 69), (70, 62), (48, 58)]:
        oval(STONE[2], x, y, 2, 1)
        dot(STONE[4], x - 1, y - 1)
    for k in range(18):  # earth thrown out when it was pulled
        x = 54 + r(-22, 22)
        y = 63 + r(-9, 9)
        dot(pick(SOIL[2:]), x, y)


def make_grave(pulled):
    begin(GW, GH, 14)
    ground(14)
    if pulled:
        socket()
    roots(not pulled)
    coat()
    if not pulled:
        marker()
    return save("narrative_grave_pulled" if pulled else "narrative_grave")


# ---------------------------------------------------------------------- patch
def make_patch():
    """Inside of the pauldron: quilted lining and a crooked mender's patch."""
    begin(96, 72, 21)
    from math import cos, pi, sin

    dome = [(47.5 + 47.5 * cos(pi + pi * i / 60), 71 + 70 * sin(pi + pi * i / 60)) for i in range(61)]
    with Clip(dome + [(95, 71), (0, 71)]):
        # quilted lining, diagonal seams
        d.rectangle((0, 0, 95, 71), fill="#5a1f2c")
        for _ in range(500):
            dot("4a1624", r(0, 95), r(0, 71))
        for k in range(-72, 100, 9):
            line("3a1020", 1, (k, 71), (k + 71, 0))
            line("7a2a35", 1, (k + 1, 71), (k + 72, 0))
        for k in range(0, 190, 9):
            line("3a1020", 1, (k, 71), (k - 71, 0))
        # the patch: blue-grey wool, ragged, a little crooked
        pts = [(30, 26), (62, 22), (66, 50), (33, 54)]
        poly("2b3a4a", *[(x + 1, y + 2) for x, y in pts])
        poly("4a6f8a", *pts)
        poly("5d86a3", (30, 26), (62, 22), (62, 28), (31, 32))
        for _ in range(70):  # weave
            dot(pick(["3f6079", "557d98", "4a6f8a"]), r(32, 63), r(26, 52))
        for i in range(14):  # frayed edge
            t = i / 13
            line("7a9bb0", 1, (30 + 33 * t, 26 - 4 * t), (30 + 33 * t + r(-1, 1), 26 - 4 * t - r(1, 3)))
            line("3f6079", 1, (33 + 33 * t, 54 - 4 * t), (33 + 33 * t + r(-1, 1), 54 - 4 * t + r(1, 3)))
        # whip stitches in orange thread, uneven length and spacing
        ring = [(30, 26), (62, 22), (66, 50), (33, 54), (30, 26)]
        for a, b in zip(ring, ring[1:]):
            n = max(abs(b[0] - a[0]), abs(b[1] - a[1])) // 4
            for i in range(n):
                t = (i + rnd.uniform(-0.2, 0.2)) / n
                x = a[0] + (b[0] - a[0]) * t
                y = a[1] + (b[1] - a[1]) * t
                line("d38136", 1, (x, y - 2), (x + r(-1, 1), y + 2))
                dot("ffe279", x, y - 2)
        # a loose end of thread
        line("d38136", 1, (60, 46), (66, 50), (72, 48), (74, 53))
        dot("ffe279", 74, 53)
    # steel rim of the pauldron, lit from the upper left
    for k, c in enumerate([STONE[0], STONE[1], STONE[2], STONE[3], STONE[4], STONE[5]]):
        line(c, 1, *[(47.5 + (47.5 - k) * cos(pi + pi * i / 60), 71 + (70 - k) * sin(pi + pi * i / 60)) for i in range(7, 54)])
    line(STONE[0], 1, *[(47.5 + 47.5 * cos(pi + pi * i / 60), 71 + 70 * sin(pi + pi * i / 60) - 1) for i in range(0, 61)])
    return save("narrative_patch")


# ---------------------------------------------------------------------- sword
# The sword left at the bakehouse door (docs/WEST_GATE_NIGHT.md, section 9, item 2). Same canvas as
# narrative_house, transparent elsewhere. A plain company sword in its scabbard, leaning on the
# hinge side of the door with its chape on the step, a strip of bakehouse linen tied above the guard.
SW_FOOT = (84, 221)  # lowest pixel of the chape, on the step top
SW_ROWS = 46  # pixel rows from chape to pommel
SW_LEAN = 9  # the top sits this many px to the right of the foot (leaning into the door)
LINEN, LINEN_SH, LINEN_DK = "f4ead2", "c9bfa8", "8a7a68"  # same linen as the courier's bandage
STEEL = ("eef6ff", "aab9d4", "6977a1", "3a3a50")  # bright, lit, body, shade: plain steel fittings
# The company's scabbards are blue-black leather, the cold side of Kael's own steel, so the sword
# reads against the warm door instead of dissolving into its planks.
LEATHER = ("7d97c4", "4f6794", "33426b", "222c4d")


def sword_parts():
    """Return {(x, y): colour} for the sword, without the outline."""
    parts = {}
    fx, fy = SW_FOOT

    def cx(r):
        return floor(fx + SW_LEAN * r / SW_ROWS + 0.5)

    def row(r, x0, x1, colours):
        """Fill columns cx+x0..cx+x1 of row r. colours(i, n) picks the colour of column i of n+1."""
        for o in range(x0, x1 + 1):
            parts[(cx(r) + o, fy - r)] = colours(o - x0, x1 - x0)

    def steel(i, n):
        return STEEL[1] if i == 0 else STEEL[3] if i == n else STEEL[2]

    # chape: worn bright from being set down on the step
    row(0, 0, 2, lambda i, n: STEEL[0] if i == 0 else STEEL[1])
    row(1, -1, 2, steel)
    row(2, -1, 2, steel)
    # scabbard: four wide, a lit edge down the left, a stitched seam up the shaded side
    for r in range(3, 31):
        row(r, -1, 2, lambda i, n: LEATHER[1] if i == 0 else LEATHER[2] if i < n else LEATHER[3])
        parts[(cx(r) - 1, fy - r)] = LEATHER[0] if r % 3 else LEATHER[1]
        if r % 4 == 1:
            parts[(cx(r) + 2, fy - r)] = LEATHER[2]
    # locket and throat
    for r in (31, 32, 33):
        row(r, -2, 2, steel)
    parts[(cx(32) - 2, fy - 32)] = STEEL[0]
    # crossguard: a bar along the wall direction (rises to the left), three rows thick
    c, y = cx(35), fy - 35
    for x in range(c - 7, c + 7):
        yy = y + (x - c) // 2
        parts[(x, yy - 1)] = STEEL[0] if x < c else STEEL[1]
        parts[(x, yy)] = STEEL[1] if x < c else STEEL[2]
        parts[(x, yy + 1)] = STEEL[2] if x < c else STEEL[3]
    # grip: cord wrap in tan twine on dark wood, so it shows against the strap behind it
    for r in range(37, 43):
        row(r, -1, 1, lambda i, n, r=r: ("d8a875" if r % 2 == 0 else "8a5a3a") if i < n else "5a3a2e")
    # pommel: a plain steel disc
    row(43, -1, 1, steel)
    row(44, -2, 2, steel)
    row(45, -2, 2, steel)
    row(46, -1, 1, steel)
    parts[(cx(44) - 1, fy - 44)] = STEEL[0]
    parts[(cx(45) - 1, fy - 45)] = STEEL[0]
    return parts


def outline_of(parts, colour=K):
    out = {}
    for (x, y) in parts:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            p = (x + dx, y + dy)
            if p not in parts:
                out[p] = colour
    return out


def make_sword_door():
    begin(HW, HH, 63)
    parts = sword_parts()
    rim = outline_of(parts)
    global im, d
    # contact shadow on the step, and the sword's own shadow thrown to the right onto the door leaf
    sh = Image.new("RGBA", im.size)
    sd = ImageDraw.Draw(sh)
    for (x, y) in list(parts) + list(rim):
        sd.point((x + 3, y + 1), (32, 26, 48, 105))
    for x in range(-4, 7):
        sd.point((SW_FOOT[0] + x, SW_FOOT[1] + 1 + (1 if abs(x - 1) < 3 else 0)), (32, 26, 48, 120))
    im = Image.alpha_composite(im, sh)
    d = ImageDraw.Draw(im)
    for (x, y), c in rim.items():
        dot(c, x, y)
    for (x, y), c in parts.items():
        dot(c, x, y)
    # the linen: a knot round the grip above the guard, a long tail that lies over the guard and the
    # throat, a short one on the lit side. Same linen as the courier's bandage in narrative_window_peek.
    fx, fy = SW_FOOT
    c = floor(fx + SW_LEAN * 40 / SW_ROWS + 0.5)
    y = fy - 40
    # knot: three wide, two high, one dark pinch in it
    for dx, dy, col in [(-1, 0, LINEN), (0, 0, LINEN), (1, 0, LINEN_SH), (-1, 1, LINEN_SH), (0, 1, "5a2e32"), (1, 1, LINEN_DK)]:
        dot(col, c + dx, y + dy)
    # long tail: two wide, hangs to the right of the grip, ends in a ragged cut
    for i, dx in enumerate([2, 2, 3, 3, 3, 4, 4, 4, 5, 5]):
        yy = y + 1 + i
        dot(LINEN, c + dx, yy)
        dot(LINEN_SH if i % 3 else LINEN_DK, c + dx + 1, yy)
    dot(LINEN, c + 6, y + 10)
    dot(LINEN_SH, c + 5, y + 11)
    # short tail on the lit side, three rows
    for i, dx in enumerate([-2, -3, -3]):
        dot(LINEN, c + dx, y + 1 + i)
        dot(LINEN_SH, c + dx + 1, y + 1 + i) if i else None
    dot(LINEN, c - 4, y + 4)
    return save("narrative_sword_door")


# --------------------------------------------------------------------- shutter
# A chalked cottage's lit window, on the right face of cottage.png: a dim figure pulls the inner
# shutters closed (docs/WEST_GATE_NIGHT.md, section 9, item 3). The layer is drawn on the cottage canvas
# (230 x 275), 4 frames side by side, and only touches the glass of that window, never the flower box.
CW, CH = 230, 275
CG_X, CG_Y = 153, 221.5  # glass origin on the face: u runs up-right along the wall, z up
CG_U, CG_Z = 23, 28
GLASS_COLOURS = {"ffe971", "ff983c", "c16431", "201a30"}  # glass, leading and the mullion; nothing else


def cg_top(x):
    return 193 - (x - 153) // 2


def cg_bot(x):
    return 221 - (x - 153) // 2  # exclusive


def cottage_glass():
    """Pixels of the cottage window that a shutter may cover: inside the frame and not a flower."""
    base = Image.open(OUT / "cottage.png").convert("RGBA")
    return {
        (x, y)
        for x in range(CG_X, CG_X + CG_U)
        for y in range(cg_top(x), cg_bot(x))
        if "%02x%02x%02x" % base.getpixel((x, y))[:3] in GLASS_COLOURS
    }


PLANKS = "5a2e32 6b3a35 7a4137 4a2530".split()
SH_DK, SH_HI, SH_LIT = "2b1b30", "8a4a3a", "ff983c"


def leaf(f, u0, u1, seed):
    """An inner shutter leaf seen through the glass from outside, columns u0..u1: planks, a joint
    every 4 columns, two battens that follow the wall slope. Dim: the lamp is on its other side."""
    lr = Random(seed)
    col = lr.choice(PLANKS)
    for u in range(u0, u1 + 1):
        if (u - u0) % 4 == 0:
            col = lr.choice(PLANKS)
            rect(f, u, 0, 1, 30, SH_DK)
        else:
            rect(f, u, 0, 1, 30, col)
    for z in (6, 19):
        rect(f, u0, z, u1 - u0 + 1, 3, "392336")
        rect(f, u0, z + 2, u1 - u0 + 1, 1, "7a4137")
        rect(f, u0 + 1, z + 1, 1, 1, "6977a1")
        rect(f, u1 - 1, z + 1, 1, 1, "6977a1")


def figure(f, hu, cheek, arm):
    """The person at the window: a hooded head and a shawl, seen against the lamp. hu is the head's
    column, cheek the column of the one pale pixel on the face (where they look), arm the hand."""
    poly("6b3a35", f(hu - 6, 0), f(hu - 5, 8), f(hu - 2, 12), f(hu + 3, 12), f(hu + 6, 8), f(hu + 7, 0))
    poly("4a2530", f(hu + 1, 0), f(hu + 1, 12), f(hu + 3, 12), f(hu + 6, 8), f(hu + 7, 0))
    oval("6b3a35", *f(hu, 18), 4.5, 5.5)
    oval("8a4a3a", *f(hu - 1, 21), 2.5, 2)
    oval("6b3a35", *f(hu, 18), 4, 5)
    oval("2b1b30", *f(hu - 0.5, 17.5), 2.5, 3.2)
    dot("c9825f", *f(cheek, 17.5))
    dot("c9825f", *f(cheek, 16.5))
    if arm:
        au, az, hand = arm
        line("6b3a35", 3, f(hu + 3, 10), f(au - 1, az))
        line("8a4a3a", 1, f(hu + 3, 12), f(au - 1, az + 2))
        rect(f, au - 1, az - 1, 4, 4, "3a1e2a")
        rect(f, au, az, 2, 2, "c9825f")
        if hand:
            dot("e8a67a", *f(au, az + 1))


def shutter_frame(k):
    begin(CW, CH, 7600 + k)
    f = Face((CG_X, CG_Y), 1)
    if k == 0:  # the figure at the glass, a hand on the right leaf, leaves still folded back
        figure(f, 7, 3.5, (20, 13, True))
        rect(f, 0, 0, 1, 30, "673544")
        rect(f, 21, 0, 2, 30, "673544")
        rect(f, 21, 0, 1, 30, SH_HI)
    elif k == 1:  # the right leaf swings across, the face turns to follow the hand
        figure(f, 8, 11.5, (14, 12, True))
        rect(f, 0, 0, 2, 30, "673544")
        leaf(f, 16, 22, 11)
        rect(f, 16, 0, 1, 30, SH_LIT)
        rect(f, 17, 0, 1, 30, "a65336")
        rect(f, 14, 11, 4, 4, "3a1e2a")
        rect(f, 15, 12, 2, 2, "c9825f")
    elif k == 2:  # both leaves nearly meet: a slit of lamp, a hood in it, a hand on the left edge
        figure(f, 9, 20, (8, 12, False))
        leaf(f, 0, 6, 12)
        leaf(f, 13, 22, 13)
        rect(f, 6, 0, 1, 30, SH_LIT)
        rect(f, 13, 0, 1, 30, SH_LIT)
        rect(f, 7, 11, 3, 4, "3a1e2a")
        rect(f, 7, 12, 2, 2, "c9825f")
    else:  # shut: two leaves, a seam with a thread of lamp in it, an iron hook across
        leaf(f, 0, 10, 12)
        leaf(f, 12, 22, 13)
        for z in range(0, 30):
            rect(f, 11, z, 1, 1, SH_LIT if z % 5 == 2 else "c16431" if z % 2 else "5a2e32")
        rect(f, 8, 12, 7, 3, "3a3a50")
        rect(f, 8, 13, 7, 1, "6977a1")
        rect(f, 14, 11, 1, 5, "3a3a50")
    return im


def make_shutter_close():
    allowed = cottage_glass()
    sheet_ = Image.new("RGBA", (CW * 4, CH))
    for k in range(4):
        frame = shutter_frame(k)
        keep = Image.new("RGBA", frame.size)
        px_in, px_out = frame.load(), keep.load()
        for x, y in allowed:
            px_out[x, y] = px_in[x, y]
        sheet_.alpha_composite(keep, (k * CW, 0))
    return save("narrative_shutter_close", sheet_)


# -------------------------------------------------------------------- preview
def preview_new(out_dir):
    """Review composites of the sword and the shutter over the sprites they belong to, at 1x and 3x."""
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    ground = (54, 50, 70, 255)

    def over(base, *layers):
        c = Image.new("RGBA", base.size, ground)
        c.alpha_composite(base)
        for layer in layers:
            c.alpha_composite(layer)
        return c

    def zoom(img, z):
        return img.resize((img.width * z, img.height * z), Image.NEAREST)

    house = Image.open(OUT / "narrative_house.png").convert("RGBA")
    sword = Image.open(OUT / "narrative_sword_door.png").convert("RGBA")
    # the bakehouse: shut door alone, then with the sword
    pair = Image.new("RGBA", (HW * 2 + 10, HH), ground)
    pair.alpha_composite(over(house), (0, 0))
    pair.alpha_composite(over(house, sword), (HW + 10, 0))
    pair.save(out / "sword_1x.png")
    zoom(pair, 3).save(out / "sword_3x.png")
    # the door area at 6x for the detail
    zoom(over(house, sword).crop((55, 150, 125, 232)), 8).save(out / "sword_door_8x.png")
    # the cottage, four frames of the shutter, and the same mirrored as the chalked cottages are placed
    cottage = Image.open(OUT / "cottage.png").convert("RGBA")
    strip = Image.open(OUT / "narrative_shutter_close.png").convert("RGBA")
    frames = [strip.crop((k * CW, 0, k * CW + CW, CH)) for k in range(4)]
    row = Image.new("RGBA", (CW * 5 + 40, CH), ground)
    row.alpha_composite(over(cottage), (0, 0))
    for k, fr in enumerate(frames):
        row.alpha_composite(over(cottage, fr), ((k + 1) * (CW + 10), 0))
    row.save(out / "shutter_1x.png")
    zoom(row, 3).save(out / "shutter_3x.png")
    box = (130, 160, 205, 245)
    detail = Image.new("RGBA", ((box[2] - box[0]) * 5 + 40, box[3] - box[1]), ground)
    for k in range(5):
        c = over(cottage, frames[k - 1]) if k else over(cottage)
        detail.alpha_composite(c.crop(box), (k * (box[2] - box[0] + 10), 0))
    zoom(detail, 8).save(out / "shutter_window_8x.png")
    flipped = Image.new("RGBA", (CW * 4 + 30, CH), ground)
    for k, fr in enumerate(frames):
        flipped.alpha_composite(over(cottage, fr).transpose(Image.FLIP_LEFT_RIGHT), (k * (CW + 10), 0))
    zoom(flipped, 2).save(out / "shutter_mirrored_2x.png")


# --------------------------------------------------------------------- sheet
def sheet(path, house, knock, chalk, graves, patch):
    S = 3
    base = house["base"]
    combos = [
        base,
        Image.alpha_composite(base, house["narrative_house_gap"]),
        Image.alpha_composite(Image.alpha_composite(base, house["narrative_house_open"]), house["narrative_window_peek"]),
        Image.alpha_composite(base, house["narrative_window_open"]),
    ]
    canvas = Image.new("RGBA", (HW * 4 + 50, HH + 40 + 300), "#2a2538")
    for i, c in enumerate(combos):
        canvas.alpha_composite(c, (10 + i * (HW + 10), 10))
    y = HH + 30
    canvas.alpha_composite(knock, (10, y))
    canvas.alpha_composite(chalk, (410, y + 10))
    canvas.alpha_composite(graves[0], (450, y))
    canvas.alpha_composite(graves[1], (590, y))
    canvas.alpha_composite(patch, (740, y))
    zoom = Image.new("RGBA", (120 * 2 + 96 + 32, 100), "#2a2538")
    zoom.alpha_composite(graves[0], (8, 4))
    zoom.alpha_composite(graves[1], (136, 4))
    zoom.alpha_composite(patch, (264, 4))
    zoom.resize((zoom.width * 5, zoom.height * 5), Image.NEAREST).save(path.replace(".png", "_zoom.png"))
    win = Image.alpha_composite(base, house["narrative_window_peek"]).crop((0, 105, 70, 175))
    win2 = Image.alpha_composite(base, house["narrative_window_open"]).crop((0, 105, 70, 175))
    zw = Image.new("RGBA", (190, 80), "#2a2538")
    zw.alpha_composite(win, (0, 0))
    zw.alpha_composite(win2, (100, 0))
    zw.resize((zw.width * 5, zw.height * 5), Image.NEAREST).save(path.replace(".png", "_window.png"))
    canvas = canvas.resize((canvas.width * 2, canvas.height * 2), Image.NEAREST)
    canvas.save(path)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    house = make_house()
    chalk = make_chalk()
    knock = make_knock()
    graves = (make_grave(False), make_grave(True))
    patch = make_patch()
    make_sword_door()
    make_shutter_close()
    if "--preview-new" in sys.argv:
        preview_new(sys.argv[sys.argv.index("--preview-new") + 1])
    if "--sheet" in sys.argv:
        sheet(sys.argv[sys.argv.index("--sheet") + 1], house, knock, chalk, graves, patch)
