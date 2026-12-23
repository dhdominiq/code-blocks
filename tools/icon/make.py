"""Draws the logo for every system from one set of numbers. Usage: uv run --no-project --with pillow python tools/icon/make.py
macOS gets separate layers (build/icon.icon): the system makes the light, dark, clear and tinted versions itself.
Windows and Linux get a ready picture in every size, with thicker lines in the small ones."""
import json, math, os
from PIL import Image, ImageDraw
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
BLUE, DEEP, WHITE, GOLD = '#2f74e0', '#174fa8', '#ffffff', '#ffc83d'
# The C: centre, radius, half of its opening in degrees. The pluses: centres, and half of their length with the round ends.
CX, CY, R, OPEN = 446, 512, 212, 57
PLUS, HALF = (569, 764), 79

def layers(c=104, p=52):
    ARM = HALF - p / 2
    a = math.radians(OPEN); x, y = CX + R * math.cos(a), R * math.sin(a)
    big = f'<path d="M{x:.1f} {CY - y:.1f}A{R} {R} 0 1 0 {x:.1f} {CY + y:.1f}" fill="none" stroke="{WHITE}" stroke-width="{c}" stroke-linecap="round"/>'
    d = ''.join(f'M{q} {CY - ARM}V{CY + ARM}M{q - ARM} {CY}H{q + ARM}' for q in PLUS)
    return big, f'<path d="{d}" fill="none" stroke="{GOLD}" stroke-width="{p}" stroke-linecap="round"/>'
svg = lambda body: f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{body}</svg>\n'

def draw(size, margin):
    c, p = (124, 72) if size <= 24 else (114, 62) if size <= 48 else (104, 52)
    ARM = HALF - p / 2
    n = max(4, 2048 // size) * size; k = (n / 1024) * (1024 - 2 * margin) / 896; at = lambda v: (v - 512) * k + n / 2
    m = margin * n / 1024
    tile = Image.new('L', (n, n)); ImageDraw.Draw(tile).rounded_rectangle((m, m, n - m - 1, n - m - 1), 200 * k, fill=255)
    rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    fill = Image.new('RGB', (1, n)); fill.putdata([tuple(round(a + (b - a) * y / n) for a, b in zip(rgb(BLUE), rgb(DEEP))) for y in range(n)])
    im = Image.new('RGBA', (n, n)); im.paste(fill.resize((n, n)), (0, 0), tile); d = ImageDraw.Draw(im)
    dot = lambda x, y, w, f: d.ellipse((at(x) - w * k / 2, at(y) - w * k / 2, at(x) + w * k / 2, at(y) + w * k / 2), fill=f)
    o = R + c / 2; d.arc((at(CX - o), at(CY - o), at(CX + o), at(CY + o)), OPEN, 360 - OPEN, fill=WHITE, width=round(c * k))
    for s in (1, -1): dot(CX + R * math.cos(math.radians(OPEN)), CY + s * R * math.sin(math.radians(OPEN)), c, WHITE)
    for q in PLUS:
        for a, b in ((0, ARM), (ARM, 0)):
            d.line((at(q - a), at(CY - b), at(q + a), at(CY + b)), fill=GOLD, width=round(p * k))
            for s in (1, -1): dot(q + s * a, CY + s * b, p, GOLD)
    return im.resize((size, size), Image.LANCZOS)

out = lambda *p: (os.makedirs(os.path.dirname(os.path.join(ROOT, *p)), exist_ok=True), os.path.join(ROOT, *p))[1]
big, plus = layers()
open(out('build/icon.icon/Assets/c.svg'), 'w').write(svg(big)); open(out('build/icon.icon/Assets/plus.svg'), 'w').write(svg(plus))
p3 = lambda h: 'srgb:' + ','.join(f'{int(h[i:i + 2], 16) / 255:.5f}' for i in (1, 3, 5)) + ',1.00000'
fill = lambda a, b: {'linear-gradient': [p3(a), p3(b)]}
group = lambda n, f: {'layers': [{'image-name': f, 'name': n}], 'shadow': {'kind': 'neutral', 'opacity': .5}, 'specular': True, 'translucency': {'enabled': False, 'value': .5}}
json.dump({'fill-specializations': [{'value': fill(BLUE, DEEP)}, {'appearance': 'dark', 'value': fill('#1c3558', '#0c1626')}], 'groups': [group('plus', 'plus.svg'), group('c', 'c.svg')], 'supported-platforms': {'squares': 'shared'}}, open(out('build/icon.icon/icon.json'), 'w'), indent=2)
draw(1024, 88).save(out('build/icon.png')); draw(256, 16).save(out('resources/icon.png'))
sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]; pics = [draw(s, 16) for s in sizes]
pics[-1].save(out('build/icon.ico'), sizes=[(s, s) for s in sizes], append_images=pics[:-1])
for s in (16, 24, 32, 48, 64, 128, 256, 512): draw(s, 16).save(out(f'build/icons/{s}x{s}.png'))
tile = f'<linearGradient id="t" x2="0" y2="1"><stop stop-color="{BLUE}"/><stop offset="1" stop-color="{DEEP}"/></linearGradient><rect width="1024" height="1024" rx="228" fill="url(#t)"/>'
open(out('docs/img/icon.svg'), 'w').write(svg(tile + big + plus))
