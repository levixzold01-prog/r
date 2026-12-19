import json, subprocess, numpy as np, wave
SR=48000; T=json.load(open("build/timeline.json")); DUR=T["dur"]; N=int(SR*DUR)
rng=np.random.default_rng(3)
def load(path):
    raw=subprocess.run(["ffmpeg","-v","error","-i",path,"-ac","1","-ar",str(SR),"-f","s16le","-"],capture_output=True).stdout
    return np.frombuffer(raw,np.int16).astype(np.float32)/32768
def add(buf,sig,t,g=1.0):
    i=int(t*SR); 
    if i>=len(buf): return
    j=min(len(buf),i+len(sig)); buf[i:j]+=sig[:j-i]*g
def lp(x,a):  # one-pole lowpass, a in (0,1)
    y=np.empty_like(x); s=0.0
    for i in range(len(x)): s+=a*(x[i]-s); y[i]=s
    return y
def lpf(x,fc):
    from math import exp,pi
    a=1-np.exp(-2*np.pi*fc/SR)
    # vectorized via scipy-free IIR using cumulative approach in chunks
    return lp(x.astype(np.float64),a).astype(np.float32)
tt=lambda d: np.arange(int(d*SR))/SR
# ---------- voice
voice=np.zeros(N,np.float32)
for k,off in T["seg"].items(): add(voice,load(f"vo/{k}.mp3"),off)
# ---------- music
BPM=120; beat=60/BPM; bar=4*beat
notes={'C':261.63,'G':196.00,'A':220.0,'F':174.61}
chords=[('C',[0,4,7]),('G',[0,4,7]),('A',[0,3,7]),('F',[0,4,7])]
mus_d=np.zeros(N,np.float32); mus_m=np.zeros(N,np.float32)
def kick():
    t=tt(.35); f=45+90*np.exp(-t*28); ph=2*np.pi*np.cumsum(f)/SR
    return (np.sin(ph)*np.exp(-t*9)).astype(np.float32)
def clap():
    t=tt(.22); n=rng.standard_normal(len(t)).astype(np.float32)
    n=n-lpf(n,900); return n*np.exp(-t*22)*.6
def hat():
    t=tt(.05); n=rng.standard_normal(len(t)).astype(np.float32); n=n-lpf(n,7000); return n*np.exp(-t*90)*.35
def saw(f,d,harm=8):
    t=tt(d); return sum(np.sin(2*np.pi*f*h*t)/h for h in range(1,harm+1)).astype(np.float32)
K,C,H=kick(),clap(),hat()
nbars=int(DUR/bar)+1
for b in range(nbars):
    t0=b*bar; root,iv=chords[b%4]; fr=notes[root]
    intro = t0<1.9
    for q in range(4):
        tb=t0+q*beat
        if not intro: add(mus_d,K,tb,.9)
        if q in (1,3) and not intro: add(mus_d,C,tb,.55)
        add(mus_d,H,tb+beat/2,.6); 
        if not intro: add(mus_d,H,tb+beat*0.75,.25)
        # bass 8ths
        for e in range(2):
            d=beat/2*.9; s=saw(fr/2,d,5)*np.exp(-tt(d)*4)
            add(mus_m,s,tb+e*beat/2,.28 if not intro else .12)
    # pad
    pad=sum(saw(fr*2**(i/12),bar,6) for i in iv); env=np.minimum(1,tt(bar)/.08)*np.minimum(1,(bar-tt(bar))/.1)
    add(mus_m,pad*env*.05,t0)
    # pluck arp 16ths
    seq=[0,1,2,1,0,2,1,2]
    for s16 in range(16):
        nt=iv[seq[s16%8]]+(12 if s16%4==3 else 0); f=fr*2*2**(nt/12); d=beat/4*1.6
        pl=np.sin(2*np.pi*f*tt(d))*np.exp(-tt(d)*14)+.3*np.sin(4*np.pi*f*tt(d))*np.exp(-tt(d)*20)
        add(mus_m,pl.astype(np.float32),t0+s16*beat/4,.09)
