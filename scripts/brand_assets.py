# Builds the AfriSci Nexus brand assets in public/brand/ from logo.png and signature.png.
# Needs Pillow and the Inter fonts. Set INTER_DIR / INTER_EXT for the font location.
import os, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
B = "public/brand/"
F = os.environ.get("INTER_DIR", "/tmp/ogf/package/ttf/")
EXT = os.environ.get("INTER_EXT", ".ttf")
def font(n, s): return ImageFont.truetype(F + n + EXT, s)
TEAL_D = (16, 58, 61); GOLD = (195, 152, 60); GOLD_L = (226, 190, 110); WHITE = (255, 255, 255)
SOFT = (214, 236, 233)

logo = Image.open(B + "logo.png").convert("RGBA")
W, H = logo.size

# 1. Reversed logo for dark backgrounds: teal ink becomes white, gold stays gold.
rev = logo.copy(); px = rev.load()
for y in range(H):
    for x in range(W):
        r, g, b, a = px[x, y]
        if a and g > r + 10 and b > r + 5:
            px[x, y] = (255, 255, 255, a)
        elif a and abs(r - g) < 14 and abs(g - b) < 14 and r > 150:
            px[x, y] = (230, 236, 240, a)
rev.save(B + "logo-reverse.png", optimize=True)

# 2. The mark on its own (continent and orbit): columns left of the gap before the wordmark.
alpha = logo.getchannel("A").point(lambda v: 255 if v > 60 else 0)
cols = [alpha.crop((x, 0, x + 1, H)).histogram()[255] for x in range(W)]
gap = next(x for x in range(int(W * 0.25), W) if all(c <= 2 for c in cols[x:x + 6]))
def crop_mark(img):
    m = img.crop((0, 0, gap, H))
    return m.crop(m.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox())
