"""Cuts one long recording of the narrator into the sentences of scenes.json, at its longest pauses.
Usage: python voice.py <work folder>   (needs numpy; expects pl-all.wav and en-all.wav, 16 bit mono, in that folder)
The narrator was made with Gemini text to speech, voice Achird, in one piece for each language, so the tone stays the same."""
import json, os, sys, wave
import numpy as np
S = sys.argv[1]; scenes = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/scenes.json'))
for lang in ('pl', 'en'):
    with wave.open(f'{S}/{lang}-all.wav') as w: rate, x = w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), np.int16)
    step = rate // 100; loud = np.abs(x[:len(x) // step * step].reshape(-1, step).astype(float)).max(1) > 500
    at = np.flatnonzero(loud); gaps = np.diff(at); cuts = np.sort(np.argsort(gaps)[-(len(scenes) - 1):])
    starts, ends = [at[0], *at[cuts + 1]], [*at[cuts], at[-1]]
    lengths = {}
    for s, a, b in zip(scenes, starts, ends):
        part = x[max(0, a - 6) * step:(b + 14) * step]; lengths[s['id']] = len(part) / rate
        with wave.open(f'{S}/{lang}-{s["id"]}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(part.tobytes())
        print(lang, s['id'], round(lengths[s['id']], 1), 's,', round(len(s[lang][1]) / lengths[s['id']], 1), 'letters/s')
    print(lang, 'shortest cut', gaps[cuts].min() / 100, 's; longest pause left inside', np.sort(gaps)[-len(scenes)] / 100, 's')
    json.dump(lengths, open(f'{S}/{lang}.json', 'w'))
