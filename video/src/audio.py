import json, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 48000
cues = json.load(open("sfx_cues.json"))
TOT = cues["duration"]
N = int(TOT * SR)
rng = np.random.default_rng(42)
BPM = 120; BEAT = 60 / BPM; BAR = 4 * BEAT

def tt(d): return np.arange(int(d * SR)) / SR
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x, axis=0)
def place(buf, sig, t, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    if sig.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        sig = np.stack([sig * l * 1.414, sig * r * 1.414], 1)
    if i < 0: sig, i = sig[-i:], 0
    n = min(len(sig), len(buf) - i)
    if n > 0: buf[i:i + n] += sig[:n] * gain
def adsr(n, a=.01, r=.1):
    e = np.ones(n); na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return e
def saw(f, d, k_max=None):
    t = tt(d); K = int(min(k_max or 60, 9000 / f)); out = np.zeros_like(t)
    ph = rng.random() * 6.283
    for k in range(1, K + 1): out += np.sin(2 * np.pi * k * f * t + ph * k) / k
    return out * 0.55
def nf(n): return 440 * 2 ** ((n - 69) / 12)
def reverb_ir(d=1.8, decay=.5, seed=1):
    r = np.random.default_rng(seed); t = tt(d)
    ir = r.standard_normal((len(t), 2)) * np.exp(-t / decay)[:, None]
    ir = lp(ir, 6000); ir[:int(.012 * SR)] *= np.linspace(0, 1, int(.012 * SR))[:, None]
    return ir / np.sqrt((ir ** 2).sum(0))
IR = reverb_ir()
def reverb(x, wet=.3):
    y = np.stack([fftconvolve(x[:, c], IR[:, c])[:len(x)] for c in range(2)], 1)
    return y * wet

# ---------------- arrangement ----------------
S = {s: None for s in []}
# chord roots / voicings (MIDI) : Am F C G
CH = [[57, 60, 64, 69], [53, 57, 60, 65], [55, 60, 64, 67], [55, 59, 62, 67]]
ROOT = [45, 41, 36, 43]
NB = int(np.ceil(TOT / BAR))
def section(t):
    if t < 12.5: return 'intro'
    if t < 18.0: return 'build'
    if t < 40.0: return 'groove'
    if t < 46.0: return 'break'
    if t < 58.0: return 'drop'
    return 'end'

music = np.zeros((N + SR * 3, 2)); send = np.zeros_like(music)

# pad
for b in range(NB):
    t0 = b * BAR; sec = section(t0 + .01)
    if t0 >= 58.0: break
    cut = {'intro': 700 + 150 * b, 'build': 1500 + 500 * (b - 6), 'groove': 3200, 'break': 2200, 'drop': 5200}[sec]
    lvl = {'intro': .55, 'build': .6, 'groove': .5, 'break': .7, 'drop': .55}[sec]
    d = BAR + .45; chord = np.zeros((int(d * SR), 2))
    for n in CH[b % 4]:
        for det, pan in ((-9, -.7), (0, 0), (9, .7)):
            v = saw(nf(n) * 2 ** (det / 1200), d, 30)
            place(chord, v * adsr(len(v), .08, .45), 0, .09, pan)
    chord = lp(chord, cut)
    place(music, chord, t0, lvl); place(send, chord, t0, lvl * .5)

# final sustained chord (Am add9 -> resolves on A)
d = TOT - 58.0 + 2.0
fin = np.zeros((int(d * SR), 2))
for n in [45, 57, 60, 64, 69, 71, 76]:
    for det, pan in ((-7, -.6), (7, .6)):
        v = saw(nf(n) * 2 ** (det / 1200), d, 25)
        e = np.exp(-tt(d) / 1.6); e[:200] *= np.linspace(0, 1, 200)
        place(fin, v * e, 0, .08, pan)
fin = lp(fin, 4200)
place(music, fin, 58.0, .9); place(send, fin, 58.0, .6)

# drums
def kick():
    t = tt(.45); f = 46 + 115 * np.exp(-t / .028); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / .26); x[:150] += rng.standard_normal(150) * .4 * np.linspace(1, 0, 150)
    return np.tanh(x * 1.6) * .9
def clap():
    t = tt(.35); x = np.zeros_like(t); nse = rng.standard_normal(len(t))
    for k, o in enumerate((0, .011, .022)):
        i = int(o * SR); x[i:] += nse[i:] * np.exp(-(t[i:] - o) / (.012 if k < 2 else .11))
    return bp(x, 900, 3200) * .55
def hat(open_=False):
    t = tt(.3 if open_ else .06); x = hp(rng.standard_normal(len(t)), 7500, 4)
    return x * np.exp(-t / (.11 if open_ else .022)) * .35
def crash():
    t = tt(2.2); return hp(rng.standard_normal(len(t)), 4500, 3) * np.exp(-t / .7) * .32
