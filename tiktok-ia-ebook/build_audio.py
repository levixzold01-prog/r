"""Linha do tempo + trilha sintetizada + efeitos + mixagem.
Saídas: build/timeline.json (lido pelo render) e build/mix.wav."""
import json, subprocess, wave
from itertools import accumulate
import numpy as np

SR, FPS = 44100, 30
# silêncio ANTES de cada fala: são os momentos em que o visual "respira" e surpreende
PRE = {"c1": 1.8, "c2": 2.1, "c3a": 3.4, "c3b": 2.0, "c3c": 2.8, "c4a": 2.7, "c4b": 0.7, "c5": 2.5, "end": 2.1}
TAIL = 4.2

tts = json.load(open("build/tts.json"))

def load(path):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    return np.frombuffer(raw, dtype=np.float32).copy()

# ---------- narração ----------
clips, t = [], 0.0
for seg in tts:
    a = load(f"audio/{seg['key']}.mp3")
    nz = np.nonzero(np.abs(a) > 0.01)[0]
    a = a[nz[0] - int(0.03 * SR) if nz[0] > int(0.03 * SR) else 0: nz[-1] + int(0.08 * SR)]
    t += PRE[seg["key"]]
    seg["start"], seg["end"] = t, t + len(a) / SR
    # reajusta tempos das palavras ao corte inicial
    shift = (nz[0] - int(0.03 * SR)) / SR if nz[0] > int(0.03 * SR) else 0
    for w in seg["words"]: w["s"] = max(0, w["s"] - shift); w["e"] = max(0, w["e"] - shift)
    clips.append((t, a)); t = seg["end"]
TOTAL = t + TAIL
N = int(TOTAL * SR)
voice = np.zeros(N, np.float32)
for st, a in clips:
    i = int(st * SR); voice[i:i + len(a)] += a
voice *= 0.95 / np.abs(voice).max()

nf = int(np.ceil(TOTAL * FPS)); hop = SR // FPS
mouth = np.array([float(np.sqrt(np.mean(voice[f * hop:(f + 1) * hop] ** 2))) for f in range(nf)])
mouth = np.convolve(np.clip(mouth / (np.percentile(mouth, 95) + 1e-6), 0, 1), [.25, .5, .25], mode="same")

S = {s["key"]: s for s in tts}
def wt(key, needle, nth=0):
    seg = S[key]; n = needle.lower()
    hits = [w for w in seg["words"] if w["w"].lower() == n] or [w for w in seg["words"] if n in w["w"].lower()]
    return seg["start"] + hits[min(nth, len(hits) - 1)]["s"]

E = {
    "idea": wt("c1", "ideia"),
    "boom": wt("c1", "transformar"),
    "ia": wt("c1", "inteligência"),
    "type0": S["c2"]["start"] + 0.2,
    "type1": wt("c2", "financeira") + 0.45,
    "send": S["c2"]["end"] + 0.15,
    "stream": S["c2"]["end"] + 0.75,
    "pick": S["c3a"]["start"] - 0.75,
    "organize": wt("c3a", "organizar"),
    "cover": wt("c3b", "capa"),
    "reveal": S["c3c"]["start"] - 0.9,
    "prep": wt("c3c", "preparar"),
    "share": wt("c3c", "compartilhar"),
    "sell": wt("c3c", "vender"),
    "tech": S["c4a"]["start"] - 0.5,
    "tools": wt("c4b", "ferramentas"),
    "secret": wt("c4b", "segredo"),
    "cta": S["c5"]["start"] - 0.6,
    "comments": wt("c5", "comentários"),
    "final": S["end"]["start"] - 0.9,
}

# ---------- música: 104 BPM, clima futurista (Fmaj7 - G - Em7 - Am) ----------
BPM = 104; beat = 60 / BPM; bar = 4 * beat
rng = np.random.default_rng(3)
music = np.zeros(N, np.float32)
def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    if i >= len(buf) or i + len(sig) <= 0: return
    if i < 0: sig = sig[-i:]; i = 0
    j = min(len(buf), i + len(sig)); buf[i:j] += gain * sig[:j - i]
