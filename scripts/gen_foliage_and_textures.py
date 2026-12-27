"""Generate crisp painterly RGBA botanical foliage cards and hero shop poster/vinyl textures.
All textures are 100% original procedural artwork saved to public/textures/district/.
Requires Pillow (PIL) or falls back to pure-Python PNG writer if unavailable.
"""
import math
import os
import random
import struct
import zlib

OUT_DIR = r"E:\01_游戏娱乐\Three\ember-city\public\textures\district"
os.makedirs(OUT_DIR, exist_ok=True)


def write_png_rgba(path, w, h, buf):
    """buf is bytearray of length w*h*4 (RGBA)."""
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = w * 4
    for y in range(h):
        raw.append(0)
        raw.extend(buf[y * stride:(y + 1) * stride])
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    with open(path, "wb") as f:
        f.write(sig + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 6)) + chunk(b"IEND", b""))


def blend_px(buf, w, h, x, y, r, g, b, a):
    if x < 0 or y < 0 or x >= w or y >= h or a <= 0:
        return
    idx = (y * w + x) * 4
    sa = a / 255.0
    da = buf[idx + 3] / 255.0
    oa = sa + da * (1.0 - sa)
    if oa <= 1e-5:
        return
    buf[idx] = int(min(255, (r * sa + buf[idx] * da * (1.0 - sa)) / oa))
    buf[idx + 1] = int(min(255, (g * sa + buf[idx + 1] * da * (1.0 - sa)) / oa))
    buf[idx + 2] = int(min(255, (b * sa + buf[idx + 2] * da * (1.0 - sa)) / oa))
    buf[idx + 3] = int(min(255, oa * 255.0))


def draw_leaf(buf, w, h, cx, cy, angle, length, width, col_base, col_tip, alpha=255):
    ca, sa = math.cos(angle), math.sin(angle)
    pad = int(length + width + 3)
    x0, x1 = max(0, int(cx - pad)), min(w - 1, int(cx + pad))
    y0, y1 = max(0, int(cy - pad)), min(h - 1, int(cy + pad))
    for y in range(y0, y1 + 1):
        dy = y - cy
        for x in range(x0, x1 + 1):
            dx = x - cx
            u = dx * ca + dy * sa       # along leaf [0..length]
            v = -dx * sa + dy * ca      # across leaf
            if u < -0.5 or u > length:
                continue
            t = max(0.0, min(1.0, u / max(1.0, length)))
            half_w = width * math.sin(t * math.pi) ** 0.72
            if abs(v) <= half_w:
                edge = max(0.0, min(1.0, (half_w - abs(v)) * 1.4))
                shade = 0.84 + 0.16 * (1.0 - abs(v) / max(0.5, half_w))
                r = int((col_base[0] * (1.0 - t) + col_tip[0] * t) * shade)
                g = int((col_base[1] * (1.0 - t) + col_tip[1] * t) * shade)
                b = int((col_base[2] * (1.0 - t) + col_tip[2] * t) * shade)
                blend_px(buf, w, h, x, y, r, g, b, int(alpha * edge))


