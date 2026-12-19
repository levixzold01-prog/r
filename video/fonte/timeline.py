import json, re, subprocess, numpy as np, random
random.seed(7)
FPS=30; DUR=40.0
SEG = {"s1":0.35,"s2a":6.25,"s2b":9.05,"s3":25.0,"s4":32.45}
def srt(path):
    out=[]
    for blk in open(path).read().strip().split("\n\n"):
        L=blk.split("\n")
        a,b=L[1].split(" --> ")
        f=lambda s:(lambda h,m,x:int(h)*3600+int(m)*60+float(x.replace(',','.')))(*s.split(':'))
        out.append([f(a),f(b)," ".join(L[2:])])
    return out
words={}
for k,off in SEG.items():
    words[k]=[[a+off,b+off,w] for a,b,w in srt(f"vo/{k}.mp3.srt")]
PROMPT="Meu produto é [nome do produto]. Identifique cinco problemas que meu público enfrenta e crie cinco ideias de vídeos curtos ensinando soluções práticas, com títulos chamativos e chamadas para ação."
toks=PROMPT.split(" "); assert len(toks)==len(words["s2b"]),(len(toks),len(words["s2b"]))
# typing: each token typed during its spoken window (slightly ahead)
typing=[]; pos=0
for i,(tok,(a,b,w)) in enumerate(zip(toks,words["s2b"])):
    s=a-0.12; e=max(b-0.05,s+0.05*len(tok))
    seg=tok+(" " if i<len(toks)-1 else "")
    for j,ch in enumerate(seg):
        typing.append(round(s+(e-s)*j/len(seg),3))
assert len(typing)==len(PROMPT)
# caption chunks: group words up to 3 words / break on punctuation
caps=[]
for k in SEG:
    ws=words[k]; cur=[]
    for i,w in enumerate(ws):
        cur.append(w)
        nxt=ws[i+1] if i+1<len(ws) else None
        if len(cur)>=3 or (nxt and nxt[0]-w[1]>0.12):
            caps.append(cur); cur=[]
    if cur: caps.append(cur)
caps=[{"s":c[0][0],"e":c[-1][1],"w":c} for c in caps]
for i in range(len(caps)-1):  # hold chunk until next starts (max .35s gap)
    caps[i]["e"]=min(caps[i+1]["s"],caps[i]["e"]+0.35)
caps[-1]["e"]+=0.6
# mouth envelope from voice
def env(path,off):
    raw=subprocess.run(["ffmpeg","-v","error","-i",path,"-ac","1","-ar","16000","-f","s16le","-"],capture_output=True).stdout
    x=np.frombuffer(raw,np.int16).astype(np.float32)/32768
    return x,off
mouth=np.zeros(int(DUR*FPS)+1)
for k,off in SEG.items():
    x,_=env(f"vo/{k}.mp3",off); hop=16000//FPS
    for i in range(len(x)//hop):
        f=int(round(off*FPS))+i
        if f<len(mouth): mouth[f]=max(mouth[f],float(np.sqrt(np.mean(x[i*hop:(i+1)*hop]**2))))
mouth=np.clip(mouth/ (np.percentile(mouth[mouth>0],95)+1e-6),0,1)
T={"fps":FPS,"dur":DUR,"seg":SEG,"words":words,"prompt":PROMPT,"typing":typing,"caps":caps,"mouth":[round(v,3) for v in mouth],
   "scenes":[0,6.0,22.6,32.0,40.0],
   "send":20.6,
   "cuts":[6.0,9.0,12.4,15.6,18.4,20.0,20.75,25.0,28.2,32.0,36.3],
   "think":[22.6,24.0], "streamEnd":28.0,
   "pops":[0.44,1.42,2.06,2.8,10.25,25.05,32.55,34.61,36.67,37.03],
   "stamp":3.46, "ding":25.05}
json.dump(T,open("build/timeline.json","w"),ensure_ascii=False)
print(len(caps),"caps; typing",typing[0],typing[-1]); print([ (w[2],round(w[0],2)) for w in words["s1"]]); print([(w[2],round(w[0],2)) for w in words["s4"]])
