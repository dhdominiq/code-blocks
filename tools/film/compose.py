"""Puts the recording into a frame, moves the camera, adds captions, keys and the voice.
Usage: python compose.py <pl|en> <work folder> <output.mp4>   (needs opencv-python-headless, pillow, numpy, ffmpeg)"""
import bisect, json, os, subprocess, sys
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
lang, S, target = sys.argv[1:4]
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../..'
cv2.setNumThreads(3)
scenes = {s['id']: s[lang] for s in json.load(open(HERE + '/scenes.json'))}
rec = f'{S}/rec-{lang}'; f = json.load(open(rec + '/film.json'))
W, H = f['size']; FPS = 30; OW, OH = 1920, 1080
PW, PH = 1584, 891; PX, PY = (OW - PW) // 2, 137
BG = (74, 40, 18)  # BGR, the deep blue of the logo
FONT = os.environ.get('FILM_FONT', '/System/Library/Fonts/SFNS.ttf')
def font(size, weight=600):
    x = ImageFont.truetype(FONT, size)
    try: x.set_variation_by_axes([{b'Weight': weight, b'Width': 100, b'Optical Size': 28}.get(a['name'], a['default']) for a in x.get_variation_axes()])
    except Exception: pass
    return x
def bgr(im): return np.asarray(im)[:, :, 2::-1].astype(np.float32)
ease = lambda k: (lambda k: k * k * k * (k * (6 * k - 15) + 10))(min(1, max(0, k)))

# the still parts: background, shadow, rounded window
yy = np.linspace(0, 1, OH, dtype=np.float32)[:, None, None]
back = np.array(BG, np.float32) * (1.15 - .35 * yy) * np.ones((OH, OW, 1), np.float32)
big = Image.new('L', (PW * 4, PH * 4)); ImageDraw.Draw(big).rounded_rectangle((0, 0, PW * 4 - 1, PH * 4 - 1), 56, fill=255)
mask = np.asarray(big.resize((PW, PH), Image.LANCZOS), np.float32)[:, :, None] / 255
shade = np.zeros((OH, OW), np.float32); shade[PY + 14:PY + 14 + PH, PX:PX + PW] = .55; shade = cv2.GaussianBlur(shade, (0, 0), 22)[:, :, None]
back = back * (1 - shade)

def text_strip(s):
    im = Image.new('RGBA', (OW, 110)); d = ImageDraw.Draw(im); d.text((OW / 2, 55), s, font=font(54, 650), fill=(244, 246, 250, 255), anchor='mm'); a = np.asarray(im, np.float32); return a[:, :, 2::-1], a[:, :, 3:] / 255
def key_badge(s):
    fo = font(34); w = int(fo.getlength(s)) + 56; im = Image.new('RGBA', (w * 3, 72 * 3)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w * 3 - 1, 72 * 3 - 1), 42, fill=(250, 250, 252, 255)); im = im.resize((w, 72), Image.LANCZOS)
    ImageDraw.Draw(im).text((w / 2, 35), s, font=fo, fill=(28, 32, 40, 255), anchor='mm'); a = np.asarray(im, np.float32); return a[:, :, 2::-1], a[:, :, 3:] / 255