def env(n, a=.005, d=.2):
    x = np.arange(n) / SR; return np.minimum(1, x / a) * np.exp(-x / d)
def lp(sig, a):
    b = 1 - a; return np.array(list(accumulate(sig, lambda y, x: a * y + b * x)), dtype=np.float32)
def nf_(m): return 440 * 2 ** ((m - 69) / 12)
def saw(f, n, det=(0, -.12, .1)):
    x = np.arange(n) / SR; return sum(2 * ((x * f * 2 ** (d / 12)) % 1) - 1 for d in det) / len(det)
def kick():
    n = int(.4 * SR); x = np.arange(n) / SR; f = 42 + 120 * np.exp(-x * 28)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 8)).astype(np.float32)
def hat(o=False):
    n = int((.2 if o else .05) * SR); s = np.diff(rng.standard_normal(n), prepend=0)
    return (s * env(n, .001, .06 if o else .014) * .5).astype(np.float32)
def snare():
    n = int(.3 * SR); s = rng.standard_normal(n); x = np.arange(n) / SR
    body = np.sin(2 * np.pi * 190 * x) * np.exp(-x * 25)
    return ((lp(s.astype(np.float32), .3) * env(n, .001, .1) + .6 * body) * .8).astype(np.float32)

chords = [[53, 57, 60, 64], [55, 59, 62, 67], [52, 55, 59, 62], [57, 60, 64, 67]]
roots = [41, 43, 40, 45]
K, SN = kick(), snare()
full_from = E["boom"]                     # a batida entra na explosão
breakdown = (E["tech"] - .2, S["c4b"]["end"] + .2)   # reflexão: só pad + arpejo
for b in range(int(TOTAL / bar) + 1):
    t0 = b * bar; ci = b % 4; n = int(bar * SR)
    pad = sum(saw(nf_(m), n) for m in chords[ci]) / 4
    pad *= np.minimum(1, np.arange(n) / (.25 * SR)) * np.minimum(1, (n - np.arange(n)) / (.1 * SR))
    add(music, t0, lp(pad.astype(np.float32), .95), .2)
    for s in range(16):
        ts = t0 + s * beat / 4
        if ts >= TOTAL - 1.8: break
        full = ts >= full_from and not (breakdown[0] <= ts < breakdown[1])
        m = chords[ci][[0, 2, 1, 3, 2, 1, 3, 2][s % 8]] + 12
        pn = int(.2 * SR); pl = np.sin(2 * np.pi * nf_(m) * np.arange(pn) / SR) * env(pn, .002, .09)
        pl += .3 * saw(nf_(m), pn, (0,)) * env(pn, .002, .04)
        if ts >= .6: add(music, ts, pl.astype(np.float32), .09 if full else .06)
        if not full: continue
        if s in (0, 6, 10): add(music, ts, K, .85)
        if s in (4, 12): add(music, ts, SN, .3)
        if s % 2 == 1: add(music, ts, hat(s % 4 == 3), .12)
        if s % 4 == 0:
            bn = int(beat * SR * .95); x = np.arange(bn) / SR
            bs = np.tanh(2 * np.sin(2 * np.pi * nf_(roots[ci]) * x)) * env(bn, .01, .35)
            add(music, ts, bs.astype(np.float32), .3)

# ---------- efeitos ----------
sfx = np.zeros(N, np.float32)
def whoosh(d=.6):
    n = int(d * SR); e = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    return (lp(rng.standard_normal(n).astype(np.float32), .7) * e * 1.5).astype(np.float32)
def riser(d):
    n = int(d * SR); x = np.arange(n) / SR; k = x / x[-1]
    s = np.sin(2 * np.pi * np.cumsum(150 + 1800 * k ** 2) / SR) * k ** 2
    return (.45 * s + .5 * whoosh(d) * k).astype(np.float32)
