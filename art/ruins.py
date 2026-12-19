from PIL import Image, ImageDraw
from random import randint as r, choice, seed
from math import sin, cos, pi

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


def vine(x, y, n):
    for i in range(n):
        x += r(-2, 2)
        y += 2
        for j in range(r(1, 4)):
            u = x + r(-4, 4)
            v = y + r(-3, 2)
            e("14243b", u, v, 3, 3)
            p(
                choice(["28615b", "224459", "3e815e", "244952"]),
                (u - 3, v),
                (u, v - 3),
                (u + 3, v - 2),
                (u + 1, v + 2),
            )
            l(choice(["87b856", "57a779", "6ab886"]), 1, (u - 2, v - 1), (u, v - 3))
            if r(0, 14) == 0:
                e("c280ed", u, v, 1, 1)


def stone(x, y, a, h):
    for s in (-1, 1):

        def q(t, z):
            return x + s * t, y + a * 0.5 - t * 0.5 - z

        p(
            choice([M, "606993", "56628a"] if s == -1 else [D, "38375c", "414065"]),
            q(0, 0),
            q(a, 0),
            q(a, h),
            q(0, h),
        )
        l(K, 1, q(0, 0), q(a, 0), q(a, h))
        l(L if s == -1 else M, 1, q(0, h - 1), q(a, h - 1))
        for i in range(a * h // 24):
            u = r(1, a - 3)
            v = r(1, h - 2)
            l(
                choice([S, "7c87ad"] if s == -1 else [D, S]),
                1,
                q(u, v),
                q(u + r(0, 3), v),
            )
    p(L, (x - a, y - h), (x, y - h - a / 2), (x + a, y - h), (x, y - h + a / 2))
    l(H, 1, (x - a, y - h), (x, y - h + a / 2), (x + a, y - h))


def column(x, y):
    for z, a, h in [
        (0, 33, 8),
        (8, 28, 7),
        (15, 23, 4),
        *((19 + 14 * i, 20, 14) for i in range(5)),
    ]:
        stone(x, y - z, a, h)
    for s in [-1, 1]:
        for t in [5, 14]:
            u = x + t * s
            v = y - t / 2
            l(D if s < 0 else K, 4, (u, v - 12), (u, v - 79))
            l(L if s < 0 else M, 1, (u + 2, v - 12), (u + 2, v - 79))
    l(
        K,
        1,
        (x - 18, y - 43),
        (x - 11, y - 39),
        (x - 12, y - 35),
        (x, y - 29),
        (x + 2, y - 21),
    )
    vine(x - 17, y - 22, 9)


start()
column(0, 0)
p(
    S,
    (-20, -89),
    (-20, -107),
    (-10, -102),
    (-5, -110),
    (2, -94),
    (12, -91),
    (20, -100),
    (20, -89),
    (0, -79),
)
p(M, (-20, -89), (-20, -107), (-3, -95), (0, -79))
p(
    L,
    (-20, -107),
    (-9, -115),
    (-3, -107),
    (3, -111),
    (20, -100),
    (12, -91),
    (2, -94),
    (-5, -98),
    (-4, -93),
)
l(H, 2, (-20, -107), (-4, -93), (-5, -98), (2, -94), (12, -91))
vine(-14, -106, 19)
vine(-3, -98, 7)
vine(12, -98, 12)
save("pillar")
start()
for x in [-72, 72]:
    y = x / 2
    column(x, y)
    for z, a, h in [(89, 24, 7), (96, 29, 6), (102, 25, 5)]:
        stone(x, y - z, a, h)


# pointed arch extruded along the receding axis
def arc(s, t, b, depth=0):
    x = s * (50 + 39 * b) * (1 - t * t)
    return x - depth, x * 0.5 - 93 - (65 + 34 * b) * t + depth * 0.5


for front in [False, True]:
    for s in [-1, 1]:
        for j in range(9):
            a = j / 9
            b = a + 1 / 9

            def q(t, v, k=16):
                return arc(s, t, v, k)

            if not front:
                for v in [0, 1]:
                    p(D if not v else L, q(a, v), q(b, v), q(b, v, -16), q(a, v, -16))
                    l(K, 1, q(a, v), q(a, v, -16))
                    l(H if v else S, 1, q(a + 0.006, v), q(a + 0.006, v, -16))
                    for i in range(20):
                        k = r(-15, 11)
                        t = a + r(1, 10) / 100
                        l(
                            choice([M, "b5c8de"] if v else [S, K]),
                            1,
                            q(t, v, k),
                            q(t, v, k + r(0, 4)),
                        )
                continue
            p(choice([M, "586590", "6f7fa5"]), q(a, 0), q(b, 0), q(b, 1), q(a, 1))
            l(D, 2, q(a, 0), q(a, 1))
            l(H, 1, q(a + 0.007, 0), q(a + 0.007, 1))
            for u, c, w in [
                (0.08, D, 5),
                (0.14, L, 2),
                (0.21, S, 2),
                (0.83, D, 4),
                (0.9, L, 2),
                (0.99, H, 1),
            ]:
                l(c, w, q(a, u), q(b, u))
            for _ in range(10):
                t = a + r(1, 9) / 100
                v = r(25, 70) / 100
                l(choice([L, S]), 1, q(t, v), q(t + 0.01, v))
for x in [-72, 72]:
    vine(x - 15, x * 0.5 - 108, 19)
    vine(x + 6, x * 0.5 - 97, 10)
for t in [0.34, 0.51, 0.56, 0.68, 0.8, 0.93]:
    vine(*arc(-1, t, 0.98, 8), r(6, 18))


def gem(x, y, a):
    for k, c in [(a + 4, K), (a + 2, L), (a, "16758c"), (a - 2, C)]:
        p(c, (x - k, y), (x, y - 1.6 * k), (x + k, y), (x, y + 1.6 * k))
    l(H, 2, (x - 2, y), (x, y - a))


for t in [0.4, 0.6, 0.65, 0.85]:
    vine(*arc(1, t, 0.98, -3), r(5, 11))
gem(-16, -168, 8)
save("gate", (-72, -36), (72, 36), (-16, -168))
start()
for z, a, h in [(0, 62, 8), (8, 55, 6), (14, 46, 20), (34, 51, 7)]:
    stone(0, -z, a, h)
for s in [-1, 1]:
    for j in range(5):
        x = s * (6 + j * 8)
        y = -1 - j * 4
        l(
            C,
            1,
            (x, y + 3),
            (x - 3, y - 2),
            (x, y - 6),
            (x + 3, y - 1),
            (x, y + 3),
            (x, y + 6),
        )
        if j % 2:
            l(C, 1, (x, y - 4), (x, y + 2))

    # wings
    def pt(x, y):
        return s * x, -y

    def feather(c, *pts):
        p(c, *[pt(*v) for v in pts])

    for i in range(10):
        x = 81 - 3 * i - (i % 2) * 4
        y = 172 - 12 * i - (i % 3) * 2
        feather(D, (12, 87), (x - 23, y + 3), (x, y), (x - 8, y - 15), (20, 68))
        feather(M, (12, 87), (x - 21, y + 1), (x - 1, y), (x - 10, y - 12), (20, 74))
        feather(L, (21, 90), (x - 16, y - 3), (x - 1, y), (x - 11, y - 8))
        l(H, 1, pt(x - 21, y + 1), pt(x - 1, y), pt(x - 10, y - 12))
    for j in range(3):
        for i in range(6):
            x = 55 - j * 10 - i * 2
            y = 137 - i * 8 - j * 4
            feather(S, (x, y), (x - 3, y - 14), (x - 18, y - 20), (x - 10, y - 3))
            feather(
                L if j == 1 else M,
                (x, y),
                (x - 4, y - 11),
                (x - 16, y - 17),
                (x - 9, y - 3),
            )
            l(H, 1, pt(x, y), pt(x - 4, y - 11))
    # robe
    feather(D, (0, 132), (22, 115), (18, 87), (34, 43), (8, 32), (0, 32))
    for x in [29, 20, 12]:
        feather(M if s < 0 else S, (x * 0.5, 97), (x, 43), (x - 6, 37), (x - 12, 39))
        feather(L if s < 0 else M, (x * 0.5, 96), (x - 5, 43), (x - 8, 40))
    feather(S, (0, 134), (24, 125), (32, 101), (25, 82), (5, 95))
    feather(L if s < 0 else M, (0, 134), (23, 125), (30, 103), (18, 117), (8, 112))
    feather(M, (30, 103), (24, 90), (6, 102), (8, 107))
    l(H, 2, pt(3, 134), pt(23, 125), pt(29, 106))
    l(L, 3, pt(29, 103), pt(11, 110))
    e(L, s * 6, -105, 6, 5)
    for j in range(3):
        l(S, 1, pt(2, 102 + 2 * j), pt(7, 102 + 2 * j))
# hood
p(M, (-20, -118), (-16, -147), (-9, -158), (3, -162), (16, -151), (20, -121), (0, -111))
p(L, (-20, -118), (-16, -147), (-9, -158), (3, -162), (-3, -152), (-12, -142))
p(K, (-13, -127), (-10, -143), (0, -151), (11, -141), (14, -128), (1, -116))
l(H, 2, (-19, -121), (-11, -145), (0, -152), (12, -143))
p(S, (-8, -134), (0, -129), (9, -135), (5, -125), (0, -122), (-6, -126))
for s in [-1, 1]:
    l(C, 2, (3 * s, -135), (7 * s, -136))
# sword
p(H, (-5, -91), (5, -91), (4, -42), (0, -28), (-4, -42))
p(M, (0, -91), (5, -91), (4, -42), (0, -28))
l(C, 1, (0, -89), (0, -31))
l(D, 5, (-21, -88), (-16, -94), (16, -94), (21, -88))
l(H, 2, (-21, -90), (-16, -96), (16, -96), (21, -90))
gem(0, -94, 6)
for x in [-47, -35, 32, 43]:
    vine(x, -44 + (51 - abs(x)) * 0.5, r(8, 17))
save("shrine", (0, -94), (0, -135))
start()
for z, a, h in [(0, 13, 5), (5, 9, 6)]:
    stone(0, -z, a, h)
l(K, 6, (0, -8), (0, -120))
l("a76239", 3, (-1, -9), (-1, -120))
l(G, 1, (-2, -9), (-2, -120))
p("ad692f", (-6, -118), (0, -134), (6, -118), (0, -111))
p(G, (-6, -118), (0, -134), (0, -111))


def flag(x, t):
    return x, -117 + x * 0.5 + t


l(K, 6, flag(-6, 0), flag(51, 0))
l(G, 2, flag(-6, -1), flag(51, -1))
for x in [-6, 51]:
    e(G, *flag(x, 0), 3, 3)
for x in range(5, 46):
    h = 56 + int(17 * abs(cos((x - 5) * pi / 20))) + r(-2, 2)
    if x in (13, 21, 33, 35):
        h -= r(6, 17)
    c = ["392055", "572772", "76368d", "87439f", "6d3286"][int(2 + 2 * sin(x * 0.68))]
    l(c, 1, flag(x, 2), flag(x, h))
    if x % 8 < 5:
        l("cc9055", 1, flag(x, h - 6), flag(x, h - 4))
for x in (7, 43):
    l(G, 2, flag(x, 2), flag(x, 64))
for t in [6, 9]:
    l(G, 1, flag(5, t), flag(45, t))
for s in [-1, 1]:

    def u(x, t):
        return flag(25 + s * x, t)

    p(G, u(0, 15), u(5, 30), u(14, 24), u(10, 37), u(0, 45))
    l(G, 2, u(0, 52), u(0, 45), u(13, 40))
p("56205f", flag(25, 24), flag(29, 34), flag(25, 40), flag(21, 34))
save("standard")
start()
stone(0, 0, 17, 5)
stone(0, -5, 12, 6)
for s in [-1, 1]:
    l(K, 6, (s * 10, -8), (s * 6, -17), (s * 14, -31))
    l("b75c34", 2, (s * 10, -8), (s * 6, -17), (s * 14, -31))
for i in range(15):
    e(K if i % 6 == 0 else "703549", 0, -24 - i, 11 + i, 6 + i // 3)
for x in range(-21, 22, 7):
    l("db6533", 2, (x, -34 + int(7 * cos(x / 16))), (x * 0.55, -18))
e("e07d39", 0, -39, 25, 11)
e("812947", 0, -39, 23, 9)
for i in range(14):
    x = r(-16, 16)
    h = r(9, 26)
    for k, c in [(6, "c6342c"), (5, "ff6323"), (3, "ffb82a"), (2, "fff091")]:
        y = -37 - h * k / 6
        p(c, (x - k, -38), (x - k, y + 6), (x + 4, y - 2), (x + 2, y + 6), (x + k, -38))
        e(c, x, -38, k, k // 2)
for i in range(10):
    e(G, r(-19, 19), r(-73, -59), 1, 1)
for a, c in [(12, "ff6c19"), (9, "ffbd23"), (6, "fff89d")]:
    p(
        c,
        (-a, -38),
        (-a, -41 - a),
        (-a // 2, -43 - a),
        (3, -39 - a * 2),
        (2, -41 - a),
        (a, -43 - a),
        (a, -38),
    )
    e(c, 0, -39, a, a // 3)
save("brazier", (0, -46))
