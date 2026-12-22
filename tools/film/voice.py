"""Speaks the sentences of scenes.json. Usage: python voice.py <voices folder> <work folder>   (needs piper-tts)"""
import json, os, sys, wave
import piper_tts as piper
HERE = os.path.dirname(os.path.abspath(__file__))
voices, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
for lang, model in (('pl', 'pl_PL-gosia-medium'), ('en', 'en_US-ljspeech-high')):
    voice, lengths = piper.PiperVoice.load(f'{voices}/{model}.onnx'), {}
    for s in json.load(open(HERE + '/scenes.json')):
        f = f'{out}/{lang}-{s["id"]}.wav'
        with wave.open(f, 'wb') as w: voice.synthesize_wav(s[lang][1], w)
        with wave.open(f) as w: lengths[s['id']] = w.getnframes() / w.getframerate()
    json.dump(lengths, open(f'{out}/{lang}.json', 'w'))
    print(lang, round(sum(lengths.values()), 1), 's')
