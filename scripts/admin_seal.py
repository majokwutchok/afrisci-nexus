# Builds public/brand/admin-seal.png: the official AfriSci Nexus Administration seal used in
# place of a handwritten signature on billing and general office emails.
# Needs Pillow and the Inter fonts (INTER_DIR, default /tmp/ogf/package/ttf/).
import os, math
from PIL import Image, ImageDraw, ImageFont

B = "public/brand/"
F = os.environ.get("INTER_DIR", "/tmp/ogf/package/ttf/")
def font(n, s): return ImageFont.truetype(F + n + ".ttf", s)
TEAL = (16, 58, 61); TEAL_M = (22, 94, 96); GOLD = (195, 152, 60)

S = 4  # draw large, then scale down for smooth edges
W = 480 * S
img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
c = W / 2
def ring(r, width, col):
    d.ellipse([c - r, c - r, c + r, c + r], outline=col, width=width)

d.ellipse([c - 236 * S, c - 236 * S, c + 236 * S, c + 236 * S], fill=(255, 255, 255, 255))
ring(234 * S, 10 * S, TEAL)
ring(214 * S, 3 * S, GOLD)
ring(148 * S, 3 * S, GOLD)

# Text around the band, drawn letter by letter on the circle.
def arc_text(text, radius, start_deg, fnt, col, bottom=False):
    widths = [d.textlength(ch, font=fnt) for ch in text]
    total = sum(widths)
    span = total / radius  # radians
    ang = math.radians(start_deg) - (span / 2 if not bottom else -span / 2)
    for ch, w in zip(text, widths):
        mid = ang + (w / 2 / radius) * (1 if not bottom else -1)
        x = c + radius * math.cos(mid); y = c + radius * math.sin(mid)
        tile = Image.new("RGBA", (int(w) + 40 * S, 80 * S), (0, 0, 0, 0))
        ImageDraw.Draw(tile).text((tile.width / 2, tile.height / 2), ch, font=fnt, fill=col, anchor="mm")
        rot = -math.degrees(mid) - 90 if not bottom else -math.degrees(mid) + 90
        tile = tile.rotate(rot, resample=Image.BICUBIC, expand=True)
        img.alpha_composite(tile, (int(x - tile.width / 2), int(y - tile.height / 2)))
        ang += (w / radius) * (1 if not bottom else -1)

f_band = font("Inter-ExtraBold", 40 * S)
arc_text("AFRISCI NEXUS", 181 * S, -90, f_band, TEAL)
arc_text("ADMINISTRATION", 181 * S, 90, font("Inter-Bold", 34 * S), TEAL, bottom=True)
for deg in (180, 0):
    x = c + 181 * S * math.cos(math.radians(deg)); y = c + 181 * S * math.sin(math.radians(deg))
    d.ellipse([x - 9 * S, y - 9 * S, x + 9 * S, y + 9 * S], fill=GOLD)

# Logo mark in the centre.
mark = Image.open(B + "logo-mark.png").convert("RGBA")
box = 200 * S
k = min(box / mark.width, box / mark.height)
mark = mark.resize((int(mark.width * k), int(mark.height * k)), Image.LANCZOS)
img.alpha_composite(mark, (int(c - mark.width / 2), int(c - mark.height / 2) - 14 * S))
d.text((c, c + 104 * S), "OFFICIAL", font=font("Inter-Bold", 22 * S), fill=GOLD, anchor="mm")

img.resize((480, 480), Image.LANCZOS).save(B + "admin-seal.png")
print("ok", os.path.getsize(B + "admin-seal.png"))
