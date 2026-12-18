import asyncio, json, subprocess, sys
import edge_tts.network as _n
_n.SSL_CTX.load_verify_locations("/root/.ccr/ca-bundle.crt")
import edge_tts
VOICE = "pt-BR-AntonioNeural"
SEGS = [
 ("c1",  "Você sabia que uma simples ideia pode se transformar em um produto digital usando inteligência artificial?"),
 ("c2",  "Por exemplo, podemos pedir à inteligência artificial para criar um guia sobre organização financeira."),
 ("c3a", "Depois, podemos organizar o conteúdo,"),
 ("c3b", "criar uma capa"),
 ("c3c", "e preparar um material para compartilhar ou vender."),
 ("c4a", "A tecnologia está abrindo possibilidades para quem quer aprender a criar coisas novas."),
 ("c4b", "O segredo é saber usar as ferramentas!"),
 ("c5",  "Você já experimentou criar alguma coisa com inteligência artificial? Me conta aqui nos comentários!"),
 ("end", "Uma ideia pode ser o começo de um grande projeto."),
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
