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
kx=[0,2.2,5,8.2,13,20,23,26,30.4,34,37,42.8,46.2,50.4,60,61,65,70.2,78,84,86,87,88.8,89,92.8,96,101,103,110,113,116,118.3,119.4,119.6,120];kv=[1,1,.8,.6,.8,.9,1,1.1,.9,.6,.45,.7,.6,.35,.45,.7,.6,.7,1,1.1,.4,1.1,1,.3,.3,.22,.5,.6,.5,.35,.7,1.1,1,0,0]
I=np.interp(t,kx,kv)
dr=sum(a*np.sin(2*np.pi*f*t+p+.6*np.sin(2*np.pi*.07*t+p)) for f,a,p in[(41.2,1,0),(41.5,.8,1),(61.7,.5,2),(82.4,.35,3),(87.3,.22,4),(123.5,.10,1)])
dr=np.tanh(dr*.8)*(.75+.25*lfo(.11,0));nz=rng.normal(size=N);wind=bp(nz,180,900)*(.35+.65*lfo(.09,1)*lfo(.23,2))
city=np.interp(t,[0,5.1,5.3,8,8.3,46,46.4,88.8,89,92.8,93.2,120],[.2,.2,1,1,.2,.2,1,1,1,1,.18,.18])
hi=sum(np.sin(2*np.pi*f*t+3*np.sin(2*np.pi*.13*t+i)) for i,f in enumerate([987.8,1046.5,1479.9]))/3*lfo(.05,2)
hiE=np.interp(t,[0,5,8,13,22,26,34,40,46,50,60,64,70,84,88.8,89.2,99,103,110,113,118,119.4,120],[1,.4,.6,.6,.8,1,.4,.5,.3,.2,.4,.8,.5,1.1,1,.1,.2,.7,.4,.3,1,1,0])
for c,ph in((0,0),(1,.5)):
    mus[:,c]=I*.15*dr+wind*city*.20+hi*hiE*.020*(.8+.2*np.sin(2*np.pi*.2*t+ph*6))
# caixinha de música (motivo próprio) — volta desafinada quando a Bia se revela
def mb(f,d=1.6):
    q=T(d);return(np.sin(2*np.pi*f*q)+.4*np.sin(2*np.pi*f*3.01*q)*np.exp(-q*6))*np.exp(-q*3)*np.minimum(q/.002,1)
mot=[659.3,784,740,493.9,659.3,587.3,466.2]
for t0,det,g,st in[(5.4,.94,.05,.42),(65.6,.9,.05,.6),(97.0,1,.05,.7),(107.0,.97,.022,.6)]:
    for i,f in enumerate(mot):add(mus,mb(f*det*(1+.006*np.sin(i*2.1))),t0+i*st,g,.3*np.sin(i),.8)
# --- efeitos
def step(g=1):return (knock(.8)*.5+boom(85,.5)*.5)*g
def hb(a,b,s,g=.42):
    while a<b:add(fx,heart(),a,g);a+=s
def ring():
    q=T(.9);x=sum(np.where((q>=i*.15)&(q<i*.15+.13),np.sin(2*np.pi*f*q)+.4*np.sin(4*np.pi*f*q),0) for i,f in enumerate([880,1174.7,1318.5,880,1174.7,1318.5]));return x*.5+.5*np.sin(2*np.pi*165*q)*(np.sin(2*np.pi*24*q)>0)*(q<.8)
