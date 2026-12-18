import asyncio, json, subprocess, sys
import edge_tts.network as _n
_n.SSL_CTX.load_verify_locations("/root/.ccr/ca-bundle.crt")
import edge_tts
VOICE = "pt-BR-AntonioNeural"
SEGS = [
 ("c1",  "Você sabia que pode estar perdendo vendas por um erro muito simples?"),
 ("c2a", "Imagine entrar em um perfil e não encontrar nenhuma explicação sobre o produto, nenhum benefício e nenhuma informação que transmita confiança."),
 ("c2b", "Você compraria?"),
 ("c3",  "Antes de tentar vender, ajude as pessoas a entenderem por que aquele produto pode ser útil para elas."),
 ("c4",  "Quer aprender mais sobre como começar no digital e buscar sua primeira venda? Comente EU QUERO!"),
]
RATE = sys.argv[1] if len(sys.argv) > 1 else "+0%"
async def one(key, text):
    c = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    with open(f"audio/{key}.mp3", "wb") as f:
        async for ch in c.stream():
            if ch["type"] == "audio": f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"w": ch["text"], "s": ch["offset"]/1e7, "e": (ch["offset"]+ch["duration"])/1e7})
    dur = float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f"audio/{key}.mp3"]))
    return {"key": key, "text": text, "dur": dur, "words": words}
async def main():
    out = [await one(k, t) for k, t in SEGS]
    json.dump(out, open("build/tts.json","w"), ensure_ascii=False, indent=1)
    for o in out: print(o["key"], round(o["dur"],2), len(o["words"]))
    print("total", round(sum(o["dur"] for o in out),2))
asyncio.run(main())
