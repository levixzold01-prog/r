import json, math, re, subprocess, unicodedata
d = json.load(open("tts/tts.json"))
GRID, GAP, TOTAL = 0.25, 0.35, 60.0
DISPLAY = {"24 horas": "24HR"}

scenes, start = [], 0.0
for s in d:
    w = s["words"]
    speech_end = w[-1]["t"] + w[-1]["d"]
    scenes.append({"key": s["key"], "start": round(start, 3), "file": s["file"],
                   "speechStart": round(start + w[0]["t"], 3), "speechEnd": round(start + speech_end, 3)})
    start = math.ceil((start + speech_end + GAP) / GRID) * GRID
assert scenes[-1]["speechEnd"] < TOTAL - 2.5, scenes[-1]

def norm(x):
    return "".join(ch for ch in unicodedata.normalize("NFD", x.lower()) if unicodedata.category(ch) != "Mn")

# words with punctuation recovered from the source text
for sc, s in zip(scenes, d):
    text, cur, words = s["text"], 0, []
    for w in s["words"]:
        i = text.find(w["w"], cur)
        if i < 0: i = norm(text).find(norm(w["w"]), cur)
        assert i >= 0, (w, text[cur:])
        cur = i + len(w["w"])
        m = re.match(r"\s*([,.!?:;]+)", text[cur:])
        punct = m.group(1) if m else ""
        words.append({"w": DISPLAY.get(w["w"], w["w"]), "t": round(sc["start"] + w["t"], 3),
                      "e": round(sc["start"] + w["t"] + w["d"], 3), "p": punct, "n": norm(w["w"])})
    sc["words"] = words

# caption chunks: up to 3 words / 17 chars, break on punctuation and pauses
chunks = []
for sc in scenes:
    cur = []
    ws = sc["words"]
    for i, w in enumerate(ws):
        cur.append(w)
        nxt = ws[i + 1] if i + 1 < len(ws) else None
        chars = sum(len(x["w"]) for x in cur) + len(cur) - 1
        brk = (nxt is None or w["p"] or len(cur) >= 3 or
               chars + 1 + len(nxt["w"]) > 17 or nxt["t"] - w["e"] > 0.28)
        # avoid a dangling one-letter word at the end of a chunk
        if brk and nxt is not None and len(w["w"]) <= 2 and not w["p"] and len(cur) > 1:
            cur.pop(); chunks.append(cur); cur = [w]; continue
        if brk:
            chunks.append(cur); cur = []
for i, c in enumerate(chunks):
    nxt_t = chunks[i + 1][0]["t"] if i + 1 < len(chunks) else 1e9
    end = min(nxt_t, c[-1]["e"] + 0.45)
    chunks[i] = {"t": c[0]["t"], "e": round(end, 3), "words": [{"w": x["w"], "t": x["t"]} for x in c]}

tl = {"total": TOTAL, "scenes": scenes, "captions": chunks}
json.dump(tl, open("timeline.json", "w"), ensure_ascii=False, indent=1)
open("timeline.js", "w").write("window.TL = " + json.dumps(tl, ensure_ascii=False) + ";\n")

# SRT
def ts(x):
    ms = int(round(x * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"
srt = []
for i, c in enumerate(chunks, 1):
    srt.append(f"{i}\n{ts(c['t'])} --> {ts(c['e'])}\n{' '.join(w['w'] for w in c['words'])}\n")
open("legendas.srt", "w").write("\n".join(srt))

# narration track
inputs, filt = [], []
for i, sc in enumerate(scenes):
    inputs += ["-i", sc["file"]]
    ms = int(round(sc["start"] * 1000))
    filt.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=mono,adelay={ms}:all=1[a{i}]")
mix = "".join(f"[a{i}]" for i in range(len(scenes)))
filt.append(f"{mix}amix=inputs={len(scenes)}:normalize=0,highpass=f=70,"
            f"equalizer=f=3500:t=q:w=1.2:g=2,acompressor=threshold=0.12:ratio=3:attack=8:release=120:makeup=1.6,"
            f"apad,atrim=0:{TOTAL}[out]")
subprocess.run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(filt), "-map", "[out]",
                "-ac", "1", "-ar", "48000", "narration_raw.wav"], check=True)
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", "narration_raw.wav", "-af",
                "loudnorm=I=-16:TP=-2:LRA=9", "-ar", "48000", "narration.wav"], check=True)
for sc in scenes: print(sc["key"], sc["start"], sc["speechStart"], sc["speechEnd"])
print(len(chunks), "caption chunks")
for c in chunks[:12]: print(f"{c['t']:6.2f}-{c['e']:6.2f}", " ".join(w["w"] for w in c["words"]))
