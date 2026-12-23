import json,wave,numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
SR=48000;D=120;N=SR*D;rng=np.random.default_rng(7)
ST=json.load(open("starts.json"));LN={l["id"]:l for l in json.load(open("lines.json"))}
mus=np.zeros((N,2));fx=np.zeros((N,2));vo=np.zeros((N,2));wet=np.zeros((N,2))
T=lambda d:np.arange(int(d*SR))/SR
def bp(x,lo=None,hi=None,o=2):
    if lo:x=sosfilt(butter(o,lo,'hp',fs=SR,output='sos'),x)
    if hi:x=sosfilt(butter(o,hi,'lp',fs=SR,output='sos'),x)
    return x
def add(b,x,t,g=1,pan=0,rev=0):
    i=int(t*SR);n=min(len(x),N-i)
    if n<=0:return
    s=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)[:n]*1.414*g
    b[i:i+n]+=s
    if rev:wet[i:i+n]+=s*rev
env=lambda t,a,d:np.minimum(t/a,1)*np.exp(-np.maximum(t-a,0)/d)
def knock(k=1):
    t=T(.5);x=sum(np.sin(2*np.pi*f*t+p)*np.exp(-t*q)*a for f,q,a,p in[(92,22,1,0),(148,30,.8,1),(310,48,.5,2),(620,70,.25,0)]);return x*k+bp(rng.normal(size=len(t)),300,2500)*np.exp(-t*95)*.7
def bell(f=130,d=6):
    t=T(d);return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*q) for r,a,q in[(.5,.6,.5),(1,1,.7),(1.19,.6,.9),(1.5,.4,1.2),(2,.6,1.4),(2.74,.3,2.2),(3.76,.18,3),(5.4,.08,5)])*np.minimum(t/.003,1)
def whoosh(d,up=True):
    t=T(d);n=bp(rng.normal(size=len(t)),200,3000);e=(t/d)**2.5 if up else np.exp(-t*4/d);return n*e
def boom(f=48,d=2.6):
    t=T(d);return np.tanh(2.2*np.sin(2*np.pi*(f*t+38*(1-np.exp(-t*9))/9))*np.exp(-t*1.9))
def sting(d=2.4,b=1):
    t=T(d);x=np.zeros(len(t))
    for f in[466,494,523,698,740,1109,1175]:
        v=f*b*(1+.012*np.sin(2*np.pi*(6+f%3)*t));ph=2*np.pi*np.cumsum(v)/SR;x+=2*((ph/(2*np.pi))%1)-1
    return bp(x/7,250,5200)*env(t,.012,.55)
def heart():
    t=T(.6);return np.sin(2*np.pi*52*t)*np.exp(-t*17)+np.where(t>.21,.7*np.sin(2*np.pi*46*(t-.21))*np.exp(-(np.maximum(t-.21,0))*17),0)
