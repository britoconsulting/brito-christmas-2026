"""Renders public/score.wav: an original arrangement of the traditional (public domain)
"We Wish You a Merry Christmas", plus sound effects locked to the picture."""
import json, os, wave
import numpy as np

SR = 48000
END = 44.0
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)
n_total = int(SR * END)
dry = np.zeros((n_total, 2))
wet = np.zeros((n_total, 2))
BAR = 180 / 117
BEAT = BAR / 3
V1, V2, V3 = 5.2, 5.2 + 8 * BAR, 5.2 + 16 * BAR
FIN = 29.8

hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(sig, t, pan=0.0, vol=1.0, send=0.3):
    i = int(t * SR)
    if i >= n_total: return
    if i < 0: sig = sig[-i:]; i = 0
    sig = sig[: n_total - i] * vol
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    st = np.stack([sig * l, sig * r], 1)
    dry[i : i + len(sig)] += st
    wet[i : i + len(sig)] += st * send

def lowpass(x, fc):
    X = np.fft.rfft(x, len(x) + 4096); f = np.fft.rfftfreq(len(x) + 4096, 1 / SR)
    return np.fft.irfft(X / np.sqrt(1 + (f / fc) ** 6))[: len(x)]

def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * np.exp(-((np.maximum(f, 1) < lo) * ((lo - f) / lo * 3) ** 2)) / np.sqrt(1 + (f / hi) ** 8), len(x))

def celesta(m, d=2.2):
    t = np.arange(int(SR * d)) / SR; f = hz(m); o = np.zeros_like(t)
    for k, a, dec in [(1, 1, 2.2), (2.0, .28, 3.4), (3.01, .16, 6), (4.02, .22, 7), (6.8, .07, 14)]: o += a * np.sin(2 * np.pi * f * k * t) * np.exp(-dec * t * (1 + (m - 72) * .012))
    return o * np.minimum(1, t / .003) * np.minimum(1, (d - t) / .1)

def tubular(m, d=4.5):
    t = np.arange(int(SR * d)) / SR; f = hz(m); o = np.zeros_like(t)
    for k, a, dec in [(.5, .35, .7), (1, .8, .9), (1.19, .22, 1.6), (1.5, .3, 1.7), (2, .6, 1.5), (2.52, .3, 2.6), (3.01, .25, 3), (4.16, .18, 4), (5.43, .1, 6)]: o += a * np.sin(2 * np.pi * f * k * t + k) * np.exp(-dec * t)
    return o * np.minimum(1, t / .002) * np.minimum(1, (d - t) / .3)

def strings(m, d, att=.18, rel=.45, bright=2600):
    n = int(SR * (d + rel)); t = np.arange(n) / SR; o = np.zeros(n)
    for _ in range(7):
        det = 2 ** (rng.normal(0, 6.5) / 1200); vib = .0028 * np.sin(2 * np.pi * rng.uniform(4.8, 5.8) * t + rng.uniform(0, 6)) * np.minimum(1, t / .5)
        ph = np.cumsum(hz(m) * det * (1 + vib)) / SR + rng.uniform()
        f = hz(m) / SR; p = ph % 1; saw = 2 * p - 1
        a = p < f; saw[a] -= (2 * p[a] / f - (p[a] / f) ** 2 - 1); b = p > 1 - f; q = (p[b] - 1) / f; saw[b] -= q * q + 2 * q + 1
        o += saw
    env = np.minimum(1, t / att) ** 1.4 * np.minimum(1, np.maximum(0, (d + rel - t) / rel)) ** 1.3
    return lowpass(o / 7, bright) * env

def horn(m, d):
    n = int(SR * (d + .25)); t = np.arange(n) / SR; o = np.zeros(n)
    for c in (-4, 4):
        f = hz(m) * 2 ** (c / 1200); vib = .0022 * np.sin(2 * np.pi * 5.1 * t) * np.minimum(1, t / .4)
        ph = 2 * np.pi * np.cumsum(f * (1 + vib)) / SR
        for k in range(1, 9): o += np.sin(k * ph) * np.exp(-(k - 1) * .52) * (1 - np.exp(-t * 30 / k))
    env = np.minimum(1, t / .05) * np.minimum(1, np.maximum(0, (d + .25 - t) / .25)) * (.82 + .18 * np.exp(-t * 4))
    return o * env * .4

