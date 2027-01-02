"""Draws the post illustrations. Run: python3 draw.py  (needs numpy, scipy, pillow)"""
import math, os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, gaussian_filter, zoom

W, H, UP = 640, 360, 3
OUT = os.path.dirname(os.path.abspath(__file__))
C = {k: np.array([int(v[i:i+2], 16) for i in (0, 2, 4)], float) for k, v in dict(
    ink='150d1f', night='2a1a44', violet='4a2f78', plum='7d2f7c', magenta='cb56a8', pink='f1a0c4', blush='f9cec6',
    cream='fdead6', cyan='72d1dc', teal='3f9fb4', peri='8fa0d4', mauve='a29cb9').items()}
PAL = np.array(list(C.values()))
Y, X = np.mgrid[0:H, 0:W].astype(float)

def noise(seed, sx, sy, octaves=5):
    r, out, amp = np.random.default_rng(seed), np.zeros((H, W)), 1
    for _ in range(octaves):
        g = r.random((int(H / sy) + 4, int(W / sx) + 4))
        z = zoom(g, (sy, sx), order=3)[:H, :W]
        out += amp * z
        amp, sx, sy = amp / 2, max(1, sx // 2), max(1, sy // 2)
    return (out - out.min()) / (out.max() - out.min())

def ramp(t, *names):
    """Blend through named colors as t goes from 0 to 1."""
    t = np.clip(t, 0, 1) * (len(names) - 1)
    c = np.array([C[n] for n in names])
    i = np.minimum(t.astype(int), len(names) - 2)
    f = (t - i)[..., None]
    return c[i] * (1 - f) + c[i + 1] * f

def mask(kind, *a, **k):
    im = Image.new('1', (W, H))
    getattr(ImageDraw.Draw(im), kind)(*a, fill=1, **k)
    return np.array(im)

def put(img, m, color, line=2):
    """Paint a shape, with an ink line around it."""
    if line:
        img[binary_dilation(m, iterations=line) & ~m] = C['ink']
    img[m] = C[color] if isinstance(color, str) else color[m]

def dither(img, seed=1, grain=26):
    """Floyd-Steinberg down to the palette, after a little grain so it reads as print."""
    a = img + np.random.default_rng(seed).normal(0, grain, (H, W, 1))
    out = np.zeros((H, W), int)
    for y in range(H):
        for x in range(W):
            i = int(((PAL - a[y, x]) ** 2).sum(1).argmin())
            e = np.clip(a[y, x] - PAL[i], -60, 60) * .85
            out[y, x] = i
            if x + 1 < W: a[y, x + 1] += e * 7 / 16
            if y + 1 < H:
                if x: a[y + 1, x - 1] += e * 3 / 16
                a[y + 1, x] += e * 5 / 16
                if x + 1 < W: a[y + 1, x + 1] += e / 16
    return out

def save(name, img, seed=1):
    ink = (img == C['ink']).all(-1)
    i = dither(img, seed)
    i[ink] = 0
    Image.fromarray(PAL[i].astype('uint8')).resize((W * UP, H * UP), 0).save(f'{OUT}/{name}.png', optimize=True)

def sky(seed=3, cover=.5, low=.55):
    img = ramp(Y / H, 'teal', 'cyan', 'cyan', 'blush')
    n = noise(seed, 128, 40, 6) + (Y / H - low) * .7
    t = (n - (1 - cover)) * 3.2
    lit = gaussian_filter(n, 2) - np.roll(gaussian_filter(n, 2), -7, 0)
    col = ramp(.55 - lit * 9 + (n - .5) * .25, 'cream', 'blush', 'pink', 'magenta')
    m = t > 0
    img[m] = col[m]
    edge = m & ~binary_dilation(~m, iterations=1)
    img[m & ~edge & (noise(seed + 9, 16, 16, 2) > .55)] = C['plum']
    return img

def night(seed=5, glow=True):
    img = ramp(Y / H, 'ink', 'ink', 'night', 'violet') + .01
    n = noise(seed, 160, 64, 6)
    m = (n + Y / H * .25) > .78
    img[m] = ramp((n - .55) * 2.4, 'night', 'violet', 'plum', 'magenta')[m]
    r = np.random.default_rng(seed)
    for x, y in zip(r.integers(0, W, 170), r.integers(0, int(H * .75), 170)):
        img[y, x] = C[['cream', 'cyan', 'pink'][(x + y) % 3]]
    return img

def ridge(img, seed, base, height, peak=.5, dark=False):
    r = np.random.default_rng(seed)
    x = np.arange(W)
    jag = zoom(r.random(W // 16 + 3), 16, order=1)[:W] * 26 + zoom(r.random(W // 5 + 3), 5, order=1)[:W] * 9
    top = base - height * np.maximum(0, 1 - np.abs(x / W - peak) * 1.9) ** 1.15 - jag + 18
    m = Y >= top
    slope = np.gradient(gaussian_filter(top, 1.5))
    depth = (Y - top)
    face = np.sin((X + Y * .55) * .42 + noise(seed, 32, 32, 4) * 15)
    t = .5 + .32 * np.sign(slope) * np.exp(-depth / 120) + face * .2
    put(img, m, ramp(t, *(('pink', 'plum', 'violet', 'night') if dark else ('cream', 'blush', 'mauve', 'violet'))), 2)
    img[m & (face > .86) & (noise(seed + 4, 16, 16, 3) > .42)] = C['ink']
    return top

def donut(img, cx, cy, R, r, parts, colors, gap=.022):
    a = (np.arctan2(X - cx, cy - Y) / (2 * math.pi)) % 1
    d = np.hypot(X - cx, Y - cy)
    at = 0
    for p, c in zip(parts, colors):
        g = gap * .5
        m = (d < R) & (d > r) & (a > at + g * R / np.maximum(d, 1) * .5) & (a < at + p - g * R / np.maximum(d, 1) * .5)
        nxt = {'cream': 'blush', 'blush': 'pink', 'pink': 'magenta', 'cyan': 'teal', 'peri': 'violet', 'magenta': 'plum', 'mauve': 'violet', 'plum': 'violet'}[c]
        put(img, m, ramp((d - r) / (R - r) * .55 + (Y - cy + R) / (4 * R), c, c, nxt), 2)
        at += p

def text(s, size, bold=True):
    from PIL import ImageFont
    for f in ('DejaVuSansMono-Bold.ttf', 'LiberationMono-Bold.ttf'):
        try: return ImageFont.truetype(f, size)
        except OSError: pass
    return ImageFont.load_default(size)

def letter(img, xy, s, size, color):
    im = Image.new('1', (W, H)); ImageDraw.Draw(im).text(xy, s, font=text(s, size), fill=1, anchor='mm')
    img[np.array(im)] = C[color]

PIE = ([.145] * 6 + [.05, .038, .029, .013], ['cream', 'blush', 'pink', 'mauve', 'cyan', 'peri', 'magenta', 'cyan', 'plum', 'pink'])

def sunrise():
    img = sky(3, .42)
    donut(img, 320, 168, 128, 62, *PIE)
    ridge(img, 21, 318, 120, .16); ridge(img, 8, 330, 96, .9)
    n = noise(31, 128, 32, 6) + (Y - 318) / 90
    m = n > .62
    put(img, m, ramp((n - .55) * 1.1, 'cream', 'blush', 'pink', 'magenta'), 1)
    save('1-basket', img)

def capitol():
    img = night(6)
    d = np.hypot(X - 320, Y - 150); m = d < 138
    put(img, m, ramp(noise(2, 64, 64, 6) * .9 + (X - 250) / 700, 'pink', 'magenta', 'peri', 'teal', 'violet'), 0)
    def box(x, y, w, h, t=0.):
        put(img, mask('rectangle', (320 + x - w / 2, y, 320 + x + w / 2, y + h)), ramp((X - 320 - x + w / 2) / max(w, 1) * .8 + t, 'cream', 'blush', 'mauve', 'violet'), 1)
    def cols(x, y, w, h, n):
        for i in range(n):
            cx = 320 + x - w / 2 + (i + .5) * w / n
            put(img, mask('rectangle', (cx, y, cx + max(2, w / n * .32), y + h)), 'ink', 0)
    box(0, 262, 560, 50); cols(-180, 270, 190, 34, 16); cols(180, 270, 190, 34, 16)
    for s in (-1, 1):
        box(s * 245, 246, 96, 66); cols(s * 245, 258, 84, 44, 8)
        put(img, mask('polygon', [(320 + s * 245 - 54, 246), (320 + s * 245, 226), (320 + s * 245 + 54, 246)]), 'blush', 1)
    box(0, 236, 150, 76); cols(0, 252, 130, 56, 11)
    put(img, mask('polygon', [(238, 236), (320, 208), (402, 236)]), 'cream', 1)
    box(0, 186, 112, 30); cols(0, 190, 104, 22, 13); box(0, 180, 122, 6); box(0, 160, 98, 20); cols(0, 163, 92, 14, 13)
    dome = (((X - 320) / 47) ** 2 + ((Y - 160) / 62) ** 2 < 1) & (Y < 160)
    put(img, dome, ramp((X - 273) / 94, 'cream', 'blush', 'mauve', 'violet'), 1)
    for k in (-.75, -.45, -.15, .15, .45, .75):
        img[dome & (np.abs(X - 320 - k * 47 * np.sqrt(np.clip(1 - ((Y - 160) / 62) ** 2, 0, 1))) < .8)] = C['ink']
    box(0, 82, 18, 18); cols(0, 84, 16, 14, 4); box(0, 72, 8, 10); box(0, 60, 3, 12)
    put(img, Y > 312, ramp((Y - 312) / 48, 'plum', 'violet', 'night'), 1)
    r = np.random.default_rng(4)
    for i in range(45):  # 45 calendar pages, one for each day
        x, y = 40 + (i % 15) * 40 + r.integers(-9, 9), 22 + (i // 15) * 52 + r.integers(-13, 13) + abs(i % 15 - 7) * 9
        a = r.uniform(-.6, .6); w, h = 9, 11
        p = lambda u, v: (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a))
        put(img, mask('polygon', [p(-w, -h), p(w, -h), p(w, h), p(-w, h)]), 'cream', 1)
        put(img, mask('polygon', [p(-w, -h), p(w, -h), p(w, -h + 5), p(-w, -h + 5)]), 'magenta', 0)
        for v in (0, 5): put(img, mask('line', [p(-5, v), p(5, v)]), 'mauve', 0)
    save('2-45-days', img)

def bottle():
    img = sky(14, .5, .5)
    put(img, Y > 292 + np.sin(X / 70) * 6, ramp((Y - 285) / 75, 'cream', 'blush', 'pink') , 2)
    def prof(y):
        ys = [44, 60, 62, 120, 165, 205, 250, 300, 312]; ws = [13, 13, 15, 17, 40, 46, 46, 46, 42]
        return np.interp(y, ys, ws)
    w = prof(Y); u = (X - 320) / w
    put(img, mask('ellipse', (262, 300, 430, 326)), 'plum', 0)
    body = (np.abs(u) < 1) & (Y > 44) & (Y < 314)
    put(img, body, ramp((u + 1) / 2, 'cyan', 'cream', 'cyan', 'teal', 'violet'), 2)
    soda = (np.abs(u) < .86) & (Y > 104) & (Y < 306)
    put(img, soda, ramp((u + 1) / 2 + .1, 'magenta', 'plum', 'violet', 'night'), 1)
    img[(np.abs(u + .55) < .09) & (Y > 108) & (Y < 290)] = C['cream']
    label = body & (Y > 196) & (Y < 254)
    put(img, label, ramp((u + 1) / 2, 'blush', 'cream', 'blush', 'pink', 'mauve'), 1)
    letter(img, (320, 226), '1988', 26, 'ink')
    put(img, mask('rectangle', (303, 30, 337, 46)), ramp((X - 303) / 34, 'pink', 'magenta', 'plum'), 2)
    for x in range(306, 337, 5): img[34:46, x] = C['ink']
    r = np.random.default_rng(2)
    for _ in range(46):
        x, y, s = 320 + r.integers(-32, 32), r.integers(112, 300), r.integers(1, 4)
        if abs((x - 320) / prof(y)) < .75 and not 192 < y < 258: put(img, mask('ellipse', (x - s, y - s, x + s, y + s)), 'pink', 0)
    save('3-since-1988', img)

def closed():
    img = night(11)
    for i, x in enumerate(range(-10, W, 66)):  # the street
        h = [150, 205, 120, 235, 175, 215, 135, 190, 160, 220][i % 10]
        put(img, mask('rectangle', (x, 318 - h, x + 64, 330)), ramp((Y - 318 + h) / h, 'violet', 'night', 'night'), 1)
        for wy in range(318 - h + 12, 306, 15):
            for wx in range(x + 8, x + 58, 13): put(img, mask('rectangle', (wx, wy, wx + 6, wy + 8)), 'ink', 0)
    put(img, Y > 318, ramp((Y - 318) / 42, 'plum', 'violet', 'night'), 2)
    d = np.hypot(X - 96, Y - 72); put(img, (d < 38) & (np.hypot(X - 112, Y - 62) > 34), 'cream', 0)
    for s in (-1, 1): put(img, mask('line', [(320, 40), (320 + s * 128, 118)], width=4), 'pink', 1)
    put(img, mask('ellipse', (312, 30, 328, 46)), 'cyan', 2)
    put(img, mask('rounded_rectangle', (164, 118, 476, 232), 12), ramp((Y - 118) / 114, 'pink', 'magenta', 'plum'), 3)
    put(img, mask('rounded_rectangle', (174, 128, 466, 222), 7), ramp((X + Y - 300) / 400, 'cream', 'cream', 'blush'), 2)
    letter(img, (320, 176), 'CLOSED', 72, 'ink')
    put(img, mask('rectangle', (270, 262, 370, 318)), ramp(np.hypot(X - 320, Y - 300) / 70, 'cream', 'cyan', 'teal'), 3)  # one lit door
    put(img, mask('polygon', [(262, 262), (378, 262), (368, 246), (272, 246)]), 'magenta', 2)
    img[262:318, 319:321] = C['ink']
    put(img, mask('polygon', [(270, 321), (370, 321), (420, 359), (220, 359)]), ramp((Y - 318) / 42, 'cyan', 'teal', 'violet'), 0)
    save('4-closed', img)

def stone():
    img = night(17)
    for i in range(1, 60):  # aurora
        x0 = i * 11; h = 60 + 70 * abs(math.sin(i * .37)); m = (np.abs(X - x0 - np.sin(Y / 30 + i) * 5) < 3) & (Y < h + 20) & (Y > 8)
        img[m] = ramp(Y / (h + 20), 'teal', 'peri', 'violet', 'ink')[m]
    ridge(img, 33, 300, 150, .1, True); ridge(img, 12, 306, 130, .95, True)
    put(img, Y > 290 + np.sin(X / 60) * 5, ramp((Y - 288) / 72, 'cream', 'blush', 'pink', 'magenta'), 2)
    put(img, mask('polygon', [(408, 70), (432, 84), (432, 312), (408, 322)]), ramp((Y - 70) / 250, 'violet', 'plum', 'night'), 2)
    put(img, mask('rectangle', (232, 70, 408, 322)), ramp((Y - 70) / 250, 'mauve', 'violet', 'plum'), 2)
    # The squares are a real record: one for each byte.
    rec = open(f'{OUT}/record.txt', 'rb').read().strip(); names = ['violet', 'plum', 'magenta', 'peri', 'cyan', 'pink', 'cream']
    for i, b in enumerate(rec):
        x, y = 238 + i % 15 * 11, 80 + i // 15 * 11
        img[y:y + 10, x:x + 10] = C[names[min(6, max(0, (b - 32) * 7 // 95))]]
    put(img, mask('ellipse', (466, 276, 476, 286)), 'ink', 0); put(img, mask('polygon', [(464, 312), (478, 312), (475, 286), (467, 286)]), 'ink', 0)
    save('5-on-the-record', img)

def balloon():
    img = sky(24, .46, .6)
    ridge(img, 40, 352, 130, .88)
    cx, cy, R = 300, 128, 104
    w = np.where(Y < cy, np.sqrt(np.clip(R * R - (Y - cy) ** 2, 0, None)), np.interp(Y, [cy, cy + 50, cy + 104], [R, R * .83, 22]))
    u = (X - cx) / np.maximum(w, 1); b = (np.abs(u) < 1) & (Y > cy - R) & (Y < cy + 104)
    put(img, b, 'cream', 2)
    a = np.arcsin(np.clip(u, -1, 1)) / math.pi + .5
    for i, c in enumerate([('pink', 'magenta'), ('cream', 'blush'), ('cyan', 'teal'), ('magenta', 'plum'), ('cream', 'blush'), ('peri', 'violet'), ('pink', 'magenta')]):
        m = b & (a >= i / 7) & (a < (i + 1) / 7); img[m] = ramp((Y - cy + R) / 210 + np.abs(u) * .2, *c)[m]
        if i: img[b & (np.abs(a - i / 7) < .9 / np.maximum(w, 8) / math.pi * 1.6)] = C['ink']
    for s in (-1, -.35, .35, 1): put(img, mask('line', [(cx + s * 21, cy + 104), (cx + s * 27, 268)], width=1), 'ink', 0)
    put(img, mask('polygon', [(270, 268), (330, 268), (323, 314), (277, 314)]), 'blush', 2)
    for y in range(270, 314, 6):
        for x in range(272, 330, 8):
            m = mask('rectangle', (x + (y // 6 % 2) * 4, y, x + 5 + (y // 6 % 2) * 4, y + 3)) & mask('polygon', [(270, 268), (330, 268), (323, 314), (277, 314)]); put(img, m, 'plum', 0)
    for i, c in enumerate(['cyan', 'cream', 'magenta', 'peri']): put(img, mask('ellipse', (271 + i * 15, 254, 285 + i * 15, 268)), c, 1)
    put(img, mask('rounded_rectangle', (266, 265, 334, 272), 3), 'pink', 1)
    save('6-balloon', img)

def deleted():
    img = ramp(Y / H, 'cream', 'blush', 'pink') + 0
    n = noise(8, 96, 64, 6); m = n > .6; img[m] = ramp((n - .5) * 2, 'blush', 'pink', 'magenta')[m]
    b = mask('rounded_rectangle', (110, 66, 500, 246), 30) | mask('polygon', [(170, 240), (240, 240), (168, 304)])
    keep = np.random.default_rng(9).random((H // 10 + 1, W // 10 + 1)).repeat(10, 0).repeat(10, 1)[:H, :W]
    fade = (X - 300) / 190
    solid = b & (keep > fade)
    put(img, solid, ramp((X + Y - 200) / 480, 'cyan', 'cyan', 'peri', 'violet'), 2)
    for y, w in ((112, 290), (146, 320), (180, 210)): put(img, mask('rounded_rectangle', (150, y, 150 + w, y + 14), 6) & solid, 'ink', 0)
    r = np.random.default_rng(3)
    for _ in range(110):
        t = r.random() ** 1.5; x = 400 + t * 230 + r.normal(0, 12); y = 156 + r.normal(0, 62) - t * 50; s = int(10 - t * 7)
        put(img, mask('rectangle', (x, y, x + s, y + s)), ['cyan', 'peri', 'magenta', 'violet'][r.integers(4)], 1)
    save('7-deleted', img)

def banner():
    global W, H, X, Y
    W, H = 750, 250  # 3:1, the size of a profile header
    Y, X = np.mgrid[0:H, 0:W].astype(float)
    img = sky(52, .44, .6)
    donut(img, 560, 128, 84, 42, *PIE); ridge(img, 18, 242, 110, .8); ridge(img, 9, 250, 50, .25)
    save('header', img)

if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(4) as p:
        for j in [p.apply_async(f) for f in (sunrise, capitol, bottle, closed, stone, balloon, deleted, banner)]: j.get()
