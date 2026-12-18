"""Linha do tempo + trilha motivadora sintetizada + efeitos + mixagem.
Saídas: build/timeline.json e build/mix.wav."""
import json, subprocess, wave
from itertools import accumulate
import numpy as np

SR, FPS = 44100, 30
START = {"c1": 0.35, "c2a": 5.45, "c2b": 14.2, "c3": 20.45, "c4": 33.5}   # segue as marcações do roteiro
TOTAL = 45.0

tts = json.load(open("build/tts.json"))
def load(p):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    return np.frombuffer(raw, dtype=np.float32).copy()

N = int(TOTAL * SR)
voice = np.zeros(N, np.float32)
for seg in tts:
    a = load(f"audio/{seg['key']}.mp3")
    nz = np.nonzero(np.abs(a) > 0.01)[0]
    cut = max(0, nz[0] - int(.03 * SR)); a = a[cut: nz[-1] + int(.08 * SR)]
    for w in seg["words"]: w["s"] = max(0, w["s"] - cut / SR); w["e"] = max(0, w["e"] - cut / SR)
    seg["start"] = START[seg["key"]]; seg["end"] = seg["start"] + len(a) / SR
    i = int(seg["start"] * SR); voice[i:i + len(a)] += a
voice *= .95 / np.abs(voice).max()

nf = int(np.ceil(TOTAL * FPS)); hop = SR // FPS
mouth = np.array([float(np.sqrt(np.mean(voice[f * hop:(f + 1) * hop] ** 2))) for f in range(nf)])
mouth = np.convolve(np.clip(mouth / (np.percentile(mouth, 95) + 1e-6), 0, 1), [.25, .5, .25], mode="same")

S = {s["key"]: s for s in tts}
def wt(key, needle):
    seg = S[key]; n = needle.lower()
    h = [w for w in seg["words"] if w["w"].lower() == n] or [w for w in seg["words"] if n in w["w"].lower()]
    return seg["start"] + h[0]["s"]

E = {
    "alert": wt("c1", "perdendo"),
    "erro": wt("c1", "erro"),
    "s2": 5.0,
    "x1": wt("c2a", "explicação"),
    "x2": wt("c2a", "benefício"),
    "x3": wt("c2a", "confiança"),
    "q": S["c2b"]["start"],
    "leave": S["c2b"]["end"] + .5,
    "s3": 20.0,
    "tip1": 20.55, "tip2": 22.7, "tip3": 24.85,
    "fix": 27.2,
    "ok1": 28.1, "ok2": 28.9, "ok3": 29.7,
    "dm": 30.8,
    "s4": 33.0,
    "eu": wt("c4", "EU"),
    "comente": wt("c4", "Comente"),
}

# ---------- música: tensa no problema, motivadora na solução ----------
BPM = 120; beat = 60 / BPM; bar = 4 * beat
rng = np.random.default_rng(9)
music = np.zeros(N, np.float32)
def add(buf, st, sig, g=1.0):
    i = int(st * SR)
    if i >= len(buf): return
    if i < 0: sig = sig[-i:]; i = 0
    j = min(len(buf), i + len(sig)); buf[i:j] += g * sig[:j - i]
def env(n, a=.005, d=.2):
    x = np.arange(n) / SR; return np.minimum(1, x / a) * np.exp(-x / d)
def lp(sig, a):
    b = 1 - a; return np.array(list(accumulate(sig, lambda y, x: a * y + b * x)), dtype=np.float32)
def nf_(m): return 440 * 2 ** ((m - 69) / 12)
def saw(f, n, det=(0, -.1, .1)):
    x = np.arange(n) / SR; return sum(2 * ((x * f * 2 ** (d / 12)) % 1) - 1 for d in det) / len(det)
def kick():
    n = int(.35 * SR); x = np.arange(n) / SR
    return (np.sin(2 * np.pi * np.cumsum(45 + 115 * np.exp(-x * 30)) / SR) * np.exp(-x * 9)).astype(np.float32)
def hat(o=False):
    n = int((.18 if o else .05) * SR); s = np.diff(rng.standard_normal(n), prepend=0)
    return (s * env(n, .001, .06 if o else .015) * .5).astype(np.float32)
def clap():
    n = int(.25 * SR); s = rng.standard_normal(n)
    s = np.convolve(s, np.ones(6) / 6, "same") - np.convolve(s, np.ones(40) / 40, "same")
    e = env(n, .002, .09)
    for k in (.011, .022): e += .6 * np.roll(env(n, .001, .01), int(k * SR))
    return (s * e * .9).astype(np.float32)
