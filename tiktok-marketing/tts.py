import asyncio, json, ssl, subprocess, sys
import edge_tts.network as _n
_n.SSL_CTX.load_verify_locations("/root/.ccr/ca-bundle.crt")
import edge_tts
VOICE = "pt-BR-AntonioNeural"
SEGS = [
 ("hook",  "Você sabia que pode começar no marketing digital mesmo sem ter milhares de seguidores?"),
 ("intro", "Eu sou o Pixel, e vou te mostrar três passos práticos pra começar do zero."),
 ("s1",    "Passo um: escolha um produto digital pra divulgar. Entre numa plataforma de afiliados, filtre por um tema que você entende, e confira a avaliação, a página de vendas e a reputação do produtor. Escolha algo que você recomendaria pra um amigo."),
 ("s2",    "Passo dois: crie vídeos que prendam a atenção. Nos três primeiros segundos, faça uma pergunta ou mostre um problema. Depois entregue uma dica útil, com legenda grande, e termine com um convite simples."),
 ("s3",    "Passo três: divulgue e conquiste possíveis clientes. Poste com constância, responda cada comentário e leve quem se interessar pro link da bio. Relacionamento vale mais que viralizar."),
 ("real",  "Não é dinheiro fácil: é estudo, teste e paciência."),
 ("cta",   "Se você quer aprender a dar seus primeiros passos e entender como funciona esse mercado, comente EU QUERO. Vou te mostrar por onde começar!"),
]
RATE = sys.argv[1] if len(sys.argv) > 1 else "+12%"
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
