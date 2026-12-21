import asyncio, ssl, json, sys, subprocess
import edge_tts, edge_tts.communicate as c
import os
if os.path.exists("/root/.ccr/ca-bundle.crt"):  # proxy do ambiente na nuvem; fora dele usa o padrão
    c.SSL_CTX = ssl.create_default_context(cafile="/root/.ccr/ca-bundle.crt")

SCENES = [
 ("hook", "Você sabia que pode estar afastando seus clientes sem perceber? Um dos maiores erros de quem começa a vender pela internet é tentar vender o tempo inteiro!"),
 ("problema", "Quando você só publica propaganda, as pessoas perdem o interesse. Mas existe uma estratégia inteligente para despertar a atenção antes de apresentar seu produto."),
 ("estrategia", "Anote essa sequência: conteúdo, anúncio e conteúdo. Primeiro, entregue algo interessante. Depois, apresente sua oferta naturalmente. Por último, continue entregando valor para manter a atenção do público."),
 ("como", "Crie conteúdos que resolvam problemas, despertem curiosidade e façam as pessoas se identificarem. Mostre seu produto como uma possível solução, sem forçar a venda."),
 ("oferta", "Quer aprender estratégias para começar a vender pela internet e buscar sua primeira venda? Conheça o curso Primeira Venda em 24 horas! Dê o primeiro passo no marketing digital e transforme seu conhecimento em oportunidades. Sua primeira venda pode começar com uma estratégia inteligente!"),
]
VOICE = sys.argv[1] if len(sys.argv)>1 else "pt-BR-FranciscaNeural"
RATE = sys.argv[2] if len(sys.argv)>2 else "+0%"
OUT = sys.argv[3] if len(sys.argv)>3 else "tts"

async def one(i, key, text):
    comm = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    fn = f"{OUT}/{i}_{key}.mp3"
    with open(fn, "wb") as f:
        async for ch in comm.stream():
            if ch["type"] == "audio": f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"t": ch["offset"]/1e7, "d": ch["duration"]/1e7, "w": ch["text"]})
    dur = float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",fn]).decode())
    return {"key": key, "text": text, "file": fn, "dur": dur, "words": words}

async def main():
    import os; os.makedirs(OUT, exist_ok=True)
    res = []
    for i,(k,t) in enumerate(SCENES):
        res.append(await one(i,k,t))
    json.dump(res, open(f"{OUT}/tts.json","w"), ensure_ascii=False, indent=1)
    tot = 0
    for r in res:
        last = r["words"][-1]; speech_end = last["t"]+last["d"]
        print(f'{r["key"]:12s} file={r["dur"]:.2f}s speech={r["words"][0]["t"]:.2f}-{speech_end:.2f}s words={len(r["words"])}')
        tot += speech_end - r["words"][0]["t"]
    print("total speech", round(tot,2))
asyncio.run(main())
