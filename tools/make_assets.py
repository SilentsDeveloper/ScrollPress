#!/usr/bin/env python3
"""Build ScrollPress brand assets: icon set, README banner, social preview.

Regenerates every hand-drawn image in this repository from source:

    icons/icon16.png, icons/icon48.png, icons/icon128.png
    docs/assets/icon256.png, docs/assets/banner.png, docs/assets/social-preview.png

Prerequisites: Pillow (tools/requirements.txt) and the Carlito font
(Debian/Ubuntu: `sudo apt install fonts-crosextra-carlito`).
Every image, including the banner background illustration, is drawn by this
script - no binary sources are needed.

Run from the repository root:  python3 tools/make_assets.py
"""
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import glob
import os
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
ICONS = ROOT / "icons"
DOCS = ROOT / "docs" / "assets"
ICONS.mkdir(parents=True, exist_ok=True)
DOCS.mkdir(parents=True, exist_ok=True)

# brand colors (match the extension overlay UI)
BLUE = (59, 130, 246)        # #3b82f6  handle blue
BLUE_DARK = (30, 64, 175)    # #1e40af  gradient bottom
NAVY = (15, 23, 42)          # #0f172a  text
SLATE = (71, 85, 105)        # #475569  secondary text
LIGHT = (191, 219, 254)      # #bfdbfe  lines on page

S = 4  # supersample factor


def find_carlito(bold):
    """Locate the Carlito TTF anywhere in the usual font directories."""
    name = "Carlito-Bold.ttf" if bold else "Carlito-Regular.ttf"
    bases = ("/usr/share/fonts", "/usr/local/share/fonts",
             os.path.expanduser("~/.fonts"), os.path.expanduser("~/Library/Fonts"))
    for base in bases:
        hits = sorted(glob.glob(os.path.join(base, "**", name), recursive=True))
        if hits:
            return hits[0]
    raise SystemExit(f"{name} not found - install fonts-crosextra-carlito "
                     "(Debian/Ubuntu) or drop the TTF into ~/.fonts")


def load_font(bold, size):
    return ImageFont.truetype(find_carlito(bold), size)


