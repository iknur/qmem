"""Generates the qmem PWA icons (192/512/maskable) as PNGs."""
from PIL import Image, ImageDraw
import math, os

GREEN = (13, 92, 70, 255)
CREAM = (246, 244, 238, 255)
OUT = os.path.join(os.path.dirname(__file__), "..", "icons")
os.makedirs(OUT, exist_ok=True)


def star_points(cx, cy, outer, inner, points=8):
    pts = []
    for i in range(points * 2):
        r = outer if i % 2 == 0 else inner
        a = -math.pi / 2 + i * math.pi / points
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def make_icon(size, path, scale=1.0):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    radius = int(size * 0.22)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=GREEN)
    cx = cy = size / 2
    outer = size * 0.30 * scale
    inner = outer * 0.46
    d.polygon(star_points(cx, cy, outer, inner), fill=CREAM)
    d.polygon(star_points(cx, cy, outer * 0.62, inner * 0.62), fill=GREEN)
    dot = size * 0.055 * scale
    d.ellipse([cx - dot, cy - dot, cx + dot, cy + dot], fill=CREAM)
    img.save(path, "PNG")


make_icon(192, os.path.join(OUT, "icon-192.png"))
make_icon(512, os.path.join(OUT, "icon-512.png"))
make_icon(512, os.path.join(OUT, "icon-maskable-512.png"), scale=0.78)
make_icon(180, os.path.join(OUT, "icon-180.png"))
print("icons written")