def card(title, a, b):
    im = Image.fromarray(np.clip(back0[:, :, ::-1], 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    logo = Image.open(ROOT + '/resources/icon.png').convert('RGBA').resize((230, 230), Image.LANCZOS); im.paste(logo, ((OW - 230) // 2, 250), logo)
    d.text((OW / 2, 570), title, font=font(104, 700), fill=(255, 255, 255), anchor='mm'); d.text((OW / 2, 680), a, font=font(42, 500), fill=(214, 219, 230), anchor='mm'); d.text((OW / 2, 750), b, font=font(30, 500), fill=(150, 158, 175), anchor='mm')
    return np.asarray(im, np.float32)[:, :, ::-1]
back0 = np.array(BG, np.float32) * (1.15 - .35 * yy) * np.ones((OH, OW, 1), np.float32)
PL = lang == 'pl'
cards = {'intro': card('CePlus', 'Pisz i ucz się C++' if PL else 'Write and learn C++', ''),
         'outro': card('CePlus', 'Za darmo na Maca, Windowsa i Linuksa' if PL else 'Free for Mac, Windows and Linux', 'Po polsku i po angielsku' if PL else 'In English and Polish')}
marks = f['marks']; start = {m[1]: m[0] for m in marks}; end = marks[-1][0]
strips = {k: text_strip(v[0]) for k, v in scenes.items() if v[0]}
badges = [(t, key_badge(s)) for t, s in f['keys']]
times = [x[0] for x in f['frames']]
MOVE = .85
def camera(t):
    # Moves are smooth even when one starts before the other has ended.
    x = np.array([W / 2, H / 2, 0.0])
    for c in f['cams']:
        if c[0] > t: break
        k = ease((t - c[0]) / MOVE); x = x * (1 - k) + np.array([c[1], c[2], np.log(c[3])]) * k
    z = float(np.exp(x[2])); hw, hh = W / z / 2, H / z / 2
    return min(max(x[0], hw), W - hw), min(max(x[1], hh), H - hh), z
def over(img, a, x, y, k):
    rgb, al = a; h, w = rgb.shape[:2]; p = img[y:y + h, x:x + w]; p += (rgb - p) * al * k

# A quiet chord under the voice, made here, so there is no music licence to look after.
import wave
def music(path, length, rate=48000):
    chords = [(130.8, 196.0, 261.6, 329.6, 493.9), (110.0, 164.8, 261.6, 329.6, 392.0), (87.3, 174.6, 261.6, 349.2, 440.0), (98.0, 196.0, 246.9, 293.7, 440.0)]
    n = int(length * rate); x = np.zeros((n, 2)); bar = 6.0
    for k in range(int(length / bar) + 1):
        a = int(k * bar * rate); m = min(int((bar + 3) * rate), n - a)
        if m <= 0: break
        t = np.arange(m) / rate; env = np.minimum(1, t / 2.5) * np.clip((bar + 3 - t) / 3, 0, 1)
        for i, h in enumerate(chords[k % 4]):
            for side in (0, 1): x[a:a + m, side] += np.sin(2 * np.pi * h * (1 + (side * 2 - 1) * .0008) * t + i) * env / (1 + i * .5)
    t = np.arange(n) / rate; x *= (np.minimum(1, t / 2) * np.clip((length - t) / 3, 0, 1))[:, None] / np.abs(x).max() * .05
    with wave.open(path, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(rate); w.writeframes((x * 32767).astype(np.int16).tobytes())
music(f'{S}/{lang}-music.wav', end)
wavs = [s for s in scenes]; args = []; mix = ''
for i, s in enumerate(wavs): args += ['-i', f'{S}/{lang}-{s}.wav']; mix += f'[{i + 1}:a]adelay={int(start[s] * 1000) + 150}[a{i}];'
mix += ''.join(f'[a{i}]' for i in range(len(wavs))) + f'amix=inputs={len(wavs)}:normalize=0,loudnorm=I=-16:TP=-1.5,aresample=48000[v];[v][{len(wavs) + 1}:a]amix=inputs=2:normalize=0:duration=longest,atrim=0:{end:.3f}[a]'
args += ['-i', f'{S}/{lang}-music.wav']
out = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{OW}x{OH}', '-r', str(FPS), '-i', '-', *args, '-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-t', f'{end:.2f}',
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-crf', '21', '-preset', 'medium', '-threads', '4', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', target], stdin=subprocess.PIPE)
order = [m for m in marks if m[1] in strips]; at = [m[0] for m in order]
have, src, prev, img = -1, None, None, None
for n in range(int(end * FPS)):
    t = n / FPS
    i = max(0, bisect.bisect_right(times, t) - 1); cam = camera(t)
    if i != have: src = cv2.imread(f'{rec}/frames/{f["frames"][i][1]}'); have = i
    j = bisect.bisect_right(at, t) - 1
    keys = [(min(1, (t - a) / .12, (1.35 - (t - a)) / .25), b) for a, b in badges if 0 <= t - a < 1.35]
    fade = [(k, v) for k, v in ((1 - ease((t - start['start'] + .5) / .6), cards['intro']), (ease((t - start['outro'] + .35) / .6), cards['outro'])) if v is not None and k > 0]
    capt = None if j < 0 else (j, min(1, (t - at[j]) / .3))
    same = (i, cam, capt, bool(keys), [round(k, 3) for k, _ in fade])
    if same != prev or keys:
        if fade and fade[0][0] >= 1: img = fade[0][1].copy()
        else:
            s = src.shape[1] / W; z = cam[2]; q = PW / W * z
            m = np.float32([[q / s, 0, PW / 2 - cam[0] * q], [0, q / s, PH / 2 - cam[1] * q]])
            small = src if q >= s else cv2.GaussianBlur(src, (0, 0), max(.01, .32 * (s / q - .6)))
            win = cv2.warpAffine(small, m, (PW, PH), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
            img = back.copy(); p = img[PY:PY + PH, PX:PX + PW]; p += (win - p) * mask
            if capt:
                over(img, strips[order[j][1]], 0, 14, capt[1])
            for k, b in keys: over(img, b, (OW - b[0].shape[1]) // 2, PY + PH - 110, max(0, k))
            for k, c in fade: img += (c - img) * k
        prev = same; raw = np.clip(img, 0, 255).astype(np.uint8).tobytes()
    out.stdin.write(raw)
out.stdin.close(); sys.exit(out.wait())
