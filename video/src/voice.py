"""Narração pt-BR (edge-tts), cortada nas vírgulas e posicionada na linha do tempo."""
import edge_tts,asyncio,json,os,subprocess,numpy as np
from scipy.io import wavfile
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/'); SR=48000; VOICE="pt-BR-AntonioNeural"
L=["Você tenta vender pela internet, mas nada acontece?","Talvez o problema não seja o produto, mas a maneira como você divulga.","Aprenda a chamar atenção, despertar interesse e transformar visualizações em oportunidades de venda.","Quer aprender como começar?","Comente EU QUERO que te envio o link!"]
# (linha, primeira palavra, última+1, início em s)
CUT=[(0,0,8,.7),(1,0,13,5.35),(2,0,4,10.45),(2,4,6,13.75),(2,6,13,16.35),(3,0,4,21.7),(4,0,8,25.55)]
async def syn(t):
    a=b'';w=[]
    async for m in edge_tts.Communicate(t,VOICE,rate="+0%",boundary="WordBoundary",proxy=os.environ.get('HTTPS_PROXY')).stream():
        if m['type']=='audio':a+=m['data']
        elif m['type']=='WordBoundary':w.append([m['text'],m['offset']/1e7,m['duration']/1e7])
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar',str(SR),'-'],input=a,capture_output=True,check=True).stdout,np.float32); return x,w
async def main():
    T=[await syn(t) for t in L]; out=np.zeros(30*SR,np.float32); W=[]
    for i,a,b,t0 in CUT:
        x,w=T[i]; toks=L[i].split(); assert len(toks)==len(w),(toks,w)
        s=w[a][1]; e=w[b][1] if b<len(w) else min(len(x)/SR,w[-1][1]+w[-1][2]+.35)
        s0=max(0,s-.03); y=x[int(s0*SR):int(e*SR)].copy(); f=int(.012*SR); y[:f]*=np.linspace(0,1,f); y[-f*2:]*=np.linspace(1,0,f*2)
        k=int((t0-.03)*SR); out[k:k+len(y)]+=y[:len(out)-k]
        W.append([[toks[j],round(w[j][1]-s+t0,3),round(w[j][1]-s+t0+w[j][2],3)] for j in range(a,b)]); print(W[-1][0],W[-1][-1])
    wavfile.write(A+'voz.wav',SR,out/np.abs(out).max()*.9); json.dump(W,open(A+'palavras.json','w'),ensure_ascii=False,indent=0)
asyncio.run(main())
