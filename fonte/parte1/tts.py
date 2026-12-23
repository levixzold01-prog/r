import certifi; certifi.where=lambda:"/root/.ccr/ca-bundle.crt"
import asyncio, edge_tts, json, subprocess, sys
# id, who, voz, rate, pitch, texto
NAR=("pt-BR-AntonioNeural",-6,-14,1.0); LEO=("pt-BR-AntonioNeural",-10,45,1.2)
BIA=("pt-BR-FranciscaNeural",-12,25,1.17); MAE=("pt-BR-FranciscaNeural",-10,-8,1.0)
EVB=("pt-BR-FranciscaNeural",-25,5,1.1); TEL=("pt-BR-FranciscaNeural",4,0,1.0)
L=[
("n1","NARRADOR",("pt-BR-AntonioNeural",6,-14,1.0),"Se a sua mãe bater na porta depois da meia-noite, não abra."),
("n2","NARRADOR",NAR,"Naquela cidade, ninguém podia sair de casa depois da meia-noite."),
("n3","NARRADOR",NAR,"Quem saía, nunca mais voltava."),
("n4","NARRADOR",NAR,"Às onze e cinquenta e nove, todas as luzes se apagavam."),
("b1","BIA",BIA,"Léo, tá acordado?"),
("l1","LÉO",LEO,"Tô. Dorme, Bia. Já é quase meia-noite."),
("b2","BIA",BIA,"Por que ninguém pode sair?"),
("l2","LÉO",LEO,"Porque tem alguma coisa lá fora. E ela imita as pessoas."),
("m1","VOZ NA PORTA",MAE,"Filhos? É a mamãe. Abre a porta pra mim?"),
("b3","BIA",BIA,"É a mamãe! Eu abro!"),
("l3","LÉO",LEO,"Não, Bia! Para!"),
("l4","LÉO",LEO,"A mamãe tá dormindo, no quarto ao lado."),
("l5","LÉO",LEO,"Olha, na câmera. Ela tá na cama."),
("b4","BIA",BIA,"Então, quem tá batendo?"),
("m2","VOZ NA PORTA",MAE,"Léo. Essa que tá na cama, não sou eu."),
("l6","LÉO",LEO,"Mãe? Alô?"),
("t1","MÃE (TELEFONE)",TEL,"Filho! Eu fiquei presa no trabalho. Não abre a porta pra ninguém!"),
("l7","LÉO",LEO,"Mãe, eu e a Bia, a gente tá com muito medo."),
("t2","MÃE (TELEFONE)",("pt-BR-FranciscaNeural",-14,-4,1.0),"Léo. Quem é Bia?"),
("t3","MÃE (TELEFONE)",("pt-BR-FranciscaNeural",-10,-4,1.0),"Você é filho único."),
("e1","BIA",EVB,"Desliga o telefone, Léo."),
("m3","VOZ NA PORTA",MAE,"Eu tentei te avisar. Ela já tá aí dentro."),
("n5","NARRADOR",NAR,"A regra nunca foi sobre quem sai."),
("n6","NARRADOR",NAR,"Era sobre quem já entrou."),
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