def impact():
    n = int(2.2 * SR); x = np.arange(n) / SR
    boom = np.sin(2 * np.pi * np.cumsum(30 + 90 * np.exp(-x * 6)) / SR) * np.exp(-x * 2.2)
    crash = lp(rng.standard_normal(n).astype(np.float32), .2) * np.exp(-x * 3) * .5
    return (boom + crash).astype(np.float32)
def pop(f0=900):
    n = int(.09 * SR); x = np.arange(n) / SR
    return (np.sin(2 * np.pi * np.cumsum(f0 - 500 * x / x[-1]) / SR) * np.exp(-x * 45)).astype(np.float32)
def key():
    n = int(.025 * SR); return (rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 380)).astype(np.float32)
def shimmer(d=1.4):
    n = int(d * SR); x = np.arange(n) / SR; out = np.zeros(n)
    for i, f in enumerate([1568, 2093, 2637, 3136, 4186]):
        out += np.sin(2 * np.pi * f * x) * np.exp(-np.maximum(0, x - i * .07) * 4) * (x > i * .07)
    return (out * .25).astype(np.float32)
def ding():
    n = int(.8 * SR); x = np.arange(n) / SR
    return ((np.sin(2 * np.pi * 1320 * x) + .5 * np.sin(2 * np.pi * 1980 * x)) * np.exp(-x * 5)).astype(np.float32)

add(sfx, E["idea"] - .05, shimmer(1.0), .35)
add(sfx, E["boom"] - 1.2, riser(1.2), .3)
add(sfx, E["boom"], impact(), .75)
for i in range(int((E["type1"] - E["type0"]) / .055)):
    add(sfx, E["type0"] + i * .055 + rng.uniform(-.01, .01), key(), .22)
add(sfx, E["send"], pop(1100), .5)
for i in range(16): add(sfx, E["stream"] + i * .13, key(), .14)
add(sfx, E["pick"], ding(), .25); add(sfx, E["pick"] + .25, whoosh(.5), .4)
for i in range(4): add(sfx, E["organize"] + .1 + i * .22, pop(700 + i * 120), .35)
add(sfx, E["cover"], riser(1.4), .15); add(sfx, E["reveal"], shimmer(), .4)
add(sfx, E["prep"] - .2, whoosh(.6), .4)
add(sfx, E["share"], pop(), .4); add(sfx, E["sell"], ding(), .25)
add(sfx, E["tech"] - .3, whoosh(.8), .45)
for i in range(4): add(sfx, E["tools"] + i * .15, pop(800 + i * 150), .3)
add(sfx, E["cta"] - .3, whoosh(.6), .4)
for i in range(3): add(sfx, E["cta"] + 1.5 + i * 1.1, pop(1000), .4)
add(sfx, E["final"] - 1.0, riser(1.0), .25); add(sfx, E["final"], impact(), .45)

# ---------- mix com ducking ----------
k = int(.12 * SR)
venv = np.convolve(np.abs(voice), np.ones(k) / k, mode="same")
duck = 1 - .55 * np.clip(venv / (np.percentile(venv, 90) + 1e-6), 0, 1)
music *= .42 / np.abs(music).max()
fade = np.ones(N); fi, fo = int(.4 * SR), int(2.0 * SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
mix = voice + music * duck * fade + sfx * .8
mix = np.tanh(mix * 1.1) / np.tanh(1.1); mix *= .97 / np.abs(mix).max()
with wave.open("build/mix.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())

json.dump({"total": TOTAL, "fps": FPS, "beat": beat, "drop": full_from, "breakdown": breakdown, "segs": tts, "events": E,
           "mouth": [round(float(m), 3) for m in mouth]}, open("build/timeline.json", "w"), ensure_ascii=False)
print("TOTAL", round(TOTAL, 2))
for s in tts: print(s["key"], round(s["start"], 2), round(s["end"], 2))
print({k: round(v, 2) for k, v in E.items()})
