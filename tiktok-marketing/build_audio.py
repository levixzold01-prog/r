"""Monta a linha do tempo, a trilha sonora sintetizada, efeitos sonoros e a mixagem final.
Saídas: build/timeline.json (lido pelo render) e build/mix.wav."""
import json, subprocess
import numpy as np

SR = 44100
FPS = 30
GAP = 0.18          # pausa entre blocos de narração
LEAD = 0.25         # silêncio antes da primeira fala
TAIL = 1.2          # respiro final

tts = json.load(open("build/tts.json"))

def load(path):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    return np.frombuffer(raw, dtype=np.float32).copy()

# ---------- narração ----------
clips, t = [], LEAD
for seg in tts:
    a = load(f"audio/{seg['key']}.mp3")
    # corta silêncio final excessivo
    nz = np.nonzero(np.abs(a) > 0.01)[0]
    end = min(len(a), (nz[-1] + int(0.08 * SR)) if len(nz) else len(a))
    a = a[:end]
    seg["start"] = t
    seg["end"] = t + len(a) / SR
    clips.append((t, a))
    t = seg["end"] + GAP
TOTAL = t - GAP + TAIL
N = int(TOTAL * SR)
voice = np.zeros(N, np.float32)
for st, a in clips:
    i = int(st * SR); voice[i:i + len(a)] += a
voice *= 0.95 / max(1e-6, np.abs(voice).max())

# envelope de boca (por frame)
nf = int(np.ceil(TOTAL * FPS))
hop = SR // FPS
mouth = []
for f in range(nf):
    seg = voice[f * hop:(f + 1) * hop]
    mouth.append(float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0)
mouth = np.array(mouth); mouth = np.clip(mouth / (np.percentile(mouth, 95) + 1e-6), 0, 1)
mouth = np.convolve(mouth, [0.25, 0.5, 0.25], mode="same")

# ---------- música (sintetizada, 122 BPM, Am-F-C-G) ----------
BPM = 122; beat = 60 / BPM
rng = np.random.default_rng(7)
music = np.zeros(N, np.float32)
tt = np.arange(N) / SR

def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    if i >= len(buf): return
    j = min(len(buf), i + len(sig)); buf[i:j] += gain * sig[:j - i]

def env(n, a=0.005, d=0.2):
    x = np.arange(n) / SR
    return np.minimum(1, x / a) * np.exp(-x / d)

def kick():
    n = int(0.35 * SR); x = np.arange(n) / SR
    f = 45 + 110 * np.exp(-x * 30)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 9)).astype(np.float32)

def hat(open_=False):
    n = int((0.18 if open_ else 0.05) * SR)
    s = rng.standard_normal(n); s = np.diff(s, prepend=0)
    return (s * env(n, 0.001, 0.06 if open_ else 0.015) * 0.5).astype(np.float32)

def clap():
    n = int(0.25 * SR); s = rng.standard_normal(n)
    s = np.convolve(s, np.ones(6) / 6, mode="same") - np.convolve(s, np.ones(40) / 40, mode="same")
    e = env(n, 0.002, 0.09)
    for k in (0.011, 0.022): e += 0.6 * np.roll(env(n, 0.001, 0.01), int(k * SR))
    return (s * e * 0.9).astype(np.float32)

def nfreq(m): return 440 * 2 ** ((m - 69) / 12)

def saw(freq, n, detune=(0, -0.11, 0.09)):
    x = np.arange(n) / SR; out = np.zeros(n)
    for d in detune:
        ph = (x * freq * 2 ** (d / 12)) % 1.0
        out += 2 * ph - 1
    return out / len(detune)

def lowpass(sig, a):
    out = np.empty_like(sig); y = 0.0
    # filtro de 1 polo vetorizado via lfilter manual em blocos
    from itertools import accumulate
    b = 1 - a
    return np.array(list(accumulate(sig, lambda yy, xx: a * yy + b * xx)), dtype=np.float32)

chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]   # Am F C G
roots = [45, 41, 36, 43]
bar = 4 * beat
nbars = int(TOTAL / bar) + 1
K, CL = kick(), clap()
# trecho de seção: intro leve (sem kick) até o fim do hook
drop_t = tts[1]["start"] - 0.05
for b in range(nbars):
    t0 = b * bar
    ci = b % 4
    # pad
    n = int(bar * SR)
    pad = sum(saw(nfreq(m), n) for m in chords[ci]) / 3
    pad *= np.minimum(1, np.arange(n) / (0.08 * SR)) * np.minimum(1, (n - np.arange(n)) / (0.05 * SR))
    add(music, t0, lowpass(pad.astype(np.float32), 0.93), 0.16)
    for s in range(16):                       # 16 semicolcheias
        ts = t0 + s * beat / 4
        if ts >= TOTAL - 0.6: break
        full = ts >= drop_t
        # arpejo pluck
        m = chords[ci][[0, 1, 2, 1][s % 4]] + (12 if s % 8 >= 4 else 0)
        pn = int(0.16 * SR); pl = saw(nfreq(m + 12), pn, (0, 0.05)) * env(pn, 0.002, 0.07)
        add(music, ts, pl.astype(np.float32), 0.07 if full else 0.05)
        if not full: continue
        if s % 4 == 0: add(music, ts, K, 0.9)
        if s % 8 == 4: add(music, ts, CL, 0.32)
        if s % 4 == 2: add(music, ts, hat(True), 0.18)
        elif s % 2 == 1: add(music, ts, hat(), 0.14)
        if s % 2 == 0:
            bn = int(beat / 2 * SR * 0.9); x = np.arange(bn) / SR
            bs = np.tanh(2.5 * np.sin(2 * np.pi * nfreq(roots[ci]) * x)) * env(bn, 0.004, 0.18)
            add(music, ts + (0.02 if s % 4 == 2 else 0), bs.astype(np.float32), 0.28)

