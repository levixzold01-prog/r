import certifi; certifi.where=lambda:"/root/.ccr/ca-bundle.crt"
import asyncio, edge_tts, json, subprocess, sys
# id, who, voz, rate, pitch, texto
NAR=("pt-BR-AntonioNeural",-6,-14,1.0); LEO=("pt-BR-AntonioNeural",-10,45,1.2)
BIA=("pt-BR-FranciscaNeural",-12,25,1.17); MAE=("pt-BR-FranciscaNeural",-10,-8,1.0)
EVB=("pt-BR-FranciscaNeural",-25,5,1.1); TEL=("pt-BR-FranciscaNeural",4,0,1.0)
L=[
("q1","NARRADOR",("pt-BR-AntonioNeural",4,-14,1.0),"Quando ela sorriu, o Léo entendeu. Aquela não era a irmã dele."),
("m1","MÃE?",MAE,"Léo. Vem comigo. Agora."),
("e1","BIA",EVB,"Não vai com ela. Fica comigo."),
("l1","LÉO",LEO,"Quem são vocês?"),
("m2","MÃE?",("pt-BR-FranciscaNeural",6,6,1.0),"Corre, Léo! Vai pra rua!"),
("n2","NARRADOR",NAR,"Ele correu. E esqueceu a única regra da cidade."),
("l2","LÉO",("pt-BR-AntonioNeural",0,55,1.2),"Mãe! Me ajuda!"),
("t1","MÃE (TELEFONE)",("pt-BR-FranciscaNeural",0,8,1.0),"Léo! Sai de casa!"),
("l3","LÉO",("pt-BR-AntonioNeural",0,52,1.2),"Tá bom! Eu tô saindo!"),
("n3","NARRADOR",NAR,"Mas lá fora, não tinha ninguém."),
("l4","LÉO",LEO,"Mãe? Eu já saí. Cadê você?"),
("t2","MÃE (TELEFONE)",("pt-BR-FranciscaNeural",-4,8,1.0),"Não, Léo! Eu falei pra não sair de casa!"),
("e2","BIA",EVB,"Tchau, irmãozinho."),
("n4","NARRADOR",NAR,"Eles nunca entraram pra pegar ninguém."),
("n5","NARRADOR",NAR,"Eles entram pra fazer você sair."),
("n6","NARRADOR",NAR,"Um ano depois."),
("k1","MÃE",("pt-BR-FranciscaNeural",-20,-8,1.0),"Que saudade, meu filho."),
("k2","VOZ NA PORTA",LEO,"Mãe? Sou eu, o Léo. Abre a porta pra mim?"),
("k3","MÃE",("pt-BR-FranciscaNeural",-14,2,1.0),"Filho? É você?"),
("n7","NARRADOR",NAR,"E você, abriria a porta?"),
]
async def one(l,sem):
    i,w,(v,r,p,s),t=l
    async with sem:
        for a in range(4):
            try:
                c=edge_tts.Communicate(t,v,rate=f"{r:+d}%",pitch=f"{p:+d}Hz",boundary="WordBoundary")
                au=b"";W=[]
                async for ch in c.stream():
                    if ch["type"]=="audio": au+=ch["data"]
                    elif ch["type"]=="WordBoundary": W.append([ch["text"],ch["offset"]/1e7/s,(ch["offset"]+ch["duration"])/1e7/s])
                break
            except Exception as e: print(i,e); await asyncio.sleep(1)
    open(f"tts/{i}.mp3","wb").write(au)
    a0=max(0,W[0][1]-.04); a1=W[-1][2]+.12
    subprocess.run(["ffmpeg","-v","error","-y","-i",f"tts/{i}.mp3","-af",f"aresample=48000,asetrate={int(48000*s)},aresample=48000,atrim={a0}:{a1},asetpts=PTS-STARTPTS,afade=t=in:d=0.01","-ac","1",f"tts/{i}.wav"],check=True)
    return dict(id=i,who=w,text=t,dur=a1-a0,words=[[x,y-a0,z-a0] for x,y,z in W])
async def main():
    sem=asyncio.Semaphore(5)
    R=await asyncio.gather(*[one(l,sem) for l in L]); json.dump(R,open("lines.json","w"),ensure_ascii=False,indent=0)
    for r in R: print(r["id"],round(r["dur"],2),r["text"],len(r["words"]))
    print(sum(r["dur"] for r in R))
asyncio.run(main())
