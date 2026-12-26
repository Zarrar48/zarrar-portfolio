"""Records every line of the king and the raven into public/voice, and their times into src/data/spoken.json.

Needed once: Python with numpy, onnxruntime, espeakng-loader and lameenc, and from huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
(Apache 2.0) the files model_fp16.onnx, am_onyx.bin, bm_lewis.bin and am_fenrir.bin in one folder.
  node tools/voice/answers.mjs            collects the lines
  KOKORO=<that folder> python tools/voice/make.py
A line that was changed is recorded again, and a recording nobody uses any more is removed.
The calls of the raven and the wolf in public/voice/calls were recorded by the U.S. National Park Service (public domain).
"""
import json, os, re, sys
import lameenc, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from talk import speak, RATE
from shape import king, raven

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); OUT = os.path.join(ROOT, 'public', 'voice')
def name(who, text):  # the same short name is worked out in src/voice.js
    h = 2166136261
    for c in who + text: h = ((h ^ ord(c)) * 16777619) & 0xffffffff
    s = ''
    while h: s = '0123456789abcdefghijklmnopqrstuvwxyz'[h % 36] + s; h //= 36
    return s
def mp3(path, x, rate):
    e = lameenc.Encoder(); e.set_bit_rate(rate); e.set_in_sample_rate(RATE); e.set_channels(1); e.set_quality(2)
    open(path, 'wb').write(e.encode((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()) + e.flush())
def slowly(text, gap=0.55):  # over a film: sentence by sentence, with time to look
    sound, starts, at = [], [], 0.0
    for part in re.split(r'(?<=[.!?]) ', text):
        x, s, _ = speak(part, {'am_onyx': 0.5, 'bm_lewis': 0.5}, 0.80, True); x, s = king(x, s)
        starts += [at + k for k in s]; x = np.concatenate([x, np.zeros(int(gap * RATE), np.float32)]); sound.append(x); at += len(x) / RATE
    return np.concatenate(sound), starts
if __name__ == '__main__':
    lines = json.load(open(os.path.join(HERE, 'lines.json'), encoding='utf8')); os.makedirs(OUT, exist_ok=True)
    book = os.path.join(ROOT, 'src', 'data', 'spoken.json')
    old = json.load(open(book, encoding='utf8')) if os.path.exists(book) else {}
    spoken, size = {}, 0
    for who, list_ in lines.items():
        for text in list_:
            n = name('king' if who == 'tale' else who, text); path = os.path.join(OUT, n + '.mp3')
            if n in old and os.path.exists(path): spoken[n] = old[n]
            elif who == 'tale':
                x, starts = slowly(text); mp3(path, x, 64); spoken[n] = [round(s, 2) for s in starts]
            elif who == 'king':
                x, starts, _ = speak(text, {'am_onyx': 0.5, 'bm_lewis': 0.5}, 0.92, True); x, starts = king(x, starts)
                mp3(path, x, 64); spoken[n] = [round(s, 2) for s in starts]
            else:
                x, _, _ = speak(text, {'bm_lewis': 0.6, 'am_fenrir': 0.4}, 0.98, True); x = raven(x)
                mp3(path, x, 32); spoken[n] = round(len(x) / RATE, 1)
            size += os.path.getsize(path)
    for f in os.listdir(OUT):
        if f.endswith('.mp3') and f[:-4] not in spoken: os.remove(os.path.join(OUT, f))
    json.dump(spoken, open(book, 'w', encoding='utf8', newline='\n'), separators=(',', ':'))
    print(len(spoken), 'lines', round(size / 1e6, 2), 'MB')