def choir(m, d):
    n = int(SR * (d + .7)); t = np.arange(n) / SR; o = np.zeros(n); f0 = hz(m)
    for _ in range(5):
        ph = 2 * np.pi * np.cumsum(f0 * 2 ** (rng.normal(0, 9) / 1200) * (1 + .004 * np.sin(2 * np.pi * rng.uniform(4.5, 6) * t + rng.uniform(0, 6)))) / SR + rng.uniform(0, 6)
        for k in range(1, 15):
            f = f0 * k; a = sum(g * np.exp(-((f - c) / w) ** 2) for c, w, g in [(720, 130, 1), (1150, 160, .6), (2800, 320, .18)]) + .10 / k
            o += a * np.sin(k * ph)
    env = np.minimum(1, t / .28) ** 1.3 * np.minimum(1, np.maximum(0, (d + .7 - t) / .7)) ** 1.4
    return o * env / 5

def bass(m, d=.75):
    t = np.arange(int(SR * d)) / SR; f = hz(m)
    return (np.sin(2 * np.pi * f * t) + .5 * np.sin(4 * np.pi * f * t) * np.exp(-5 * t) + .22 * np.sin(6 * np.pi * f * t) * np.exp(-9 * t)) * np.exp(-3.6 * t) * np.minimum(1, t / .006) * np.minimum(1, (d - t) / .05)

def sleigh(v=1):
    n = int(SR * .16); t = np.arange(n) / SR; o = np.zeros(n)
    for f in (4300, 5170, 6240, 7420, 8810, 10150): o += np.sin(2 * np.pi * f * rng.uniform(.99, 1.01) * t + rng.uniform(0, 6))
    return (o / 6 * .6 + rng.normal(0, .22, n)) * np.exp(-t * 32) * np.minimum(1, t / .003) * v

def timpani(m, d=1.5):
    t = np.arange(int(SR * d)) / SR; f = hz(m) * (1 + .05 * np.exp(-t * 26))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + .5 * np.sin(1.504 * ph) * np.exp(-3 * t) + .3 * np.sin(1.99 * ph) * np.exp(-4 * t)) * np.exp(-3 * t) + lowpass(rng.normal(0, 1, len(t)), 700) * np.exp(-55 * t) * 1.2

def noise_env(d, env, lo, hi):
    n = int(SR * d); return band(rng.normal(0, 1, n), lo, hi) * env(np.arange(n) / SR)

def cymbal(d=3.2): return noise_env(d, lambda t: np.exp(-1.5 * t) * np.minimum(1, t / .002) * np.minimum(1, (d - t) / .2), 4200, 15000)
def swell(d): return noise_env(d, lambda t: (t / d) ** 2.6 * np.minimum(1, (d - t) / .03), 3000, 13000)
def whoosh(d, pk):
    return noise_env(d, lambda t: np.exp(-((t - pk) / (d * .19)) ** 2), 140, 1400)

# ---- tune ----------------------------------------------------------------
G, C, D, E_, F, A, B = 67, 72, 74, 76, 77, 69, 71
VERSE = [(-1, G, 1), (0, C, 1), (1, C, .5), (1.5, D, .5), (2, C, .5), (2.5, B, .5), (3, A, 1), (4, A, 1), (5, A, 1), (6, D, 1), (7, D, .5), (7.5, E_, .5), (8, D, .5), (8.5, C, .5), (9, B, 1), (10, G, 1), (11, G, 1),
         (12, E_, 1), (13, E_, .5), (13.5, F, .5), (14, E_, .5), (14.5, D, .5), (15, C, 1), (16, A, 1), (17, G, .5), (17.5, G, .5), (18, A, 1), (19, D, 1), (20, B, 1), (21, C, 2)]
CHOR = [(-1, G, 1), (0, C, 1), (1, C, 1), (2, C, 1), (3, B, 2), (5, B, 1), (6, C, 1), (7, B, 1), (8, A, 1), (9, G, 2), (11, D, 1), (12, E_, 1), (13, D, 1), (14, C, 1), (15, 79, 1), (16, G, 1), (17, G, .5), (17.5, G, .5), (18, A, 1), (19, D, 1), (20, B, 1), (21, C, 2)]
Cc, Fc, D7, Gc, E7, Am = (48, [60, 64, 67]), (41, [60, 65, 69]), (50, [60, 66, 69]), (43, [59, 62, 67]), (52, [59, 64, 68]), (45, [60, 64, 69])
FG = [(41, [60, 65, 69], 1), (43, [59, 62, 65], 2)]
VCH = [Cc, Fc, D7, Gc, E7, Am, FG, Cc]
CCH = [Cc, Gc, D7, Gc, Cc, Gc, FG, Cc]