# ---------- efeitos ----------
sfx = np.zeros(N, np.float32)
def whoosh(dur=0.5):
    n = int(dur * SR); s = rng.standard_normal(n)
    x = np.linspace(0, 1, n); e = np.sin(np.pi * x) ** 2
    lp = lowpass(s.astype(np.float32), 0.6 + 0.35 * 0)  # ruído suavizado
    return (lp * e * 0.8).astype(np.float32)
def pop():
    n = int(0.09 * SR); x = np.arange(n) / SR
    f = 900 - 500 * x / x[-1]
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 45)).astype(np.float32)
def click():
    n = int(0.03 * SR); s = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 300)
    return s.astype(np.float32)
def ding():
    n = int(0.7 * SR); x = np.arange(n) / SR
    s = (np.sin(2 * np.pi * 1320 * x) + 0.5 * np.sin(2 * np.pi * 1980 * x)) * np.exp(-x * 5)
    return s.astype(np.float32)
def riser(dur):
    n = int(dur * SR); x = np.arange(n) / SR
    f = 200 + 1400 * (x / x[-1]) ** 2
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * (x / x[-1]) ** 2
    return (0.5 * s + 0.4 * whoosh(dur)).astype(np.float32)

W = whoosh(0.55)
starts = {s["key"]: s["start"] for s in tts}
for k in ("intro", "s1", "s2", "s3", "real", "cta"):
    add(sfx, starts[k] - 0.3, W, 0.35)
add(sfx, 0.0, pop(), 0.5)
add(sfx, tts[0]["end"] - 1.0, riser(1.0), 0.18)

# eventos de interface (cliques, pops) – exportados também para o render
def word_time(key, needle, nth=0):
    seg = next(s for s in tts if s["key"] == key)
    hits = [w for w in seg["words"] if needle.lower() == w["w"].lower()] or \
           [w for w in seg["words"] if needle.lower() in w["w"].lower()]
    w = hits[min(nth, len(hits) - 1)]
    return seg["start"] + w["s"]

events = {
    "s1_search": word_time("s1", "Entre"),
    "s1_filter": word_time("s1", "filtre"),
    "s1_open": word_time("s1", "confira"),
    "s1_rating": word_time("s1", "avaliação"),
    "s1_page": word_time("s1", "página"),
    "s1_rep": word_time("s1", "reputação"),
    "s1_pick": word_time("s1", "Escolha", 1),
    "s2_hook": word_time("s2", "três", 0),
    "s2_q": word_time("s2", "pergunta"),
    "s2_tip": word_time("s2", "dica"),
    "s2_caption": word_time("s2", "legenda"),
    "s2_invite": word_time("s2", "convite"),
    "s3_post": word_time("s3", "Poste"),
    "s3_reply": word_time("s3", "responda"),
    "s3_bio": word_time("s3", "link"),
    "s3_rel": word_time("s3", "Relacionamento"),
    "real_1": word_time("real", "estudo"),
    "real_2": word_time("real", "teste"),
    "real_3": word_time("real", "paciência"),
    "cta_eu": word_time("cta", "EU"),
    "cta_end": word_time("cta", "Vou"),
}
for k in ("s1_search", "s1_filter", "s1_open", "s1_pick", "s3_bio"):
    add(sfx, events[k], click(), 0.5)
for k in ("s1_rating", "s1_page", "s1_rep", "s2_q", "s2_tip", "s2_caption", "s2_invite", "s3_post", "s3_reply", "real_1", "real_2", "real_3"):
    add(sfx, events[k], pop(), 0.35)
add(sfx, events["cta_eu"], ding(), 0.3)

# ---------- mix com ducking ----------
venv = np.abs(voice)
k = int(0.12 * SR)
venv = np.convolve(venv, np.ones(k) / k, mode="same")
duck = 1 - 0.55 * np.clip(venv / (np.percentile(venv, 90) + 1e-6), 0, 1)
music *= 0.42 / max(1e-6, np.abs(music).max())
# fade in/out da música
fade = np.ones(N); fi = int(0.3 * SR); fo = int(1.5 * SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
mix = voice * 1.0 + music * duck * fade + sfx * 0.8
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= 0.97 / np.abs(mix).max()
pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
import wave
with wave.open("build/mix.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

json.dump({"total": TOTAL, "fps": FPS, "beat": beat, "segs": tts, "events": events,
           "mouth": [round(float(m), 3) for m in mouth]},
          open("build/timeline.json", "w"), ensure_ascii=False)
print("TOTAL", round(TOTAL, 2))
for s in tts: print(s["key"], round(s["start"], 2), round(s["end"], 2))
for k, v in events.items(): print(k, round(v, 2))
