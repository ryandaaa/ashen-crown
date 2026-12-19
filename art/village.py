from PIL import Image, ImageDraw
from random import choice as pick, randint as r, seed
from math import *

seed(38)
K = "201a30"
W = "593037"
G = "ffc46a"
B = "a65336"


def start():
    global im, d, lights
    im = Image.new("RGBA", (800, 800))
    d = ImageDraw.Draw(im)
    lights = []


def save(name, c):
    x, y, *_ = im.getbbox()
    out = im.crop(im.getbbox())
    out.save("public/art/" + name + ".png")
    print(name, out.size, (c[0] - x, c[1] - y), [(i - x, j - y) for i, j in lights])


def poly(c, *p):
    d.polygon(p, "#" + c)


def line(c, w, *p):
    d.line(p, "#" + c, w)


def oval(c, p, a, b):
    x, y = p
    d.ellipse((x - a, y - b, x + a, y + b), "#" + c)


def face(o, s):
    return lambda x, z: (int(o[0] + s * x), int(o[1] - x * 0.5 - z))


def rect(f, x, z, w, h, c):
    poly(c, f(x, z), f(x + w, z), f(x + w, z + h), f(x, z + h))


def box(o, a, b, h):
    l = face(o, -1)
    u = face(o, 1)
    rect(l, 0, 0, a, h, B)
    rect(u, 0, 0, b, h, W)
    poly("db8546", l(0, h), l(a, h), (o[0] + b - a, o[1] - h - (a + b) / 2), u(b, h))


def leaves(p, n, flower=False):
    x, y = p
    for i in range(n):
        a = x + r(-6, 6)
        b = y + r(-5, 5)
        oval(pick(["293535", "3d5234", "667531"]), (a, b), 3, 3)
        line(pick(["a7a436", "748531", "c9b645"]), 2, (a - 2, b - 1), (a, b - 2))
        if flower and i % 3 == 0:
            oval("cb3344", (a, b), 2, 2)
            oval("ff9365", (a - 1, b - 1), 1, 1)


def bricks(f, w, h, s):
    rect(f, 0, 0, w, h, "372539")
    for z in range(0, h, 8):
        for a in range(-8 if z % 16 else 0, w, 16):
            x = max(a, 0)
            b = min(a + 15, w) - x
            rect(
                f,
                x,
                z + 1,
                b,
                6,
                pick(
                    (
                        "896159 986c5b b38062 835956"
                        if s < 0
                        else "494058 554458 644858 433951"
                    ).split()
                ),
            )
            rect(f, x, z + 6, b, 1, "d59a73" if s < 0 else "806071")
            rect(f, x + 1, z + 4, r(1, 4), 1, "754c4b" if s < 0 else "403449")