def chords(start, prog, tr, vol, choir_v=0, bright=2200, pizz=True):
    for i, ch in enumerate(prog):
        t0 = start + i * BAR; parts = [(ch[0], ch[1], 3)] if isinstance(ch, tuple) else ch; off = 0
        for root, notes, beats in parts:
            t = t0 + off * BEAT; d = beats * BEAT * (1.7 if i == 7 else 1); off += beats
            for j, m in enumerate(notes):
                put(strings(m + tr, d, bright=bright), t - .04, [-.55, .1, .55][j], .085 * vol, .55)
                put(strings(m + tr + 12, d, bright=bright * 1.3), t - .04, [.5, -.2, -.5][j], .034 * vol, .6)
                if choir_v: put(choir(m + tr + (12 if m < 64 else 0), d), t - .05, [-.4, 0, .4][j], .085 * choir_v, .8)
            if pizz:
                put(bass(root + tr - (12 if root > 47 else 0), 1.1), t, 0, .30 * vol, .12)
                if beats == 3:
                    for b in (1, 2):
                        for m in notes: put(celesta(m + tr, .5), t + b * BEAT, .25, .028 * vol, .3)

def melody(start, tune, tr, fn, vol, pan=0, send=.35, leg=1.0):
    for b, m, d in tune: put(fn(m + tr, d * BEAT * leg), start + b * BEAT, pan, vol * (1.08 if b % 3 == 0 else .94), send)

bell = lambda m, d: celesta(m + 12, 2.0)
# Intro: hush, a music-box fragment, then the light builds
for t, m in [(.12, 67), (.5, 72), (1.9, 76), (2.35, 79), (2.8, 84), (3.2, 79), (3.6, 84), (4.0, 88), (4.4, 91)]: put(celesta(m + 5 - 5, 2.4), t, rng.uniform(-.5, .5), .11, .7)
for j, m in enumerate([48, 55, 60, 64, 67]): put(strings(m, 4.3, att=3.2, rel=.7, bright=1500), 1.0, [-.6, -.2, 0, .3, .6][j], .085, .8)
# Verse 1: music box over soft strings
melody(V1, VERSE[1:], 0, bell, .17, .1, .5)
melody(V1, VERSE[1:], 0, lambda m, d: strings(m, d, att=.07, rel=.2, bright=2400), .085, -.15, .5)
chords(V1, VCH, 0, .85)
# Chorus: horn takes the tune, tree lights sparkle above
melody(V2, CHOR, 0, horn, .15, -.12, .45, .96)
melody(V2, CHOR, 0, bell, .085, .3, .5)
chords(V2, CCH, 0, 1.0, choir_v=.55, bright=2700)
# Verse 3: everyone, up a tone
melody(V3, VERSE, 2, horn, .19, -.1, .45, .97)
melody(V3, VERSE, 2, lambda m, d: strings(m + 12, d, att=.05, rel=.2, bright=4200), .085, .15, .5)
melody(V3, VERSE, 2, bell, .11, .3, .5)
chords(V3, VCH, 2, 1.3, choir_v=1.0, bright=3400)
for i in (0, 2, 4, 6, 7): put(tubular([74, 0, 76, 0, 78, 0, 74, 74][i], 5), V3 + i * BAR, -.35, .10, .6)
for m, p in [(50, 0), (57, -.3), (62, .3), (66, -.5), (69, .5), (74, -.2), (78, .2)]: put(strings(m, 2.6, att=.3, rel=1.6, bright=3200), V3 + 8 * BAR - .1, p, .075, .8)
for k, m in enumerate([74, 78, 81, 86, 90, 93, 98]): put(celesta(m, 2.6), V3 + 7 * BAR + BEAT * (1.5 + k * .5), -.5 + k * .16, .085, .8)
# Sleigh bells and timpani
for s, bars, v in [(V1 + 2 * BAR, 6, .05), (V2, 8, .075), (V3, 8, .095)]:
    for i in range(bars * 6): put(sleigh(), s + i * BEAT / 2 + rng.normal(0, .004), .35, v * (1 if i % 2 == 0 else .55) * (1.25 if i % 6 == 0 else 1), .25)
for i, r in enumerate([38, 43, 40, 45, 42, 35, 43, 38]): put(timpani(r), V3 + i * BAR, 0, .34, .4)
for k in range(8): put(timpani(45), V3 - BAR + k * BAR / 8, 0, .06 + .03 * k, .4)
for t, d in [(V1, 1.6), (V2, 1.5), (V3, 2.4), (V3 + 7 * BAR, 1.5)]: put(swell(d), t - d, .1, .10, .4); put(cymbal(), t, -.15, .13 if t < V3 else .2, .5)

