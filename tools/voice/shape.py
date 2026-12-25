"""Turns the plain voice into the king's and the raven's."""
import numpy as np
RATE = 24000
def size(x, k):  # a bigger body: k < 1 lowers the note and the throat together, and takes longer
    n = int(len(x) / k); at = np.arange(n) * k; i = np.floor(at).astype(int); f = at - i
    p = np.pad(x, (2, 4)); g = [p[i + j] for j in range(1, 5)]
    return (g[1] + 0.5 * f * (g[2] - g[0] + f * (2 * g[0] - 5 * g[1] + 4 * g[2] - g[3] + f * (3 * (g[1] - g[2]) + g[3] - g[0])))).astype(np.float32)
def shape(x, points):  # tone: [Hz, dB], joined smoothly
    f = np.fft.rfftfreq(len(x), 1 / RATE); hz, db = zip(*points)
    return np.fft.irfft(np.fft.rfft(x) * 10 ** (np.interp(np.log2(np.maximum(f, 10)), np.log2(hz), db) / 20), len(x)).astype(np.float32)
def level(x, frame=0.02):
    n = int(RATE * frame); e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same')); return e
def even(x, to=0.13, amount=0.5):  # quiet words come forward, loud ones step back
    e = np.maximum(level(x, 0.12), 0.02); return x * (to / e) ** amount
def loud(x, db):  # sets the loudness of what is spoken, never above the ceiling
    e = level(x); v = np.sqrt((x[e > e.max() * 0.1] ** 2).mean()); y = x * 10 ** (db / 20) / v
    return np.tanh(y / 0.9) * 0.9
def tidy(x, starts, head=0.06, tail=0.30):  # cuts the silence around the words
    e = level(x); on = np.flatnonzero(e > e.max() * 0.03); a = max(0, on[0] - int(head * RATE)); b = min(len(x), on[-1] + int(tail * RATE))
    y = x[a:b].copy(); n = int(0.02 * RATE); y[:n] *= np.linspace(0, 1, n); m = int(tail * 0.8 * RATE); y[-m:] *= np.linspace(1, 0, m) ** 1.5
    return y, [max(0.0, s - a / RATE) for s in starts]
def king(x, starts, k=0.97):
    y, starts = tidy(size(x, k), [s / k for s in starts])
    y = shape(even(y, amount=0.3), [(20, -30), (55, -4), (95, 3), (180, 2.5), (400, -1.5), (900, 0), (2600, 3), (5000, 3), (9000, 1), (12000, -3)])
    return np.tanh(loud(y, -19)), starts
def raven(x, k=1.12, seed=7):
    y, _ = tidy(size(x, k), [0]); y = even(y); r = np.random.default_rng(seed); n = len(y)
    drift = np.interp(np.arange(n), np.arange(0, n + 2400, 1200), r.uniform(-1, 1, n // 1200 + 3))
    beat = 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(52 + 9 * drift) / RATE)  # the rattle in a raven's throat
    y = y * (1 - 0.5 * beat ** 2); hard = np.tanh(y * 9) * 0.08
    y = shape(y + hard, [(20, -40), (180, -14), (420, 0), (900, 3), (1500, 5), (2300, 3), (3400, 2), (6000, -3), (11000, -14)])
    return loud(y, -21)