K_, C_ = kick(), clap()
kick_times = []
for b in range(NB):
    t0 = b * BAR; sec = section(t0 + .01)
    for beat in range(4):
        tb = t0 + beat * BEAT
        if tb >= 58.0: break
        s = section(tb + .01)
        if s in ('groove', 'drop') or (s == 'build' and tb >= 14.5):
            place(music, K_, tb, .95); kick_times.append(tb)
        elif s == 'intro' and beat == 0:
            place(music, K_, tb, .55); kick_times.append(tb)
        if s in ('groove', 'drop') and beat in (1, 3):
            place(music, C_, tb, .7, .05); place(send, C_, tb, .6)
        # hats
        if s in ('groove', 'drop'):
            place(music, hat(True), tb + BEAT / 2, .55, .25)
            for q in (0, 2): place(music, hat(), tb + q * BEAT / 4, .45 if q else .3, -.2)
        elif s in ('intro', 'build'):
            place(music, hat(), tb + BEAT / 2, .35 if s == 'intro' else .5, .2)
# build-up snare roll into 18.0
for i in range(16):
    tb = 16.0 + i * BEAT / 4 if i < 8 else 17.0 + (i - 8) * BEAT / 4
    tb = 16.0 + i * (2.0 / 16)
    place(music, C_, tb, .15 + .5 * i / 15, 0); place(send, C_, tb, .3)
for tc in (18.0, 46.0):
    place(music, crash(), tc, 1.0, .1); place(send, crash(), tc, .4)

# bass
bass = np.zeros_like(music)
for b in range(NB):
    t0 = b * BAR
    if t0 >= 58.0: break
    root = ROOT[b % 4]
    for e8 in range(8):
        tb = t0 + e8 * BEAT / 2; s = section(tb + .01)
        if s in ('groove', 'drop', 'build') and (s != 'build' or tb >= 14.5):
            if e8 % 2 == 0 and s != 'build': continue  # offbeat house bass
            d = BEAT / 2 * .9; t = tt(d); f = nf(root + 12)
            x = np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t)
            x = np.tanh(x * 1.4) * adsr(len(t), .005, .05)
            place(bass, lp(x, 900), tb, .55)
        elif s in ('intro', 'break') and e8 == 0:
            d = BAR; t = tt(d); f = nf(root + 12)
            x = np.sin(2 * np.pi * f * t) * adsr(len(t), .2, .5)
            place(bass, x, tb, .35)
music += bass

# pluck arpeggio (groove, break, drop)
plk = np.zeros_like(music)
PAT = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 3, 1, 2]
for b in range(NB):
    t0 = b * BAR
    for i16 in range(16):
        tb = t0 + i16 * BEAT / 4; s = section(tb + .01)
        if s not in ('groove', 'break', 'drop') or tb >= 58.0: continue
        n = CH[b % 4][PAT[i16]] + 12 + (12 if s == 'drop' and i16 % 4 == 3 else 0)
        d = .32; t = tt(d); f = nf(n)
        x = (np.sin(2 * np.pi * f * t) + .5 * np.sin(4 * np.pi * f * t) * np.exp(-t / .03) + .25 * np.sin(6 * np.pi * f * t) * np.exp(-t / .02))
        x *= np.exp(-t / .09); x[:60] *= np.linspace(0, 1, 60)
        acc = 1.0 if i16 % 4 == 0 else .7
        place(plk, x, tb, .16 * acc, -.35 if i16 % 2 else .35)
# dotted-8th delay
dl = int(.75 * BEAT * SR); plk_d = plk.copy()
for k in range(1, 4):
    sh = np.zeros_like(plk); sh[dl * k:] = plk[:-dl * k][:, ::-1] * (.38 ** k); plk_d += sh
music += lp(plk_d, 7000); send += plk_d * .4

# sidechain pump on everything except kick-hats (apply to pad/bass/pluck approximations: whole music minus drums is complex;
# apply gentle pump to music bus, drums barely affected as they are transient)
pump = np.ones(len(music))
for tk in kick_times:
    i = int(tk * SR); n = int(.3 * SR); n = min(n, len(pump) - i)
    pump[i:i + n] = np.minimum(pump[i:i + n], 1 - .45 * np.exp(-np.arange(n) / SR / .085))
music *= pump[:, None]
music += reverb(send, .35)
music = music[:N + SR]
music = hp(music, 30)

# ---------------- SFX ----------------
sfx = np.zeros((N + SR * 2, 2))
def svf_sweep(x, f0, f1, q=2.0, curve=None):
    n = len(x); fc = f0 * (f1 / f0) ** (np.linspace(0, 1, n) if curve is None else curve)
    y = np.zeros(n); low = band = 0.0
    F = 2 * np.sin(np.pi * np.minimum(fc, SR / 6) / SR); damp = 1 / q
    for i in range(n):
        low += F[i] * band; high = x[i] - low - damp * band; band += F[i] * high; y[i] = band
    return y