def rounded_gradient_icon(size_draw=1024):
    """Draw the ScrollPress mark at high resolution."""
    W = size_draw * S
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0))

    # --- vertical gradient rounded square ---
    grad = Image.new("RGBA", (W, W))
    top, bot = BLUE, BLUE_DARK
    for y in range(W):
        t = y / (W - 1)
        c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
        ImageDraw.Draw(grad).line([(0, y), (W, y)], fill=c)
    mask = Image.new("L", (W, W), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, W - 1, W - 1], radius=int(W * 0.225), fill=255)
    img.paste(grad, (0, 0), mask)

    # --- page (white, centered, slight shadow) ---
    pw, ph = int(W * 0.44), int(W * 0.56)
    px, py = (W - pw) // 2, (W - ph) // 2

    shadow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ds = ImageDraw.Draw(shadow)
    ds.rounded_rectangle([px, py + W * 0.02, px + pw, py + ph + W * 0.02],
                         radius=int(W * 0.018), fill=(0, 0, 40, 90))
    shadow = shadow.filter(ImageFilter.GaussianBlur(W * 0.012))
    img = Image.alpha_composite(img, shadow)

    d = ImageDraw.Draw(img)
    d.rounded_rectangle([px, py, px + pw, py + ph], radius=int(W * 0.018), fill=(255, 255, 255, 255))

    # --- solid blue selection strip in the middle of the page ---
    m = int(W * 0.055)                       # inner margin
    strip_w = int(pw * 0.34)
    sx = px + (pw - strip_w) // 2
    d.rounded_rectangle([sx, py + m, sx + strip_w, py + ph - m],
                        radius=int(W * 0.012), fill=BLUE + (255,))

    # --- text lines left & right of the strip ---
    line_h = int(W * 0.014)
    gap = int(W * 0.034)
    y0 = py + m + int(W * 0.028)
    for i in range(3):
        yy = y0 + i * gap
        if yy + line_h > py + ph - m - int(W * 0.02):
            break
        d.rounded_rectangle([px + m, yy, sx - int(W * 0.045), yy + line_h],
                            radius=line_h // 2, fill=LIGHT + (255,))
        d.rounded_rectangle([sx + strip_w + int(W * 0.045), yy,
                             px + pw - m, yy + line_h],
                            radius=line_h // 2, fill=LIGHT + (255,))

    # --- white drag handles on the strip edges (the product's signature) ---
    hw, hh = int(W * 0.036), int(W * 0.16)
    hy = py + (ph - hh) // 2
    for cx in (sx, sx + strip_w):
        d.rounded_rectangle([cx - hw // 2 - int(W * 0.006), hy,
                             cx + hw // 2 + int(W * 0.006), hy + hh],
                            radius=int(W * 0.02), fill=(255, 255, 255, 255),
                            outline=BLUE + (255,), width=int(W * 0.008))
        # grip notches
        for k in (-1, 0, 1):
            ny = hy + hh // 2 + k * int(W * 0.028)
            d.line([cx - int(W * 0.008), ny, cx + int(W * 0.008), ny],
                   fill=BLUE + (255,), width=int(W * 0.007))

    return img.resize((size_draw, size_draw), Image.LANCZOS)


def save_icons(master):
    for sz in (16, 48, 128):
        master.resize((sz, sz), Image.LANCZOS).save(ICONS / f"icon{sz}.png", optimize=True)
    master.resize((256, 256), Image.LANCZOS).save(DOCS / "icon256.png", optimize=True)
    print("icons saved: 16, 48, 128 (+256 in docs/assets)")


def build_banner_art():
    """1344 x 768 background illustration for the README banner: content flows
    out of the fade into a long PDF page with A4 slice guides."""
    W, H = 1344, 768
    img = Image.new("RGBA", (W, H))

    # --- pale blue vertical gradient background ---
    top, bot = (238, 245, 253), (212, 229, 249)
    for y in range(H):
        t = y / (H - 1)
        c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
        ImageDraw.Draw(img).line([(0, y), (W, y)], fill=c)

    # soft white glow + drop shadow behind the page
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([700, 40, 1300, 600], fill=(255, 255, 255, 36))
    img = Image.alpha_composite(img, glow.filter(ImageFilter.GaussianBlur(50)))
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([862, 122, 1290, 712], radius=14, fill=(20, 40, 90, 34))
    img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(20)))
    d = ImageDraw.Draw(img)

    # ---------------- flow chevrons ----------------
    for i, col in enumerate([(147, 197, 253), (96, 165, 250), (30, 64, 175)]):
        x = 716 + i * 36
        d.polygon([(x, 352), (x, 416), (x + 32, 384)], fill=col + (255,))

    # ---------------- long PDF page ----------------
    d.rounded_rectangle([862, 110, 1290, 700], radius=14, fill=(255, 255, 255, 255))
    # folded corner
    d.polygon([(1236, 110), (1290, 164), (1236, 164)], fill=(219, 234, 254, 255))
    d.line([1236, 110, 1290, 164], fill=(147, 197, 253), width=3)
    d.line([1236, 164, 1236, 110], fill=(147, 197, 253), width=3)
    # header + subtitle bars
    d.rounded_rectangle([894, 150, 1150, 174], radius=8, fill=(30, 64, 175, 255))
    d.rounded_rectangle([894, 190, 1064, 206], radius=7, fill=(191, 219, 254, 255))
    # body text bars
    for i, w in enumerate([364, 338, 364, 296, 364, 338, 364, 252]):
        y = 240 + i * 36
        d.rounded_rectangle([894, y, 894 + w, y + 16], radius=8, fill=(191, 219, 254, 255))
    # A4 slice guides (dashed) - a nod to the page-format option
    for gy in (322, 514):
        x = 894
        while x < 1258:
            d.line([x, gy, min(x + 14, 1258), gy], fill=(147, 197, 253), width=3)
            x += 24

    return img


def build_banner(master):
    """1472 x 480 README banner: text left over soft white fade, illustration right."""
    BW, BH = 1472, 480
    art = build_banner_art()
    # scale art to cover BW x BH then center-crop
    scale = max(BW / art.width, BH / art.height)
    art = art.resize((int(art.width * scale), int(art.height * scale)), Image.LANCZOS)
    x = (art.width - BW) // 2
    y = int((art.height - BH) * 0.62)          # bias a bit toward content center
    art = art.crop((x, y, x + BW, y + BH))

    # left white gradient overlay for text legibility (strong: text zone almost pure white)
    ov = Image.new("RGBA", (BW, BH), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    solid_end = int(BW * 0.47)
    fade_end = int(BW * 0.72)
    od.rectangle([0, 0, solid_end, BH], fill=(255, 255, 255, 255))
    for xx in range(solid_end, fade_end):
        t = (xx - solid_end) / (fade_end - solid_end)
        a = int(255 * (1 - t) ** 1.6)
        od.line([(xx, 0), (xx, BH)], fill=(255, 255, 255, a))
    canvas = Image.alpha_composite(art, ov)

    d = ImageDraw.Draw(canvas)
    # logo mark
    mark = master.resize((88, 88), Image.LANCZOS)
    tx, ty = 64, 92
    canvas.paste(mark, (tx, ty), mark)

    # wordmark
    f_title = load_font(True, 86)
    f_tag = load_font(False, 33)
    f_chip = load_font(True, 25)
    d.text((tx + 112, ty - 6), "ScrollPress", font=f_title, fill=NAVY)
    d.text((tx + 114, ty + 106), "Full-page PDF capture for Chrome", font=f_tag, fill=SLATE)

    # feature chips
    chips = ["Pick your width", "Captures to the very end", "Up to 4x sharp"]
    cx, cy = tx, ty + 190
    for c in chips:
        w = d.textlength(c, font=f_chip)
        box_w = int(w + 44)
        d.rounded_rectangle([cx, cy, cx + box_w, cy + 52], radius=26,
                            outline=BLUE + (255,), width=3)
        d.text((cx + 22, cy + 11), c, font=f_chip, fill=BLUE)
        cx += box_w + 16

    canvas.convert("RGB").save(DOCS / "banner.png", optimize=True)
    print("banner saved")


def build_social(master):
    """1280 x 640 GitHub social preview."""
    W, H = 1280, 640
    img = Image.new("RGBA", (W, H))
    top, bot = (30, 58, 138), (29, 78, 216)     # #1e3a8a -> #1d4ed8
    for y in range(H):
        t = y / (H - 1)
        c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
        ImageDraw.Draw(img).line([(0, y), (W, y)], fill=c)

    # soft glow circles
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([W - 420, -260, W + 260, 420], fill=(255, 255, 255, 26))
    gd.ellipse([-300, H - 320, 380, H + 300], fill=(255, 255, 255, 20))
    img = Image.alpha_composite(img, glow)

    d = ImageDraw.Draw(img)
    mark = master.resize((172, 172), Image.LANCZOS)
    img.paste(mark, ((W - 172) // 2, 108), mark)

    f_title = load_font(True, 104)
    f_tag = load_font(False, 40)
    title = "ScrollPress"
    d.text(((W - d.textlength(title, font=f_title)) // 2, 320), title, font=f_title, fill=(255, 255, 255))
    tag = "Full-page PDF capture - pick your width, keep every pixel"
    d.text(((W - d.textlength(tag, font=f_tag)) // 2, 452), tag, font=f_tag, fill=(191, 219, 254))

    img.convert("RGB").save(DOCS / "social-preview.png", optimize=True)
    print("social preview saved")


if __name__ == "__main__":
    master = rounded_gradient_icon(1024)
    save_icons(master)
    build_banner(master)
    build_social(master)
    print("done")
