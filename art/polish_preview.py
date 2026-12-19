"""Preview composites for the polish batch (broken-shield Lockkeeper, alley strips b and c, memorial wall).

python3 art/polish_preview.py OUT_DIR

Reads public/art only and writes PNGs into OUT_DIR. It never writes into the project. The scenes are
put together the way src/interludeScene.js and src/scene.js draw them: night cobbles, the strip at the
alley origin, the wing houses, lamps, the alcove shadows and the foreground silhouettes; the Lockkeeper
at the boss scale of 1.2 on causeway tiles beside Kael.
"""
import sys
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw, ImageEnhance

ART = Path(__file__).resolve().parents[1] / "public/art"
OUTDIR = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/ashen-polish-art")


def ld(n):
    return Image.open(ART / (n + ".png")).convert("RGBA")


def zoom(img, k):
    return img.resize((img.width * k, img.height * k), Image.NEAREST)


def cobbles(img, ox, oy):
    """The night cobbles of the interlude streets, in the code's four colours."""
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, img.width, img.height), fill="#141826")
    rr = Random(5)
    y = 0
    while y < img.height:
        x = -rr.randint(0, 22)
        while x < img.width:
            w, h = 22, 14
            tone = rr.choice(("#1c2132", "#1c2132", "#23293c"))
            d.rectangle((x + 1, y + 1, x + w - 1, y + h - 1), fill=tone)
            if rr.random() < 0.3:
                d.line((x + 1, y + 1, x + w - 2, y + 1), fill="#3a4460")
            x += w
        y += 14


def tinted(sprite, filt):
    im = sprite
    if filt:
        a = im.split()[3]
        rgb = ImageEnhance.Brightness(im.convert("RGB")).enhance(filt)
        im = rgb.convert("RGBA")
        im.putalpha(a)
    return im


def alley(strip, index, name):
    """One alley, 1680 x about 330, world y from -240. strip is the street picture for this alley."""
    ax = 0
    W, H = 1700, 380
    oy = 240  # world y -240 sits at image y 0
    img = Image.new("RGBA", (W, H))
    cobbles(img, 0, 0)

    def put(sprite, x, y, w, h, flip=False, alpha=1.0, filt=None):
        s = sprite.resize((w, h), Image.NEAREST)
        if filt:
            s = tinted(s, filt)
        if flip:
            s = s.transpose(Image.FLIP_LEFT_RIGHT)
        if alpha < 1:
            a = s.split()[3].point(lambda v: int(v * alpha))
            s.putalpha(a)
        img.alpha_composite(s, (int(x), int(y + oy)))

    wings = [
        [("cottage", 980, -252, 210, 224, False), ("bake", 1200, -238, 198, 218, False), ("tavern", 1430, -286, 232, 260, True)],
        [("tavern", 980, -286, 232, 260, False), ("cottage", 1215, -252, 210, 224, True), ("cottage", 1440, -248, 204, 220, False)],
        [("cottage", 985, -250, 206, 222, True), ("tavern", 1200, -286, 232, 260, True), ("cottage", 1438, -252, 210, 224, False)],
    ][index]
    sheets = {k: ld("interlude_night_" + {"bake": "bakehouse"}.get(k, k)) for k in ("cottage", "tavern", "bake")}
    if index > 0:
        put(ld("tower"), ax - 68, -256, 144, 224, filt=0.42)
    img.alpha_composite(strip, (ax, -220 + oy))
    for key, x, y, w, h, flip in wings:
        put(sheets[key], ax + x, y, w, h, flip)
    lamp = ld("lamp")
    for lx in (1065, 1345, 1615):
        put(lamp, ax + lx - 12, -108, 24, 96, filt=0.66)
    for lx in (145, 365, 585, 795, 1180, 1410):
        pass
    shadow = ld("interlude_shadow")
    for lx in (145, 365, 585, 795):
        put(shadow, lx, -56, 96, 52, alpha=0.72)
    for key, sx, sw, sh, flip in (("barrel", 150, 34, 42, False), ("crate", 410, 42, 46, True), ("barrel", 630, 34, 42, False), ("crate", 840, 42, 46, False), ("barrel", 1120, 34, 42, True), ("crate", 1420, 42, 46, False)):
        put(ld(key), ax + sx, 58, sw, sh, flip, 0.92, 0.32)
    wash = Image.new("RGBA", img.size, (9, 14, 38, 40))
    img.alpha_composite(wash)
    out = img.crop((0, 0, 1700, 340))
    out.save(OUTDIR / f"alley_{name}_1x.png")
    zoom(out.crop((60, 0, 540, 240)), 3).save(OUTDIR / f"alley_{name}_3x_a.png")
    zoom(out.crop((520, 0, 1000, 240)), 3).save(OUTDIR / f"alley_{name}_3x_b.png")
    return out