def whoosh(d=.6, up=True):
    t = tt(d); x = rng.standard_normal(len(t))
    u = np.linspace(0, 1, len(t)); curve = np.sin(u * np.pi) if up else 1 - u
    y = svf_sweep(x, 300 if up else 3500, 5000 if up else 180, 1.4, curve if up else u)
    env = np.sin(np.clip(u, 0, 1) * np.pi) ** 1.5
    y = y * env; y /= np.abs(y).max() + 1e-9
    pan = np.linspace(-.6, .6, len(t))
    return np.stack([y * np.cos((pan + 1) * np.pi / 4), y * np.sin((pan + 1) * np.pi / 4)], 1) * 1.2
def pop():
    t = tt(.12); f = 300 + 700 * np.exp(-t / .02); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .035)
    return x * .9
def tick():
    t = tt(.35); x = (np.sin(2 * np.pi * 1568 * t) + .4 * np.sin(2 * np.pi * 3136 * t)) * np.exp(-t / .07)
    x2 = np.zeros_like(t); i = int(.06 * SR); x2[i:] = np.sin(2 * np.pi * 2093 * t[:-i]) * np.exp(-t[:-i] / .09)
    return (x + .8 * x2) * .35
def notif():
    t = tt(.6); a = np.sin(2 * np.pi * 1046.5 * t) * np.exp(-t / .12)
    b = np.zeros_like(t); i = int(.09 * SR); b[i:] = np.sin(2 * np.pi * 1568 * t[:-i]) * np.exp(-t[:-i] / .2)
    return (a + b) * .4
def coin():
    t = tt(1.0); x = np.zeros_like(t)
    for o, f in ((0, 987.8), (.075, 1318.5)):
        i = int(o * SR); tt_ = t[:len(t) - i]
        sq = np.sign(np.sin(2 * np.pi * f * tt_)) * .3 + np.sin(2 * np.pi * f * tt_)
        x[i:] += lp(sq, 7000) * np.exp(-tt_ / (.08 if o == 0 else .35))
    nz = bp(rng.standard_normal(len(t)), 5000, 12000) * np.exp(-t / .12) * .4
    return (x * .5 + nz)
def impact():
    t = tt(1.6); f = 38 + 70 * np.exp(-t / .09); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .5)
    n = lp(rng.standard_normal(len(t)), 1800) * np.exp(-t / .12) * .6
    return np.tanh((x + n) * 1.5) * .8
def buzz():
    t = tt(.42); x = np.sign(np.sin(2 * np.pi * 98 * t)) + np.sign(np.sin(2 * np.pi * 103.5 * t))
    return lp(x, 1600) * adsr(len(t), .005, .08) * .22
def shine():
    t = tt(1.2); x = np.zeros_like(t); r = np.random.default_rng(5)
    for k in range(18):
        o = r.random() * .5; f = 2000 + r.random() * 5000; i = int(o * SR); tt_ = t[:len(t) - i]
        x[i:] += np.sin(2 * np.pi * f * tt_) * np.exp(-tt_ / .12) * (1 - o)
    return x * .12
def riser(d=2.1):
    t = tt(d); u = t / d
    n = svf_sweep(rng.standard_normal(len(t)), 300, 8000, 2.5, u ** 1.5) * .5
    s = np.sin(2 * np.pi * np.cumsum(180 + 900 * u ** 2) / SR) * .25
    return (n + s) * u ** 2.2
def final():
    return impact() * .7
GEN = {'whoosh': lambda: whoosh(.6, True), 'whooshDown': lambda: whoosh(.75, False), 'pop': pop, 'tick': tick,
       'notif': notif, 'coin': coin, 'impact': impact, 'buzz': buzz, 'shine': shine, 'riser': riser, 'final': final}
sfx_send = np.zeros_like(sfx)
for c in cues["sfx"]:
    s = GEN[c['type']]()
    if s.ndim == 1: s = np.stack([s, s], 1) * .707
    t0 = c['t'] - (0.3 if c['type'] == 'whoosh' else 0)
    place(sfx, s, c['t'], c['gain']); place(sfx_send, s, c['t'], c['gain'] * (.5 if c['type'] in ('impact', 'shine', 'coin', 'final', 'notif') else .15))
sfx += reverb(sfx_send, .4)
sfx = sfx[:N + SR]

def norm(x, peak=.89): return x / (np.abs(x).max() + 1e-9) * peak
wavfile.write('music.wav', SR, (norm(music) * 32767).astype(np.int16))
wavfile.write('sfx.wav', SR, (norm(sfx) * 32767).astype(np.int16))
print('ok', music.shape, sfx.shape)