mus_m=lpf(mus_m,5000)
music=mus_d+mus_m
# break before stamp, lift for CTA
gainm=np.ones(N,np.float32)
def ramp(a,b,va,vb):
    i,j=int(a*SR),int(b*SR); gainm[i:j]=np.linspace(va,vb,j-i)
ramp(3.2,3.46,1,0.15); ramp(3.46,3.5,0.15,1)
music*=gainm
# ducking from voice env
env=np.abs(voice); w=int(.05*SR); env=np.convolve(env,np.ones(w)/w,'same')
env=np.minimum(1,env/0.05); env=np.maximum.accumulate(env.reshape(-1,1)).ravel() if False else env
# smooth attack/release
sm=np.convolve(env,np.ones(int(.25*SR))/int(.25*SR),'same')
duck=1-0.55*np.clip(sm*1.5,0,1)
music*=duck
# ---------- sfx
sfx=np.zeros(N,np.float32)
def keyclick(space=False):
    d=.045 if not space else .07; t=tt(d); n=rng.standard_normal(len(t)).astype(np.float32)
    hp=n-lpf(n,1800 if not space else 600)
    thock=np.sin(2*np.pi*(180 if space else 320+rng.uniform(-40,40))*t)*np.exp(-t*80)
    return (hp*np.exp(-t*(160 if not space else 70))*.5+thock*.5)*rng.uniform(.6,1)
P=T["prompt"]
for ch,tc in zip(P,T["typing"]): add(sfx,keyclick(ch==" "),tc,.55)
def mclick():
    t=tt(.03); return (np.sin(2*np.pi*2200*t)*np.exp(-t*300)+rng.standard_normal(len(t))*np.exp(-t*400)*.4).astype(np.float32)
for c in (8.4,20.45): add(sfx,mclick(),c,.7)
def whoosh(d=.45):
    t=tt(d); n=rng.standard_normal(len(t)).astype(np.float32)
    # sweep: bandpass by moving lowpass difference
    a=lpf(n,3000); b=lpf(n,400); x=a-b
    e=np.sin(np.pi*t/d)**2; return x*e*.9
for c in T["cuts"]: add(sfx,whoosh(),c-.3,.55)
add(sfx,whoosh(.6),T["send"]-.05,.6)
def popsnd():
    t=tt(.12); f=900*np.exp(-t*25)+300; ph=2*np.pi*np.cumsum(f)/SR; return (np.sin(ph)*np.exp(-t*30)).astype(np.float32)
for p in T["pops"]: add(sfx,popsnd(),p,.5)
def boom():
    t=tt(.8); f=35+70*np.exp(-t*12); ph=2*np.pi*np.cumsum(f)/SR
    n=rng.standard_normal(len(t)).astype(np.float32); n=lpf(n,2500)
    return (np.sin(ph)*np.exp(-t*4)*1.0+n*np.exp(-t*14)*.6).astype(np.float32)
add(sfx,boom(),T["stamp"],.9); add(sfx,boom(),37.03,.5)
def ding():
    t=tt(1.6); x=sum(a*np.sin(2*np.pi*f*t)*np.exp(-t*d) for f,a,d in [(1318.5,.6,3),(1975.5,.35,4),(2637,.25,6),(3951,.1,9)])
    return x.astype(np.float32)
add(sfx,ding(),T["ding"],.6); add(sfx,ding()[::2].copy()*.6,T["ding"]+.12,.4)
# sparkle on idea cards highlight
for i in range(5): add(sfx,popsnd()[::1]*.6,28.3+i*.45,.35)
# heart / comment
add(sfx,popsnd(),37.6,.5)
for i in range(9): add(sfx,keyclick(),36.95+i*.05,.4)
# thinking blips
for i in range(3): add(sfx,np.sin(2*np.pi*660*tt(.06))*np.exp(-tt(.06)*50),22.75+i*.4,.15)
# ---------- mix
mix=voice*1.0+music*0.32+sfx*0.5
fade=np.ones(N,np.float32); fo=int(1.2*SR); fade[-fo:]=np.linspace(1,0,fo)**1.5
mix*=fade
mix/=max(1e-6,np.max(np.abs(mix)))/0.95
st=np.stack([mix,mix],1)
with wave.open("build/mix.wav","wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st*32767).astype(np.int16).tobytes())
print("ok")