# ---- picture-locked effects ---------------------------------------------
crack = noise_env(.5, lambda t: np.exp(-60 * t) + .5 * np.exp(-((t - .05) * 120) ** 2) + .35 * np.exp(-((t - .11) * 90) ** 2), 900, 9000)
put(crack, .9, 0, .5, .3); put(timpani(36, 1.2), .9, 0, .3, .4)
for k in range(26): put(celesta(rng.choice([84, 88, 91, 96, 100, 103]), .9), .92 + rng.exponential(.45), rng.uniform(-.8, .8), .028, .7)
put(noise_env(.9, lambda t: np.exp(-((t - .45) / .2) ** 2) * (.7 + .3 * np.sin(t * 90)), 500, 5200), 1.75, 0, .055, .3)  # paper
put(whoosh(3.0, 2.2), 3.0, 0, .30, .4); put(whoosh(2.4, 1.0), 5.2, 0, .16, .4); put(whoosh(1.8, 1.0), 13.4, .2, .22, .4)
def whistle(d, v):
    n = int(SR * d); t = np.arange(n) / SR; o = np.zeros(n)
    for f in (523.3, 659.3, 784.0, 1046.5): o += np.sin(2 * np.pi * np.cumsum(f * (.94 + .06 * np.minimum(1, t / .09)) * (1 + .004 * np.sin(2 * np.pi * 6 * t))) / SR) * (1 if f < 1000 else .35)
    return (o / 3 + band(rng.normal(0, .5, n), 500, 3000)) * np.minimum(1, t / .05) * np.minimum(1, (d - t) / .16) * v
put(whistle(.32, 1), V1 + 2 * BAR, -.3, .075, .9); put(whistle(.95, 1), V1 + 2 * BAR + BEAT, -.3, .085, .9)
for k in range(34): put(noise_env(.09, lambda t: np.exp(-38 * t) * np.minimum(1, t / .006), 200, 1800), 6.9 + k * .152, -.6 + k * .034, .05 * np.exp(-((k - 17) / 10) ** 2) * (1.5 if k % 4 == 0 else 1), .3)  # chuffing
for k in range(22): put(sleigh(), 11.2 + k * .118, -.7 + k * .06, .06, .6)  # Santa
STAR = 14.4 + 4.65
for k in range(60):
    f = k / 60; put(celesta(int(72 + f * 26) // 1 + [0, 4, 7][k % 3] % 5, .8), 15.1 + f * 3.9, np.sin(f * 30) * .8, .013 + .015 * f, .7)
put(tubular(84, 4), STAR, .1, .07, .8); put(cymbal(), STAR, 0, .11, .6)
for k in range(5):  # the pen
    put(noise_env(1.1, lambda t: np.exp(-((t - .5) / .3) ** 2), 5000, 12000), 21.9 + .2 + k * 1.13, -.3, .010, .5)
for b in json.load(open(os.path.join(HERE, '../src/bursts.json'))):
    t = FIN + b['t'] + .06; pan = np.clip(b['x'] / 8, -.8, .8); v = b['r'] / 3
    put(noise_env(1.6, lambda t: np.exp(-5.5 * t) * np.minimum(1, t / .004), 25, 210), t, pan * .5, .62 * v, .5)
    put(noise_env(.12, lambda t: np.exp(-45 * t), 400, 4000), t, pan, .10 * v, .5)
    cr = np.zeros(int(SR * 1.6))
    for _ in range(70 if b['kind'] == 'willow' else 34):
        i = int(SR * (.35 + rng.beta(2, 3) * 1.1)); m = 260; cr[i : i + m] += rng.normal(0, 1, m) * np.exp(-np.arange(m) / 45) * rng.uniform(.3, 1)
    put(band(cr, 2500, 11000), t, pan, .075 * v, .4)

# ---- room and master -----------------------------------------------------
L = int(SR * 2.8); tt = np.arange(L) / SR
out = dry.copy()
for ch in range(2):
    ir = rng.normal(0, 1, L) * np.exp(-2.6 * tt) * np.minimum(1, tt / .012); ir = lowpass(ir, 5200); ir /= np.sqrt(np.sum(ir ** 2))
    N = n_total + L; out[:, ch] += np.fft.irfft(np.fft.rfft(wet[:, ch], N) * np.fft.rfft(ir, N), N)[:n_total] * .85
out -= out.mean(0)
t = np.arange(n_total) / SR
out *= (np.minimum(1, t / .02) * np.minimum(1, (END - t) / 1.6) ** 1.2)[:, None]
out /= np.percentile(np.abs(out), 99.7)
out = np.tanh(out * .82); out *= .89 / np.abs(out).max()
os.makedirs(os.path.join(HERE, '../public'), exist_ok=True)
with wave.open(os.path.join(HERE, '../public/score.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
for a in range(0, 44, 4): print(a, 'rms', round(20 * np.log10(np.sqrt(np.mean(out[a * SR : (a + 4) * SR] ** 2)) + 1e-9), 1), 'peak', round(np.abs(out[a * SR : (a + 4) * SR]).max(), 2))