def lampon():
    q=T(.8);return knock(.5)[:len(q)//2].tolist()
add(fx,boom(),0,.55);add(fx,sting(1.6,.84),0,.16,0,.6);add(fx,boom(50,2),2.3,.5);add(fx,boom(38,3),5.15,.6,0,.5);add(fx,boom(44,2),6.1,.4,0,.5)
add(fx,creak(1.7),8.3,.17,-.2,.7)
for a in(10.2,11.1,12.0,12.5):add(fx,step(),a,.28,0,.5)
add(fx,static(.18),15.58,.16);add(fx,sting(1.6,.89),15.62,.2,0,.7);add(fx,boom(50,2),15.62,.5);hb(13.4,22.6,.72)
add(fx,static(.2),22.7,.2);add(fx,sting(1.6,1),22.74,.42,0,.7);add(fx,boom(),22.74,.65)
a=23.55
while a<33.0:add(fx,step(),a,.33 if a<26.2 else .28,.2*np.sin(a*9),.5);a+=.242
for a in(26.7,27.4,28.0):add(fx,static(.12),a,.06)
add(fx,boom(42,2.4),28.62,.55,0,.5)
for k in range(5):add(fx,boom(55,1.2),30.4+k*.75,.42,0,.6);add(fx,static(.07),30.4+k*.75,.12)
for a in(34.1,35.4,36.4):add(fx,ring(),a,.17,0,.25)
hb(37.2,46,.62,.34)
add(fx,static(.45)*1.2,40.95,.26);add(fx,static(.15),42.1,.1)
for k in range(3):add(fx,boom(55,1),42.8+k*1.1,.35,0,.5)
add(fx,creak(.7),46.2,.14,-.4,.5)
a=46.6
while a<49.7:add(fx,step(),a,.2,-.2,.25);a+=.262
q=T(4);add(fx,bp(rng.normal(size=len(q)),300,1400)*np.sin(np.pi*q/4)**2,50.6,.06,.4)
add(fx,static(.25),60.5,.14);hb(61.2,65,.6,.45);add(fx,boom(40,3),62.0,.45,0,.5);add(fx,bell(),63.9,.3,-.2,1.2)
add(fx,knock(1.4)+boom(60,.5),65.05,1.0,-.3,.9);add(fx,boom(),65.05,.6,0,.5)
add(fx,sting(1.8,.6),68.2,.14,0,.8)
for i,a in enumerate((70.9,71.7,72.5,73.3)):
    q=T(1.6);bz=np.sin(2*np.pi*120*q)+.5*np.sign(np.sin(2*np.pi*60*q));add(fx,knock(1)[:int(.3*SR)],a,.4,[-.5,.5,-.4,.4][i],.7);add(fx,bp(bz,80,1800)*np.exp(-q*2),a,.06);add(fx,boom(46,1.6),a+.1,.42,0,.4)
for k in range(17):add(fx,step(),74+k*.6,.2+.02*k,0,.7)
add(fx,whoosh(3.5),81.0,.2);hb(78,85,.5,.4);add(fx,boom(36,3),84.0,.5,0,.4)
add(fx,static(.2),87.15,.22);add(fx,sting(1.7,.84),87.2,.5,0,.8);add(fx,boom(),87.2,.8);add(fx,static(.2),88.65,.2)
def tick(k,hi=1):
    q=T(.06);return np.sin(2*np.pi*(2300 if k%2 else 1900)*q)*np.exp(-q*110)
for k in range(8):add(fx,tick(k),89.3+k*.5,.18,.1,.6)
for k in range(10):add(fx,tick(k),96.5+k*.5,.16,.1,.4)
q=T(.12);add(fx,np.sign(np.sin(2*np.pi*1200*q))*np.exp(-q*50),101,.08);add(fx,bell(),101.1,.28,-.2,1.2)
for a in(103,103.65,104.3):add(fx,knock(),a,1.0,0,.6)
add(fx,sting(.9,.75),104.55,.12,0,.6);hb(105.7,118,.8,.34)
for a in(113.5,114.1,114.7):add(fx,step(),a,.2,0,.4)
add(fx,creak(.5),115.45,.10,.3,.5);add(fx,creak(1.5),116.3,.18,.2,.8);add(fx,whoosh(1.2),117.15,.2)
add(fx,static(.18),118.35,.25);add(fx,sting(1.2,1),118.36,.55,0,.9);add(fx,boom(),118.36,.85);add(fx,static(.2),119.28,.2)
# --- vozes
def rd(i):
    w=wave.open(f"tts/{i}.wav");x=np.frombuffer(w.readframes(-1),np.int16)/32768
    a=np.abs(x);return x/np.sqrt((x[a>.02]**2).mean())*.12
def shift(x,r):return np.interp(np.arange(0,len(x)*1.0,r),np.arange(len(x)),x)
def slow(x,r,n):y=shift(x,r);return y
for i,s in ST.items():
    x=rd(i);w=LN[i]["who"]
    if w=="NARRADOR":add(vo,bp(x,70)+.35*bp(x,70,220),s,1.12,0,.10)
    elif w=="MÃE?":add(vo,bp(x,90),s,1.05,-.1,.4)
    elif w=="MÃE":add(vo,bp(x,90),s,1.0,.05,.12)
    elif w=="VOZ NA PORTA":
        y=bp(x,110,2600);y=y*1.25+.35*bp(np.interp(np.arange(len(x)),np.arange(len(x))*1.0,np.roll(x,int(.021*SR))),110,1500);add(vo,y,s,1.15,0,.75)
    elif w.startswith("MÃE ("):add(vo,np.tanh(bp(x,420,3300,3)*4)*.42,s,1.0,.12,.05)
    elif i in("e1","e2"):
        add(vo,x,s,.95,.15,.5)
        # camada grave com a mesma duração (reamostra por grãos)
        g=2400;h=g//2;win=np.hanning(g);low=np.zeros(len(x)+g)
        for k in range(0,len(x)-g,h):
            src=x[k:k+g];low[k:k+g]+=np.interp(np.arange(g)*.66,np.arange(g),src)*win
        add(vo,low[:len(x)],s,.85,-.1,.6)
    else:add(vo,bp(x,120),s,1.0,{'BIA':.14}.get(w,-.08),.14)
# sussurros invertidos
for i,a in(("m1",28.6),("e2",53.2),("n5",82.0),("k2",101.8)):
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