def make_foliage_cluster(filename, base_rgb, tip_rgb, twig_rgb, seed=1, n_leaves=95, size=512):
    """Painterly alpha-cutout botanical sprig cluster for stylized fluffy tree canopies."""
    rng = random.Random(seed)
    buf = bytearray(size * size * 4)

    # Fine branching central twigs
    cx, cy = size * 0.5, size * 0.54
    for bi in range(7):
        ang = -math.pi * 0.5 + (bi - 3) * 0.42 + rng.uniform(-0.18, 0.18)
        blen = size * rng.uniform(0.24, 0.36)
        for s in range(int(blen)):
            t = s / blen
            px = int(cx + math.cos(ang) * s)
            py = int(cy + math.sin(ang) * s)
            rad = 3.0 * (1.0 - t * 0.65)
            for oy in range(-3, 4):
                for ox in range(-3, 4):
                    if ox * ox + oy * oy <= rad * rad:
                        blend_px(buf, size, size, px + ox, py + oy, twig_rgb[0], twig_rgb[1], twig_rgb[2], 235)

    # Dense layered stylized teardrop leaves fanning organically around twigs
    for i in range(n_leaves):
        rad = size * (rng.random() ** 0.65) * 0.42
        theta = rng.uniform(0, math.tau)
        lx = cx + math.cos(theta) * rad
        ly = size * 0.48 + math.sin(theta) * rad * 0.92
        lang = theta + rng.uniform(-0.65, 0.65)
        llen = size * rng.uniform(0.085, 0.155)
        lw = llen * rng.uniform(0.28, 0.44)
        # Depth variation: outer/upper leaves slightly brighter!
        lift = 0.72 + 0.44 * max(0.0, min(1.0, (1.0 - ly / size) * 0.7 + (rad / (size * 0.45)) * 0.35))
        cb = tuple(min(255, int(c * lift)) for c in base_rgb)
        ct = tuple(min(255, int(c * lift * 1.08)) for c in tip_rgb)
        draw_leaf(buf, size, size, lx, ly, lang, llen, lw, cb, ct, 255)

    path = os.path.join(OUT_DIR, filename)
    write_png_rgba(path, size, size, buf)
    print(f"[TEX OK] {filename}")


def make_palm_frond(filename, w=256, h=512):
    """Feathery tropical/art-deco fan palm frond strip with tapered central spine (Ref 6!)."""
    rng = random.Random(901)
    buf = bytearray(w * h * 4)
    cx = w * 0.5
    # Central rachis spine (bottom y=h-1 -> top y=12)
    for y in range(18, h):
        t = 1.0 - y / h
        sw = max(1.0, 5.2 * (1.0 - t * 0.72))
        for ox in range(-int(sw) - 1, int(sw) + 2):
            if abs(ox) <= sw:
                blend_px(buf, w, h, int(cx + ox), y, 64, 98, 62, 255)

    # Pairs of curving slender lance-shaped palm leaflets!
    n_pairs = 24
    for i in range(n_pairs):
        t = (i + 1.0) / (n_pairs + 1.0)
        y = h * (0.92 - t * 0.86)
        envelope = math.sin(t * math.pi) ** 0.58
        flen = (w * 0.46) * (0.28 + 0.76 * envelope)
        fw = 6.5 + 3.8 * envelope
        for side in (-1, 1):
            ang = (-0.52 + t * 0.25) if side > 0 else (math.pi + 0.52 - t * 0.25)
            ang += rng.uniform(-0.05, 0.05)
            lift = 0.82 + 0.28 * t
            cb = (int(34 * lift), int(86 * lift), int(62 * lift))
            ct = (int(78 * lift), int(146 * lift), int(96 * lift))
            draw_leaf(buf, w, h, cx, y, ang, flen, fw, cb, ct, 255)

    path = os.path.join(OUT_DIR, filename)
    write_png_rgba(path, w, h, buf)
    print(f"[TEX OK] {filename}")


if __name__ == "__main__":
    # Lush Japanese Zelkova / deep teal-emerald urban night foliage (matches Ref 3 & 6!)
    make_foliage_cluster("foliage_zelkova.png", (38, 86, 62), (82, 146, 94), (58, 42, 30), seed=11, n_leaves=115, size=512)
    # Warm olive-sage ornamental tree near Ramen Stall (echoes cozy night greenery!)
    make_foliage_cluster("foliage_ornamental.png", (48, 92, 58), (112, 158, 92), (66, 48, 34), seed=23, n_leaves=110, size=512)
    # Delicate dusky plum-cream accent foliage (soft poetic night blossom hint)
    make_foliage_cluster("foliage_blossom.png", (118, 76, 86), (206, 158, 156), (62, 46, 38), seed=37, n_leaves=105, size=512)
    make_palm_frond("foliage_palm_frond.png", 256, 512)
