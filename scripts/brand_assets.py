# Builds the AfriSci Nexus brand assets in public/brand/ from logo.png and signature.png.
# Needs Pillow and the Inter TTFs (npm pack inter-font@3.19.0, extracted to /tmp/ogf).
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, random
B = "public/brand/"
F = "/tmp/ogf/package/ttf/"
def font(n, s): return ImageFont.truetype(F + n, s)
TEAL = (29, 95, 98); TEAL_D = (16, 58, 61); GOLD = (195, 152, 60); GOLD_L = (226, 190, 110); WHITE = (255, 255, 255)

logo = Image.open(B + "logo.png").convert("RGBA")
W, H = logo.size

# 1. Reversed logo for dark backgrounds: teal ink becomes white, gold stays gold.
rev = logo.copy(); px = rev.load()
for y in range(H):
    for x in range(W):
        r, g, b, a = px[x, y]
        if a and g > r + 10 and b > r + 5:          # teal family
            px[x, y] = (255, 255, 255, a)
        elif a and abs(r - g) < 14 and abs(g - b) < 14 and r > 150:   # grey rule and dots
            px[x, y] = (230, 236, 240, a)
rev.save(B + "logo-reverse.png", optimize=True)

# 2. The mark on its own (continent and orbit): columns left of the first empty gap.
alpha = logo.getchannel("A")
cols = [max(alpha.crop((x, 0, x + 1, H)).getdata()) for x in range(W)]
gap = next(x for x in range(int(W * 0.25), W) if all(c < 20 for c in cols[x:x + 6]))
mark = logo.crop((0, 0, gap, H)); mark = mark.crop(mark.getbbox())
side = max(mark.size) + 24
sq = Image.new("RGBA", (side, side), (0, 0, 0, 0)); sq.paste(mark, ((side - mark.width) // 2, (side - mark.height) // 2), mark)
sq.resize((512, 512), Image.LANCZOS).save(B + "logo-mark.png", optimize=True)
mark_rev = rev.crop((0, 0, gap, H)); mark_rev = mark_rev.crop(mark_rev.getbbox())

def gradient(w, h, c1, c2, diag=True):
    g = Image.new("RGB", (w, h)); d = ImageDraw.Draw(g)
    for i in range(w):
        t = i / (w - 1)
        d.line([(i, 0), (i, h)], fill=tuple(int(a + (b - a) * t) for a, b in zip(c1, c2)))
    return g

def network(img, box, n, seed, gold_share=0.3, alpha=110):
    random.seed(seed); x0, y0, x1, y1 = box
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    pts = [(random.randint(x0, x1), random.randint(y0, y1)) for _ in range(n)]
    for i, p in enumerate(pts):
        for q in pts[i + 1:]:
            d = math.dist(p, q)
            if d < 170: od.line([p, q], fill=(200, 230, 225, int(alpha * (1 - d / 170))), width=2)
    for p in pts:
        r = random.choice([3, 4, 5, 7]); col = GOLD_L + (240,) if random.random() < gold_share else (205, 232, 228, 210)
        od.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=col)
    return Image.alpha_composite(img.convert("RGBA"), ov)

# 3. LinkedIn company/page banner 1584 x 396. Bottom left stays calm: LinkedIn puts the logo there.
bw, bh = 1584, 396
ban = gradient(bw, bh, TEAL_D, (24, 82, 86)).convert("RGBA")
ban = network(ban, (1060, 20, 1570, 380), 30, 7)
# soft glow behind the continent
glow = Image.new("RGBA", (bw, bh), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse([1080, -60, 1500, 420], fill=GOLD + (60,))
ban = Image.alpha_composite(ban, glow.filter(ImageFilter.GaussianBlur(70)))
m = mark_rev.resize((int(mark_rev.width * 330 / mark_rev.height), 330), Image.LANCZOS)
ban.alpha_composite(m, (1385 - m.width // 2, 33))
d = ImageDraw.Draw(ban)
d.rectangle([0, 0, bw, 8], fill=GOLD)
lg = rev.resize((int(W * 120 / H), 120), Image.LANCZOS)
ban.alpha_composite(lg, (420, 46))
d.text((424, 192), "Open access research from Africa, for the world.", font=font("Inter-ExtraBold.ttf", 40), fill=WHITE)
d.text((424, 248), "12 peer reviewed journals  •  Crossref DOIs  •  Free to read worldwide", font=font("Inter-Medium.ttf" if False else "Inter-Regular.ttf", 24), fill=(210, 235, 232))
pill = "Publish with us  →  afriscinexus.com"; pf = font("Inter-Bold.ttf", 22); tw = d.textlength(pill, font=pf)
d.rounded_rectangle([424, 300, 424 + tw + 48, 348], radius=24, fill=GOLD)
d.text((448, 311), pill, font=pf, fill=TEAL_D)
ban.convert("RGB").save(B + "linkedin-banner.png", optimize=True)

# 4. LinkedIn logo (company page) 400 x 400 on white, and a profile image on teal.
def square(bg, mk, out, ring=None):
    s = Image.new("RGBA", (400, 400), bg + (255,))
    if ring:
        dd = ImageDraw.Draw(s); dd.ellipse([14, 14, 386, 386], outline=ring, width=6)
    k = mk.resize((int(mk.width * 300 / max(mk.size)), int(mk.height * 300 / max(mk.size))), Image.LANCZOS)
    s.alpha_composite(k, ((400 - k.width) // 2, (400 - k.height) // 2))
    s.convert("RGB").save(B + out, optimize=True)
square(WHITE, mark, "linkedin-logo.png")
square(TEAL_D, mark_rev, "linkedin-profile.png", ring=GOLD)

# 5. Social share image for the subscribe link, now carrying the real logo.
ow, oh = 1200, 630
og = gradient(ow, oh, TEAL_D, (22, 76, 80)).convert("RGBA")
og = network(og, (840, 40, 1170, 590), 26, 7)
g2 = Image.new("RGBA", (ow, oh), (0, 0, 0, 0)); ImageDraw.Draw(g2).ellipse([800, 120, 1250, 560], fill=GOLD + (55,))
og = Image.alpha_composite(og, g2.filter(ImageFilter.GaussianBlur(80)))
mm = mark_rev.resize((int(mark_rev.width * 380 / mark_rev.height), 380), Image.LANCZOS)
og.alpha_composite(mm, (1010 - mm.width // 2, 140))
d = ImageDraw.Draw(og)
d.rectangle([0, 0, ow, 10], fill=GOLD)
lg2 = rev.resize((int(W * 104 / H), 104), Image.LANCZOS); og.alpha_composite(lg2, (66, 46))
d.text((72, 186), "AFRISCI NEWSLETTER", font=font("Inter-Bold.ttf", 24), fill=GOLD_L)
d.text((72, 224), "Africa's research,", font=font("Inter-ExtraBold.ttf", 64), fill=WHITE)
d.text((72, 298), "in your inbox weekly.", font=font("Inter-ExtraBold.ttf", 64), fill=WHITE)
d.text((72, 394), "New papers, AI and emerging research, calls for", font=font("Inter-Regular.ttf", 27), fill=(214, 236, 233))
d.text((72, 431), "papers and publishing tips. Free, every Monday.", font=font("Inter-Regular.ttf", 27), fill=(214, 236, 233))
t = "Subscribe free  →"; tf = font("Inter-Bold.ttf", 30); tw = d.textlength(t, font=tf)
d.rounded_rectangle([72, 500, 72 + tw + 64, 568], radius=34, fill=GOLD); d.text((104, 515), t, font=tf, fill=TEAL_D)
og.convert("RGB").quantize(colors=128, dither=Image.Dither.FLOYDSTEINBERG).save("public/og-subscribe.png", optimize=True)
print("ok", gap)