def window(f, x, z, w=22, h=28):
    lights.append(f(x, z + h // 2))
    for i, c in [(5, W), (4, K), (1, B), (0, "ff983c")]:
        rect(f, x - w // 2 - i, z - i, w + 2 * i, h + 2 * i, c)
    rect(f, x - w // 2, z + 3, w, h - 8, "ffe971")
    for j in range(w):
        for k in range(h):
            if min((j + k) % 10, (j - k) % 10) == 0:
                d.point(f(x - w // 2 + j, z + k), "#c16431")
    rect(f, x - 1, z, 2, h, K)
    rect(f, x - w // 2, z + h * 0.65, w, 2, K)
    rect(f, x - w // 2 - 6, z - 6, w + 12, 4, W)
    rect(f, x - w // 2 - 6, z - 4, w + 12, 1, "d68248")


def house(big):
    start()
    a, b, h = (120, 144, 160) if big else (92, 100, 88)
    o = (350, 600)
    for s, w in [(1, b), (-1, a)]:
        f = face(o, s)
        plaster = "edac65" if s < 0 else "9b6251"
        rect(f, 0, 0, w, h, plaster)
        for i in range(w * h // 46):
            rect(
                f,
                r(0, w - 5),
                r(8, h - 5),
                r(1, 5),
                r(1, 4),
                pick(("df9458 f4b96f" if s < 0 else "915349 ac7056").split()),
            )
        bricks(f, w, 16, s)

        def beam(x, z, u, v):
            line(K, 8, f(x, z), f(u, v))
            line(W if s < 0 else "392336", 5, f(x, z), f(u, v))
            line("a55a39" if s < 0 else "673544", 1, f(x + 1, z + 2), f(u + 1, v + 2))

        for z in range(16, h, 72):
            for x in [4, w - 4]:
                beam(x, z + 36, x + (30 if x == 4 else -30), z + 64)
            beam(0, z, w, z)
        rect(f, 0, h - 12, w, 12, "62343a")
        for x in [2, w - 2] + ([w / 3, 2 * w / 3] if big else []):
            beam(x, 4, x, h)
        beam(0, h, w, h)
        for z in [30, 103] if big else [33]:
            for x in [w / 6, w / 2, w * 5 / 6] if big else [w / 2]:
                if s == -1 and x == w / 2 and z < 50:
                    continue
                window(f, x, z)
                for t in [-9, 0, 9]:
                    leaves(f(x + t, z - 7), 9, True)
        if s == -1:
            m = w // 2
            for i in range(-24, 25):
                top = int(55 + sqrt(576 - i * i))
                rect(f, m + i, 0, 1, top, K)
                if abs(i) < 19:
                    rect(f, m + i, 4, 1, top - 11, W if i % 5 == 0 else B)
                if i % 2 == 0:
                    rect(f, m + i, top - 7, 1, 5, "bd7750")
            window(f, m, 43, 16, 14)
            for z in (14, 36):
                rect(f, m + 3, z, 16, 3, K)
            oval(G, f(m - 11, 28), 2, 2)
            for i in range(3):
                box((350 - m + 24 - 5 * i, 600 - m / 2 + 12 + 3 * i), 48, 5, 4)
            poly(plaster, f(0, h), f(m, h + 82), f(w, h))
            for x in range(-2, 3):
                beam(m + x * 16, h, m + x * 16, h + 80 - abs(x) * 22)
            window(f, m, h + 13, 18, 24)
    for j in range(10):
        leaves((354 + r(-5, 4), 600 - h + 14 + j * 5), 14)
    # roof courses
    m = a // 2
    f = face(o, -1)
    peak = f(m, h + 78)

    def roof(t, u):
        return (peak[0] + t + u, peak[1] + t * (0.5 + 78 / m) - u * 0.5)

    line(K, 12, roof(0, -7), roof(0, b + 8))
    for t in range(m + 6, 0, -5):
        for i in range(-8, b + 20, 12):
            x = max(-8, i - (t % 2) * 6)
            y = min(i + 12 - (t % 2) * 6, b + 8)
            if y <= x:
                continue
            p = lambda a, k: roof(t + a, k)
            poly("502035", p(-6, x), p(-6, y), p(1, y), p(2, x + 2), p(1, x))
            poly(
                pick("983438 b74332 cf5131 a43530 d66136 b44037".split()),
                p(-6, x),
                p(-6, y - 1),
                p(0, y - 1),
                p(1, x + 2),
                p(0, x),
            )
            line(pick(["ed783c", "d46238"]), 1, p(0, x + 2), p(0, y - 2))
    for end in [roof(m + 10, -8), (peak[0] - m - 18, peak[1] + 82 - m / 2)]:
        for c, n in [(K, 12), (W, 8), ("c77341", 3)]:
            line(c, n, end, roof(0, -8))
    for u in range(-10, b + 9, 8):
        line(W, 10, roof(0, u), roof(0, u + 8))
        line("ed803e", 7, roof(-1, u), roof(-1, u + 7))
        line(G, 2, roof(-2, u), roof(-2, u + 7))
    p = roof(20, b - 25)
    for s in [-1, 1]:
        bricks(face(p, s), 18, 72, s)
    box((p[0], p[1] - 61), 22, 22, 8)
    oval(K, (p[0], p[1] - 80), 10, 5)
    if big:
        f = face((350, 600), 1)
        line(K, 6, f(12, 88), f(-36, 88))
        for x in [-30, -8]:
            rect(f, x, 74, 2, 14, K)
        for i, c in [(3, K), (1, G), (0, W)]:
            rect(f, -34 - i, 44 - i, 30 + 2 * i, 30 + 2 * i, c)
        rect(f, -30, 54, 9, 9, G)
        rect(f, -28, 56, 6, 5, W)
        rect(f, -24, 50, 13, 15, "de842d")
        rect(f, -25, 63, 15, 5, "fff0ae")
    save("tavern" if big else "cottage", (350 + (b - a) // 2, 600 - (a + b) // 4))


house(True)
house(False)


def roundwall(p, a, h, wood=False):
    x, y = p
    for j in range(0, h, 9):
        for i in range(0, 180, 15):
            t = i + j % 2 * 7
            u = min(t + 15, 180)

            def q(t, k):
                return (x - a * cos(radians(t)), y + 0.5 * a * sin(radians(t)) - j - k)

            c = pick(
                ("944636 b46337 cd8147" if wood else "957070 bb8969 a97661").split()
                if i < 90
                else ("572e37 6d3434" if wood else "52415a 403850 60475b").split()
            )
            poly(c, q(t, 0), q(u, 0), q(u, 9), q(t, 9))
            line(K, 1, q(t, 0), q(u, 0), q(u, 9))
            line(K, 1, q(t, 0), q(t, 9))
            line("e6aa6c" if i < 90 else "826073", 1, q(t, 1), q(u, 1))
    oval("dba16e", (x, y - h), a, a // 2)
    oval(K, (x, y - h), a - 7, a // 2 - 4)


start()
roundwall((300, 600), 61, 180)
for y in [597, 510, 455, 428]:
    for k in range(8):
        d.arc(
            (235, y - 32 - k, 365, y + 32 - k),
            0,
            180,
            "#" + (K if k < 2 else "946d63" if k < 7 else "dc9865"),
        )
for x, y in [(270, 573), (330, 573), (300, 499)]:
    f = face((x, y), -1 if x < 300 else 1)
    window(f, 0, 0, 12, 30)
roundwall((300, 438), 69, 27)
for j in range(15):
    a = 81 - j * 5
    y = 414 - j * 8
    oval(K, (300, y), a, a // 2)
    for i in range(0, 180, 10):

        def q(t, k):
            return (
                300 - (a - k) * cos(radians(t)),
                y - k * 2 + 0.5 * (a - k) * sin(radians(t)),
            )

        poly(
            pick(
                ("506184 65799a 485679" if i < 80 else "2d2848 343252 393658").split()
            ),
            q(i, 1),
            q(i + 10, 1),
            q(i + 10, 9),
            q(i, 9),
        )
        line("9d94a0" if i < 80 else "545277", 1, q(i, 1), q(i + 9, 1))
line(K, 4, (300, 300), (300, 260))
oval(G, (300, 290), 5, 5)
poly("c03830", (300, 261), (325, 267), (344, 264), (330, 277), (300, 282))
line(G, 2, (300, 261), (325, 267), (344, 264))
save("tower", (300, 600))
start()
roundwall((300, 600), 22, 36, True)


def rivet(x, y):
    oval(K, (x, y), 1, 1)
    d.point((x, y - 1), "#ffeeae")


def grain(f, w, h, c):
    for i in range(22):
        x = r(1, w - 5)
        z = r(1, h - 1)
        line(c, 1, f(x, z), f(min(x + r(2, 10), w - 1), z))


for x in range(278, 322, 5):
    y = 564 + int(11 * sqrt(1 - ((x - 300) / 22) ** 2))
    line(W, 1, (x, y), (x, y + 35))
    line("dd8742" if x < 300 else B, 1, (x + 1, y), (x + 1, y + 35))
oval(W, (300, 564), 20, 10)
for x in range(-18, 19):
    for y in range(-8, 9):
        if x * x / 324 + y * y / 64 < 1:
            c = [W, G, "bb6538", "c4793a", "c4793a", "bc6534", "ab5533"][
                (x + 2 * y) % 7
            ]
            d.point((300 + x, 564 + y), "#" + c)
oval(W, (308, 564), 3, 2)
oval("df8642", (308, 563), 2, 1)

for y in [596, 571]:
    for k in range(5):
        d.arc(
            (277, y - 11 - k, 323, y + 11 - k), 0, 180, "#" + (K if k < 4 else "897680")
        )
    for x in [-16, -7, 4, 15]:
        rivet(300 + x, y + int(11 * sqrt(1 - (x / 23) ** 2)) - 2)
save("barrel", (300, 600))
start()
box((300, 600), 28, 28, 36)


def lid(x, y):
    return 300 + x - y, 564 - (x + y) // 2


for j in range(0, 28, 7):
    poly(
        pick(["c07640", "cf8046", "dc9149"]),
        lid(0, j),
        lid(28, j),
        lid(28, j + 7),
        lid(0, j + 7),
    )
    line(W, 1, lid(0, j), lid(28, j))
    line(G, 1, lid(0, j + 1), lid(28, j + 1))
    for k in range(4):
        x = r(2, 19)
        y = j + r(2, 6)
        line("a35a38", 1, lid(x, y), lid(x + r(3, 8), y))
for x in [2, 26]:
    line(W, 4, lid(x, 1), lid(x, 27))
    line("eaa652", 3, lid(x, 1), lid(x, 27))
    for y in [3, 25]:
        rivet(*lid(x, y))

for s in [-1, 1]:
    f = face((300, 600), s)
    grain(f, 28, 36, W if s < 0 else "743b35")
    for i in range(0, 29, 7):
        rect(f, i, 0, 1, 36, K)
    for z in [0, 31]:
        rect(f, 0, z, 28, 5, W)
        rect(f, 0, z + 4, 28, 1, G)
    line(K, 6, f(2, 4), f(26, 31))
    line(B, 4, f(2, 4), f(26, 31))
    line("ed9951" if s < 0 else "ba6c43", 1, f(2, 6), f(26, 33))
    for x in (3, 25):
        for z in (2, 33):
            rivet(*f(x, z))
save("crate", (300, 586))
start()
for y, w, h in [(600, 8, 6), (596, 5, 74), (530, 10, 4), (526, 8, 20), (507, 11, 4)]:
    box((300, y), w, w, h)
for s in [-1, 1]:
    rect(face((300, 526), s), 1, 2, 6, 16, "ffed86" if s < 0 else "ffac35")
poly(K, (286, 498), (300, 482), (314, 498), (300, 505))
line(G, 1, (286, 498), (300, 482))
lights.append((300, 512))
save("lamp", (300, 596))
start()
roundwall((300, 600), 40, 27)

for j in range(16):

    def rim(t, a):
        return (300 + a * cos(t * pi / 8), 573 + a * sin(t * pi / 8) / 2)

    poly(
        pick(["ae7661", "d79968", "ab7f70", "e3ad77"]),
        rim(j, 30),
        rim(j, 40),
        rim(j + 1, 40),
        rim(j + 1, 30),
    )
    line(W, 1, rim(j, 30), rim(j, 40))
    line("ffd594", 1, rim(j, 40), rim(j + 1, 40))
oval("25425a", (300, 576), 29, 11)
oval("2b7279", (300, 578), 24, 8)
for x, y in [(285, 579), (292, 583), (312, 577), (307, 581), (280, 575)]:
    line("89d9bb", 1, (x, y), (x + 6, y))
for x in [274, 326]:
    box((x, 573), 5, 5, 49)
line(W, 5, (274, 545), (326, 545))
line(K, 2, (300, 545), (300, 576))
poly("632b36", (252, 534), (276, 510), (324, 486), (348, 534), (300, 558))
for i in range(7):
    y = 534 - i * 5
    a = 48 - i * 7
    poly(
        W,
        (252 + i * 4, y - i * 2),
        (300 - i * 4, y + 24 - i * 2),
        (348 - i * 4, y - i * 2),
        (300 + i * 4, y - 24 + i * 2),
    )
    for s in [-1, 1]:
        f = face((300 - i * 4, y + 22 - i * 2), s)
        rect(f, 0, 0, 47 if s > 0 else 47 - i * 8, 4, "cc5530" if s < 0 else "993638")
        for j in range(0, 47 if s > 0 else 47 - i * 8, 8):
            rect(f, j, 0, 1, 4, W)
line(G, 2, (276, 510), (324, 486))
line(W, 3, (301, 552), (301, 570))
line(G, 1, (300, 556), (300, 570))
d.arc((292, 559, 310, 579), 180, 360, "#" + K, width=2)
for j in range(13):
    oval(W if j in [0, 2, 10, 12] else B, (301, 581 - j), 8 + j // 10, 3)
for x in [294, 298, 302, 306]:
    line(G, 1, (x, 570), (x + 1, 580))
oval(G, (301, 569), 10, 4)
oval(K, (301, 569), 8, 3)
oval("58a2a0", (301, 570), 6, 1)
save("well", (300, 600))
start()
for x in [0, 34]:
    box((300 + x, 583 - x / 2), 94, 4, 5)
for j in range(4):
    box((300, 579 - j * 8), 54, 40, 7)

poly(W, (300, 548), (246, 521), (286, 501), (340, 528))
for j in range(7):
    for i in range(7):
        x = 253 + i * 6 + j * 7
        y = max(506, 520 - i * 3 + j * 3 + r(-2, 2))
        oval("551e30", (x, y), 5, 5)
        oval(pick(["c93726", "e05323", "ab2132", "a49625"]), (x, y - 1), 4, 4)
        oval("ffb04c", (x - 2, y - 2), 1, 1)
        if r(0, 2) == 0:
            line("77852a", 2, (x, y - 3), (x + 4, y - 5))
for sign, w in [(-1, 54), (1, 40)]:
    f = face((300, 579), sign)
    for z in range(0, 32, 8):
        rect(f, 0, z, w, 7, "b56439" if sign < 0 else "713737")
        rect(f, 0, z + 6, w, 1, G if sign < 0 else "c57b4b")
    grain(f, w, 29, W)
    for a in [2, w - 2]:
        rect(f, a - 2, 0, 4, 35, W)
        rect(f, a - 2, 0, 1, 35, "e38e4c")
        for z in (4, 29):
            rivet(*f(a, z))
for x, y in [(275, 570)]:
    for k in range(4):
        d.ellipse((x - 19 + k, y - 21, x + 15 + k, y + 21), outline="#" + K, width=5)
    d.ellipse((x - 16, y - 19, x + 16, y + 19), outline="#bb6c39", width=3)
    for i in range(8):
        a = i * pi / 4
        t = (int(x + 15 * cos(a)), int(y + 17 * sin(a)))
        line(W, 4, (x, y), t)
        line("df914a", 2, (x, y), t)
        rivet(*t)
    oval(K, (x, y), 6, 7)
    oval(B, (x, y), 5, 5)
    oval(G, (x - 1, y - 1), 2, 2)
save("cart", (294, 560))
