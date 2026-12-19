from PIL import Image, ImageDraw
from random import randint as r, choice, seed

seed(44)
K, D, S, M, L, H, C, G = (
    "16162c 302b50 494774 6977a1 96aed0 d7f5ff 47fffe fbd06b".split()
)


def start():
    global im, d
    im = Image.new("RGBA", (400, 400))
    d = ImageDraw.Draw(im)


def xy(x, y):
    return round(x) + 200, round(y) + 300


def save(n, *anchors):
    a, b, *_ = im.getbbox()
    out = im.crop(im.getbbox())
    out.save("public/art/" + n + ".png")
    print(n, out.size, [(200 + x - a, 300 + y - b) for x, y in [(0, 0), *anchors]])


def p(c, *pts):
    d.polygon([xy(*v) for v in pts], "#" + c)


def l(c, w, *pts):
    d.line([xy(*v) for v in pts], "#" + c, w)


def e(c, x, y, a, b):
    d.ellipse([xy(x - a, y - b), xy(x + a, y + b)], "#" + c)


W, B, A, T, N = "542d36 975035 e09343 fff1a9 283452".split()


def beam(x, z, a, b, h, colors):
    def f(u, v, k):
        return x + u - v, (x + u + v) * 0.5 - z - k

    for s, w in enumerate([a, b]):

        def q(t, k):
            return f(a, t, k) if s else f(t, b, k)

        p(colors[s], q(0, 0), q(w, 0), q(w, h), q(0, h))
        l(K, 1, q(0, h), q(0, 0), q(w, 0))
        l(colors[2 - s], 1, q(0, h - 1), q(w, h - 1))
        for _ in range(h * w // 19):
            t = r(1, w - 2)
            k = r(1, h - 2)
            l(
                choice([colors[1], colors[2] if not s else K]),
                1,
                q(t, k),
                q(min(t + 3, w - 1), k),
            )
    p(colors[2], f(0, 0, h), f(a, 0, h), f(a, b, h), f(0, b, h))
    l(colors[3], 1, f(0, b, h), f(a, b, h), f(a, 0, h))


def post(x):
    beam(x, 12, 15, 15, 9, [M, D, L, H])
    beam(x, 21, 10, 10, 76, [B, W, A, G])
    for i in [2, 6, 11, 16]:
        y = x / 2 + min(i, 20 - i) * 0.5
        l(W if i < 10 else K, 1, (x + i - 10, y - 23), (x + i - 10, y - 90))
    for z in [20, 29, 78, 86]:
        beam(x, z, 11, 11, 5, [A, W, G, T])
        e(K, x - 5, x / 2 - z, 1, 1)
        e(T, x - 5, x / 2 - z - 1, 0, 0)
    s = 1 if x < 0 else -1
    for c, w in [(K, 10), (W, 8), (B, 5), (A, 1)]:
        l(c, w, (x, x / 2 - 65), (x + 22 * s, x / 2 - 90 + s * 11))


def bell(lit):
    global im, d
    bg = im
    start()
    l(K, 5, (0, -91), (0, -78))
    e(A, 0, -79, 10, 5)
    for i in range(36):
        w = round(10 + min(4, i * 0.6) + 12 * (i / 35) ** 5)
        y = -79 + i
        e(K, 0, y, w + 1, 0)
        for k, c in [(1, "743336"), (0.91, "b75d31"), (0.76, A), (0.38, G), (0.19, T)]:
            e(c, round((k - 1) * w * 0.53), y, round(k * w), 0)
    for i, w in [(1, 11), (4, 13), (7, 14), (22, 15), (25, 16), (28, 18), (31, 21)]:
        y = -79 + i
        d.arc(
            [xy(-w, y - 6), xy(w, y + 5)],
            0,
            180,
            "#" + (T if i in [8, 31] else W),
            2,
        )
    e(G, 0, -44, 26, 6)
    e(K, 0, -42, 25, 6)
    e(W, 0, -43, 21, 4)
    l(G, 1, (-21, -39), (-10, -35), (4, -34), (19, -37))
    e(B, 0, -40, 5, 6)
    e(G, -1, -38, 3, 2)
    p(N, (-10, -63), (-1, -60), (9, -64), (6, -52), (0, -48), (-8, -53))
    p(G, (-7, -60), (-3, -56), (-1, -60), (2, -56), (6, -60), (4, -54), (-5, -54))
    l(T, 1, (-4, -52), (3, -52))
    if lit:
        im = im.rotate(13, center=xy(0, -88))
    bg.alpha_composite(im)
    im = bg
    d = ImageDraw.Draw(im)
    x = 11 if lit else 0
    for c, w in [(W, 4), (G, 2)]:
        l(
            c,
            w,
            (x, -36),
            (x + 2, -27),
            (x - 1, -19),
            (x - 4, -15),
            (x, -12),
            (x + 3, -16),
            (x - 1, -21),
        )


for lit in (False, True):
    seed(54)
    start()
    for z, a, b in [(0, 94, 32), (6, 90, 24)]:
        beam(-a // 2, z + b / 2, a, b, 6, [M, D, L, H])
        for i in range(15, a, 16):
            x = -a / 2 - b + i
            y = (x + b) / 2 - z
            l(S, 1, (x, y), (x, y - 6), (x + b, y - b / 2 - 6))
    post(-37)
    bell(lit)
    post(37)
    beam(-50, 95, 100, 12, 12, [B, W, A, G])
    for x in [-43, -34, 32, 41]:
        beam(x, 95, 4, 13, 13, [A, W, G, T])
        e(K, x - 11, x / 2 - 94, 1, 1)
    e(W, 0, -108, 15, 5)
    e(G, 0, -110, 13, 4)
    if lit:
        for a in range(25, 7, -1):
            layer = Image.new("RGBA", im.size)
            ImageDraw.Draw(layer).ellipse(
                [xy(-a, -121 - a * 0.63), xy(a, -121 + a * 0.63)], (0, 255, 255, 7)
            )
            im.alpha_composite(layer)
    for w, c in [(12, W), (10, G), (8, "1079a2" if lit else D)]:
        p(c, (0, -121 - w * 1.5), (w, -121), (0, -121 + w * 1.5), (-w, -121))
    p(C if lit else M, (0, -133), (-8, -121), (0, -116), (6, -122))
    p(H if lit else L, (-1, -130), (-6, -121), (-2, -122))
    if lit:
        l(H, 1, (-18, -121), (18, -121))
        l(H, 2, (0, -133), (0, -110))
        for i in range(12):
            e(C, r(-22, 22), r(-137, -114), 1, 1)
    save("litbeacon" if lit else "beacon", (0, -121))
start()
# cloak and boots
p(
    "133545",
    (-6, -32),
    (8, -32),
    (19, -12),
    (27, 0),
    (16, -2),
    (19, 2),
    (6, -1),
    (-5, -13),
)
p("176565", (2, -27), (8, -32), (17, -11), (24, -3), (11, -7))
l("48b294", 2, (6, -31), (16, -11), (20, -7))


def limb(a, b, c, w):
    l(K, w + 2, a, b)
    l(c, w, a, b)
    e(c, *b, w // 2, w // 2)


limb((1, -11), (-13, -15), N, 9)
limb((-13, -15), (-14, -3), W, 7)
limb((-14, -3), (-20, -2), W, 6)
l(G, 2, (-17, -11), (-10, -10))
limb((16, 2), (0, 4), W, 8)
limb((4, -12), (-4, 3), N, 10)
e(A, -4, 3, 5, 4)
e(G, -5, 2, 3, 2)
limb((-13, -27), (-19, -15), N, 6)
limb((-19, -15), (-21, -5), W, 5)
e("eba06e", -22, -3, 4, 2)
p(N, (-15, -29), (-7, -36), (6, -32), (9, -12), (-3, -7), (-10, -15))
l(G, 2, (-8, -13), (-3, -10), (7, -14))
l("1c9880", 4, (-13, -28), (-6, -24), (5, -32))
limb((3, -27), (6, -17), N, 8)
e(A, 3, -28, 7, 5)
e(G, 2, -29, 6, 3)
e(T, 0, -30, 3, 1)
limb((5, -16), (-6, -20), "ece1ce", 6)
l("9a1932", 3, (2, -19), (1, -16), (-3, -17))
l("dd4141", 1, (-1, -20), (-3, -16))
e("ce7a51", -8, -20, 4, 3)
# bowed head
e(K, -10, -35, 10, 10)
e("b86543", -12, -33, 7, 7)
p("f1a66e", (-19, -35), (-20, -30), (-17, -30), (-16, -26), (-11, -27), (-8, -35))
e("79372b", -10, -39, 9, 7)
for x, y in [(-21, -39), (-18, -42), (-12, -45), (-6, -44), (-4, -40)]:
    p(W, (x, y), (x + 5, y - 2), (x + 7, y + 3), (x + 1, y + 10))
    l("c16a39", 1, (x, y), (x + 4, y - 1))
l(K, 1, (-18, -31), (-15, -32))
l("f8e5bd", 3, (-19, -35), (-10, -37), (-4, -39))
l("ad2730", 3, (-11, -37), (-8, -37))
save("survivor")