mark, mark_rev = crop_mark(logo), crop_mark(rev)
side = max(mark.size) + 24
sq = Image.new("RGBA", (side, side), (0, 0, 0, 0)); sq.paste(mark, ((side - mark.width) // 2, (side - mark.height) // 2), mark)
sq.resize((512, 512), Image.LANCZOS).save(B + "logo-mark.png", optimize=True)

sqr = Image.new("RGBA", (side, side), (0, 0, 0, 0)); sqr.paste(mark_rev, ((side - mark_rev.width) // 2, (side - mark_rev.height) // 2), mark_rev)
sqr.resize((512, 512), Image.LANCZOS).save(B + "logo-mark-reverse.png", optimize=True)
# Favicons and app icon: the mark on white, square.
for size, name in [(192, "favicon-192.png"), (180, "apple-touch-icon.png"), (48, "favicon-48.png")]:
    ic = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    k = sq.resize((size, size), Image.LANCZOS)
    ic.alpha_composite(k)
    ic.convert("RGB").save(B + name, optimize=True)

def gradient(w, h, c1, c2):
    g = Image.new("RGB", (w, h)); d = ImageDraw.Draw(g)
    for i in range(w):
        t = i / (w - 1)
        d.line([(i, 0), (i, h)], fill=tuple(int(a + (b - a) * t) for a, b in zip(c1, c2)))
    return g.convert("RGBA")

def network(img, box, n, seed, alpha=110):
    random.seed(seed); x0, y0, x1, y1 = box
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    pts = [(random.randint(x0, x1), random.randint(y0, y1)) for _ in range(n)]
    for i, p in enumerate(pts):
        for q in pts[i + 1:]:
            d = math.dist(p, q)
            if d < 170: od.line([p, q], fill=(200, 230, 225, int(alpha * (1 - d / 170))), width=2)
    for p in pts:
        r = random.choice([3, 4, 5, 7]); col = GOLD_L + (240,) if random.random() < 0.3 else (205, 232, 228, 210)
        od.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=col)
    return Image.alpha_composite(img, ov)

def glow(img, box, a):
    g = Image.new("RGBA", img.size, (0, 0, 0, 0)); ImageDraw.Draw(g).ellipse(box, fill=GOLD + (a,))
    return Image.alpha_composite(img, g.filter(ImageFilter.GaussianBlur(80)))

def fit(img, h):
    return img.resize((int(img.width * h / img.height), h), Image.LANCZOS)

# 3. LinkedIn banner 1584 x 396. The bottom left stays clear: LinkedIn puts the page logo there.
bw, bh = 1584, 396
ban = gradient(bw, bh, TEAL_D, (24, 82, 86))
ban = network(ban, (1150, 20, 1575, 376), 30, 7)
ban = glow(ban, (1170, -40, 1560, 430), 75)
m = fit(mark_rev, 330); ban.alpha_composite(m, (1372 - m.width // 2, (bh - m.height) // 2))
d = ImageDraw.Draw(ban)
d.rectangle([0, 0, bw, 8], fill=GOLD)
lg = fit(rev, 104); ban.alpha_composite(lg, (408, 28))
hf = font("Inter-ExtraBold", 46)
d.text((418, 142), "Open access research", font=hf, fill=WHITE)
d.text((418, 196), "from Africa, ", font=hf, fill=WHITE)
d.text((418 + d.textlength("from Africa, ", font=hf), 196), "for the world.", font=hf, fill=GOLD_L)
d.text((420, 262), "12 peer reviewed journals  •  Crossref DOIs  •  Free to read", font=font("Inter-Regular", 23), fill=SOFT)
pill = "Publish with us  →  afriscinexus.com"; pf = font("Inter-Bold", 22); tw = d.textlength(pill, font=pf)
d.rounded_rectangle([420, 310, 420 + tw + 48, 358], radius=24, fill=GOLD)
d.text((444, 321), pill, font=pf, fill=TEAL_D)
ban.convert("RGB").save(B + "linkedin-banner.png", optimize=True)

# 4. LinkedIn page logo (white) and profile picture (teal with gold ring), 400 x 400.
def square(bg, mk, out, ring=None, size=290):
    s = Image.new("RGBA", (400, 400), bg + (255,))
    if ring: ImageDraw.Draw(s).ellipse([12, 12, 388, 388], outline=ring, width=7)
    k = mk.resize((int(mk.width * size / max(mk.size)), int(mk.height * size / max(mk.size))), Image.LANCZOS)
    s.alpha_composite(k, ((400 - k.width) // 2, (400 - k.height) // 2))
    s.convert("RGB").save(B + out, optimize=True)
square(WHITE, mark, "linkedin-logo.png")
square(TEAL_D, mark_rev, "linkedin-profile.png", ring=GOLD, size=250)

# 5. Social share image for the subscribe link, carrying the real logo.
ow, oh = 1200, 630
og = gradient(ow, oh, TEAL_D, (22, 76, 80))
og = network(og, (840, 40, 1170, 590), 26, 7)
og = glow(og, (800, 120, 1250, 560), 60)
mm = fit(mark_rev, 360); og.alpha_composite(mm, (1010 - mm.width // 2, 150))
d = ImageDraw.Draw(og)
d.rectangle([0, 0, ow, 10], fill=GOLD)
lg2 = fit(rev, 100); og.alpha_composite(lg2, (64, 44))
d.text((72, 186), "AFRISCI NEWSLETTER", font=font("Inter-Bold", 24), fill=GOLD_L)
d.text((72, 224), "Africa's research,", font=font("Inter-ExtraBold", 64), fill=WHITE)
d.text((72, 298), "in your inbox weekly.", font=font("Inter-ExtraBold", 64), fill=WHITE)
d.text((72, 394), "New papers, AI and emerging research, calls for", font=font("Inter-Regular", 27), fill=SOFT)
d.text((72, 431), "papers and publishing tips. Free, every Monday.", font=font("Inter-Regular", 27), fill=SOFT)
t = "Subscribe free  →"; tf = font("Inter-Bold", 30); tw = d.textlength(t, font=tf)
d.rounded_rectangle([72, 500, 72 + tw + 64, 568], radius=34, fill=GOLD); d.text((104, 515), t, font=tf, fill=TEAL_D)
og.convert("RGB").quantize(colors=128, dither=Image.Dither.FLOYDSTEINBERG).save("public/og-subscribe.png", optimize=True)
print("ok gap", gap)