def lockkeeper():
    """The phase 3 sheet beside the phase 1 one, at the boss scale of 1.2, on wet causeway tiles."""
    old, new = ld("lockkeeper"), ld("lockkeeper_broken")
    kael = ld("kael")
    ground = ld("ironhold_causeway")
    cells = [("old", old, 0, 0), ("new", new, 0, 0), ("new", new, 2, 1), ("new", new, 6, 2), ("new", new, 0, 3), ("new", new, 4, 6), ("new", new, 5, 6), ("new", new, 6, 6), ("new", new, 0, 8), ("new", new, 2, 8), ("new", new, 3, 8), ("new", new, 6, 8)]
    for scale in (1, 3):
        W = 168 * len(cells[:6]) + 40
        H = 2 * 190 + 30
        img = Image.new("RGBA", (W, H), (50, 48, 64, 255))
        for ty in range(-1, H // 16 + 2):
            for tx in range(0, W // 64 + 2):
                t = ground.crop((0, 0, 64, 32)) if (tx + ty) % 3 else ground.crop((64, 0, 128, 32))
                img.alpha_composite(t, (tx * 64 + (32 if ty % 2 else 0) - 32, ty * 16 - 16))
        for n, (tag, sheet, c, r) in enumerate(cells):
            cell = sheet.crop((c * 144, r * 144, c * 144 + 144, r * 144 + 144))
            big = cell.resize((173, 173), Image.NEAREST)  # 144 * 1.2
            x = 10 + (n % 6) * 168 + 0
            y = 10 + (n // 6) * 190
            img.alpha_composite(big, (x, y))
            img.alpha_composite(kael.crop((0, 0, 144, 144)), (x + 90, y + 40))
        if scale > 1:
            img = zoom(img, scale)
        img.save(OUTDIR / f"lockkeeper_{scale}x.png")


def wall():
    sheet = ld("ironhold_wall")
    kael = ld("kael").crop((0, 0, 144, 144))
    ground = ld("ironhold_causeway")
    for scale in (1, 3):
        W, H = 460, 330
        img = Image.new("RGBA", (W, H), (50, 48, 64, 255))
        for ty in range(-1, H // 16 + 2):
            for tx in range(0, W // 64 + 2):
                t = ground.crop((0, 0, 64, 32)) if (tx + ty) % 3 else ground.crop((64, 0, 128, 32))
                img.alpha_composite(t, (tx * 64 + (32 if ty % 2 else 0) - 32, ty * 16 - 16))
        img.alpha_composite(sheet.crop((0, 0, 408, 324)), (20, 0))
        img.alpha_composite(kael, (300, 180))
        if scale > 1:
            img = zoom(img.crop((0, 40, 300, 240)), 3)
        img.save(OUTDIR / f"wall_{scale}x.png")


if __name__ == "__main__":
    OUTDIR.mkdir(parents=True, exist_ok=True)
    alley(ld("interlude_street"), 0, "a")
    alley(ld("interlude_street_b"), 1, "b")
    alley(ld("interlude_street_c"), 2, "c")
    lockkeeper()
    wall()
    print("previews in", OUTDIR)