def static(d):
    n=bp(rng.normal(size=int(d*SR)),900,9000);g=np.repeat(rng.random(int(d*40)+2)>.35,SR//40)[:len(n)];return n*g
def creak(d=1.3):
    t=T(d);f=170+130*np.sin(np.pi*t/d)+25*np.sin(2*np.pi*3*t);p=np.cumsum(f)/SR;x=np.where((p%1)<.12,1.,0)*(.6+.4*rng.random(len(t)));return bp(x-x.mean(),350,3500)*np.sin(np.pi*t/d)**.6
# --- cama musical
t=T(D);lfo=lambda f,p:.5+.5*np.sin(2*np.pi*f*t+p)
kx=[0,3,4.6,16,19.4,33,37,45,50,60,62,67.6,70,74.6,79,83.3,86,90,94.6,97.4,101,104.2,104.6,109,111.4,111.8,116,119.3,119.5,120];kv=[.7,1,.5,.6,.35,.5,.75,.7,.55,.7,.8,1.1,.6,.3,.45,.2,.35,.6,1.1,.8,1,1,.6,.9,1,.4,.6,1,0,0]
I=np.interp(t,kx,kv)
dr=sum(a*np.sin(2*np.pi*f*t+p+.6*np.sin(2*np.pi*.07*t+p)) for f,a,p in[(41.2,1,0),(41.5,.8,1),(61.7,.5,2),(82.4,.35,3),(87.3,.22,4),(123.5,.10,1)])
dr=np.tanh(dr*.8)*(.75+.25*lfo(.11,0));nz=rng.normal(size=N);wind=bp(nz,180,900)*(.35+.65*lfo(.09,1)*lfo(.23,2))
city=np.interp(t,[0,4.4,5,19,20,104.1,104.6,111.4,112,120],[.25,.25,1,1,.22,.2,1,1,.2,.2])
hi=sum(np.sin(2*np.pi*f*t+3*np.sin(2*np.pi*.13*t+i)) for i,f in enumerate([987.8,1046.5,1479.9]))/3*lfo(.05,2)
hiE=np.interp(t,[0,28,33,37,50,60,67,68.5,83,86.5,94,97,104,109,111.5,113,119,120],[.1,.1,.7,.5,.3,.6,1,.1,.1,.8,1,.4,.6,1,.8,.3,.9,0])
for c,ph in((0,0),(1,.5)):
    mus[:,c]=I*.15*dr+wind*city*.20+hi*hiE*.020*(.8+.2*np.sin(2*np.pi*.2*t+ph*6))
# caixinha de música (motivo próprio) — volta desafinada quando a Bia se revela
def mb(f,d=1.6):
    q=T(d);return(np.sin(2*np.pi*f*q)+.4*np.sin(2*np.pi*f*3.01*q)*np.exp(-q*6))*np.exp(-q*3)*np.minimum(q/.002,1)
mot=[659.3,784,740,493.9,659.3,587.3,466.2]
for t0,det,g,st in[(5.2,1,.05,.62),(23.9,1,.030,.6),(87.0,.97,.05,.72),(112.6,.94,.06,.85)]:
    for i,f in enumerate(mot):add(mus,mb(f*det*(1+.006*np.sin(i*2.1))),t0+i*st,g,.3*np.sin(i),.8)
# --- efeitos
for a in(.35,.8,1.25):add(fx,knock(),a,.3,0,.5)
add(fx,whoosh(.8),1.85,.16);add(fx,sting(1.9),2.62,.55,0,.6);add(fx,boom(),2.62,.8,0,.2);add(fx,static(.18),2.62,.12);add(fx,static(.22),4.32,.16)
for k in range(15):
    q=T(.06);add(fx,np.sin(2*np.pi*(2300 if k%2 else 1900)*q)*np.exp(-q*110),13.2+k*.41 if k<8 else 33.2+(k-8)*.29,.16 if k<8 else .3,.1,.5)
add(fx,static(.8)*.5,11.9,.08,.4);add(fx,boom(60,1.2),12.55,.35,0,.5)
q=T(6);bz=np.sign(np.sin(2*np.pi*60*q))*.3+np.sin(2*np.pi*120*q);add(fx,bp(bz,80,1500)[:int(2*SR)],16.4,.035)
for k in range(12):add(fx,boom(70,.35)*.6+knock(.25)[:int(.35*SR)],16.75+k*.13,.22,np.sin(k*1.7)*.7,.4)
add(fx,boom(42,3),18.5,.6,0,.4)
q=T(.12);add(fx,np.sign(np.sin(2*np.pi*1200*q))*np.exp(-q*50),35.2,.08)
for i,a in enumerate((35.3,36.6)):add(fx,bell(),a,.26,-.2,1.2)
for a in(38.2,38.85,39.5):add(fx,knock(),a,1.0,0,.6)
add(fx,sting(1.0,.75),40.02,.16,0,.6)
for k in range(8):add(fx,knock(.4)[:int(.12*SR)],46.75+k*.13,.24,.4-.05*k,.2)
add(fx,whoosh(.25,False),48.05,.22);add(fx,boom(75,.6),48.15,.35)
for a in(53.5,62.4):add(fx,static(.25),a,.10);
for a in(57.35,72.1):q=T(.05);add(fx,np.sin(2*np.pi*900*q)*np.exp(-q*80),a,.2)
q=T(5.2);add(fx,bp(rng.normal(size=len(q)),1500,6000)*.5+np.sin(2*np.pi*50*q)*.4,62.4,.022)
add(fx,creak(1.6),64.3,.10,0,.7);add(fx,whoosh(1.6),64.85,.12);add(fx,static(.3),66.35,.2);add(fx,sting(2.2,.89),66.45,.42,0,.7);add(fx,boom(),66.45,.6);add(fx,static(.6),67.5,.2);add(fx,boom(60,.7),68.1,.35)
def ring():
    q=T(.9);x=sum(np.where((q>=i*.15)&(q<i*.15+.13),np.sin(2*np.pi*f*q)+.4*np.sin(4*np.pi*f*q),0) for i,f in enumerate([880,1174.7,1318.5,880,1174.7,1318.5]));return x*.5+.5*np.sin(2*np.pi*165*q)*(np.sin(2*np.pi*24*q)>0)*(q<.8)
for a in(69.75,70.9):add(fx,ring(),a,.17,0,.25)
hb=[(38.0,46,.8),(50.4,69,.75),(83.5,94.4,.72),(97.6,104,.55)]
for a,b,s in hb:
    while a<b:add(fx,heart(),a,.42);a+=s
add(fx,whoosh(.5),86.12,.14);add(fx,boom(40,3),86.6,.6,0,.5);add(fx,boom(36,3),88.95,.55,0,.5)
add(fx,whoosh(1.3),92.4,.13);add(fx,static(.16),93.68,.18);add(fx,sting(2.6,.84),93.7,.42,0,.7);add(fx,boom(),93.7,.7)
add(fx,whoosh(2.0),95.2,.16);add(fx,static(.25),97.2,.2);add(fx,boom(45,1.5),97.4,.5)
add(fx,boom(80,.5),102.6,.5,0,.5);add(fx,whoosh(1.4),102.7,.2);add(fx,sting(.9,1.12),103.7,.3,0,.7);add(fx,boom(38,3),104.12,.75,0,.4)
add(fx,sting(2.0,.5),109.75,.4,0,.8);add(fx,boom(),109.75,.7);add(fx,static(.3),111.28,.18)
for a in(115.7,116.3,116.9):add(fx,knock(),a,1.0,0,.7)
add(fx,creak(.5),117.25,.08,.4,.5);add(fx,creak(1.5),117.8,.17,.4,.8);add(fx,whoosh(1.3),118.0,.22);add(fx,sting(.4,1),119.0,.5,0,.9);add(fx,boom(),119.02,.8)
# --- vozes
def rd(i):
    w=wave.open(f"tts/{i}.wav");x=np.frombuffer(w.readframes(-1),np.int16)/32768
    a=np.abs(x);return x/np.sqrt((x[a>.02]**2).mean())*.12
def shift(x,r):return np.interp(np.arange(0,len(x)*1.0,r),np.arange(len(x)),x)
def slow(x,r,n):y=shift(x,r);return y
for i,s in ST.items():
    x=rd(i);w=LN[i]["who"]
    if w=="NARRADOR":add(vo,bp(x,70)+.35*bp(x,70,220),s,1.12,0,.10)
    elif w=="VOZ NA PORTA":
        y=bp(x,110,2600);y=y*1.25+.35*bp(np.interp(np.arange(len(x)),np.arange(len(x))*1.0,np.roll(x,int(.021*SR))),110,1500);add(vo,y,s,1.15,0,.75)
    elif w.startswith("MÃE"):add(vo,np.tanh(bp(x,420,3300,3)*4)*.42,s,1.0,.12,.05)
    elif i=="e1":
        add(vo,x,s,.95,.15,.5)
        # camada grave com a mesma duração (reamostra por grãos)
        g=2400;h=g//2;win=np.hanning(g);low=np.zeros(len(x)+g)
        for k in range(0,len(x)-g,h):
            src=x[k:k+g];low[k:k+g]+=np.interp(np.arange(g)*.66,np.arange(g),src)*win
        add(vo,low[:len(x)],s,.85,-.1,.6)
    else:add(vo,bp(x,120),s,1.0,{'BIA':.14}.get(w,-.08),.14)
# sussurros invertidos
for i,a in(("m2",31.3),("t2",90.2),("n6",109.9),("m1",113.0)):
    x=rd(i)[::-1];add(fx,bp(x*.3+rng.normal(size=len(x))*np.abs(x)*1.6,700,6000),a,.16,-.7,.9)
# reverb
ln=int(2.3*SR);tt=np.arange(ln)/SR
for c in(0,1):
    ir=rng.normal(size=ln)*np.exp(-tt*3.1);ir=bp(ir,160,5200);ir/=np.sqrt((ir**2).sum());wet[:,c]=fftconvolve(wet[:,c],ir)[:N]
# ducking
lev=bp(np.abs(vo).max(1),None,4,1);dk=(1-.5*np.clip(lev/.05,0,1))[:,None]
np.save('stem_vo.npy',vo.astype(np.float32));np.save('stem_bg.npy',((mus+fx*.8)*dk).astype(np.float32))
m=vo*1.25+mus*dk+fx*.8*(.55+.45*dk)+wet*.42
# silêncio dramático antes de "Quem é Bia?"
m*=np.interp(t,[0,119.45,119.6,120],[1,1,0,0])[:,None]
m=np.tanh(m*1.25)*.86
w=wave.open("mix.wav","wb");w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(m,-1,1)*32767).astype(np.int16).tobytes());w.close()
for a,b in[(0,4.6),(4.6,19.4),(19.4,37),(37,60),(60,83),(83,104),(104,120)]:
    v=np.sqrt((vo[int(a*SR):int(b*SR)]**2).mean());g=np.sqrt((((mus*dk+fx*.8))[int(a*SR):int(b*SR)]**2).mean());print(a,b,'voz/fundo dB',round(20*np.log10(v*1.25/g),1))