TENSE = ([[57, 60, 64], [53, 57, 60], [52, 56, 59], [57, 60, 64]], [45, 41, 40, 45])   # Am F E Am
HAPPY = ([[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], [48, 43, 45, 41])   # C G Am F
K, CL = kick(), clap()
SOL = E["s3"] - .02
for b in range(int(TOTAL / bar) + 1):
    t0 = b * bar
    ch, rt = (HAPPY if t0 >= SOL - 1e-3 else TENSE)
    ci = b % 4; n = int(bar * SR)
    pad = sum(saw(nf_(m), n) for m in ch[ci]) / 3
    pad *= np.minimum(1, np.arange(n) / (.08 * SR)) * np.minimum(1, (n - np.arange(n)) / (.05 * SR))
    add(music, t0, lp(pad.astype(np.float32), .93), .17)
    for s in range(16):
        ts = t0 + s * beat / 4
        if ts >= TOTAL - 1.2: break
        happy = ts >= SOL
        m = ch[ci][[0, 1, 2, 1][s % 4]] + (12 if s % 8 >= 4 else 0) + 12
        pn = int(.16 * SR); x = np.arange(pn) / SR
        pl = (np.sin(2 * np.pi * nf_(m) * x) + .35 * saw(nf_(m), pn, (0,))) * env(pn, .002, .08)
        if happy or s % 2 == 0: add(music, ts, pl.astype(np.float32), .08)
        if s % 4 == 0: add(music, ts, K, .9 if happy else .7)
        if happy and s % 8 == 4: add(music, ts, CL, .35)
        if s % 2 == 1: add(music, ts, hat(happy and s % 4 == 3), .13 if happy else .08)
        if s % 2 == 0:
            bn = int(beat / 2 * SR * .9); x = np.arange(bn) / SR
            bs = np.tanh(2.5 * np.sin(2 * np.pi * nf_(rt[ci]) * x)) * env(bn, .004, .18)
            add(music, ts + (.02 if s % 4 == 2 else 0), bs.astype(np.float32), .26 if happy else .2)

# ---------- efeitos ----------
sfx = np.zeros(N, np.float32)
def whoosh(d=.5):
    n = int(d * SR); e = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    return (lp(rng.standard_normal(n).astype(np.float32), .65) * e * 1.4).astype(np.float32)
def pop(f0=900):
    n = int(.09 * SR); x = np.arange(n) / SR
    return (np.sin(2 * np.pi * np.cumsum(f0 - 500 * x / x[-1]) / SR) * np.exp(-x * 45)).astype(np.float32)
def buzz():
    n = int(.32 * SR); x = np.arange(n) / SR
    return (np.sign(np.sin(2 * np.pi * 110 * x)) * .5 * np.exp(-x * 6) + np.sin(2 * np.pi * 220 * x) * .3 * np.exp(-x * 6)).astype(np.float32)
def ding(f=1320):
    n = int(.7 * SR); x = np.arange(n) / SR
    return ((np.sin(2 * np.pi * f * x) + .5 * np.sin(2 * np.pi * f * 1.5 * x)) * np.exp(-x * 5)).astype(np.float32)
def siren(d=1.2):
    n = int(d * SR); x = np.arange(n) / SR
    f = 700 + 350 * np.sign(np.sin(2 * np.pi * 2.5 * x))
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, (d - x) * 4) * .5).astype(np.float32)
def impact():
    n = int(1.2 * SR); x = np.arange(n) / SR
    return (np.sin(2 * np.pi * np.cumsum(35 + 90 * np.exp(-x * 8)) / SR) * np.exp(-x * 3.5)
            + lp(rng.standard_normal(n).astype(np.float32), .25) * np.exp(-x * 5) * .4).astype(np.float32)
def notif():
    n = int(.35 * SR); x = np.arange(n) / SR
    return ((np.sin(2 * np.pi * 988 * x) * (x < .12) + np.sin(2 * np.pi * 1319 * x) * (x >= .12)) * np.exp(-x * 8)).astype(np.float32)
def tap():
    n = int(.03 * SR); return (rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 300)).astype(np.float32)

add(sfx, 0.0, impact(), .5)
add(sfx, E["alert"] - .2, siren(1.3), .14)
add(sfx, E["erro"], impact(), .4)
for t in (E["s2"], E["s3"], E["s4"]): add(sfx, t - .3, whoosh(), .4)
for k in ("x1", "x2", "x3"): add(sfx, E[k], buzz(), .22)
add(sfx, E["q"], pop(600), .4); add(sfx, E["leave"], whoosh(.4), .3)
for k in ("tip1", "tip2", "tip3"): add(sfx, E[k], pop(), .45); add(sfx, E[k] + .05, whoosh(.35), .25)
add(sfx, E["fix"], ding(1046), .25)
for i, k in enumerate(("ok1", "ok2", "ok3")): add(sfx, E[k], ding(1320 + i * 200), .22)
for i in range(3): add(sfx, E["dm"] + i * .55, notif(), .3)
for i in range(8): add(sfx, E["eu"] + .05 + i * .07, tap(), .4)
add(sfx, E["eu"] + .75, pop(1100), .45)
for i in range(10): add(sfx, E["eu"] + 1.4 + i * .42, pop(900 + (i % 3) * 150), .2)

k = int(.12 * SR)
venv = np.convolve(np.abs(voice), np.ones(k) / k, "same")
duck = 1 - .55 * np.clip(venv / (np.percentile(venv, 90) + 1e-6), 0, 1)
music *= .42 / np.abs(music).max()
fade = np.ones(N); fi, fo = int(.15 * SR), int(1.6 * SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
mix = voice + music * duck * fade + sfx * .8
mix = np.tanh(mix * 1.1) / np.tanh(1.1); mix *= .97 / np.abs(mix).max()
with wave.open("build/mix.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
json.dump({"total": TOTAL, "fps": FPS, "beat": beat, "segs": tts, "events": {k: float(v) for k, v in E.items()},
           "mouth": [round(float(m), 3) for m in mouth]}, open("build/timeline.json", "w"), ensure_ascii=False)
for s in tts: print(s["key"], round(s["start"], 2), round(s["end"], 2))
print({k: round(float(v), 2) for k, v in E.items()})
