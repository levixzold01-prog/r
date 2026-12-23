"""Trilha e efeitos sonoros sintetizados (originais) + mixagem com a voz."""
import numpy as np,os; from scipy.io import wavfile; from scipy.signal import butter,sosfilt,fftconvolve
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/'); SR=48000; N=30*SR; rng=np.random.default_rng(1)
mus=np.zeros((N+SR*4,2)); fx=np.zeros((N+SR*4,2)); send=np.zeros((N+SR*4,2))
def filt(x,f,k='low',o=2): return sosfilt(butter(o,np.array(f)/(SR/2),k,output='sos'),x)
def put(b,t,x,g=1.,pan=0.,rv=0.):
    i=int(t*SR); 
    if i>=len(b): return
    x=x[:len(b)-i]; st=np.stack([x*np.sqrt((1-pan)/2),x*np.sqrt((1+pan)/2)],1)*g*1.2; b[i:i+len(x)]+=st; send[i:i+len(x)]+=st*rv
T=lambda d:np.arange(int(d*SR))/SR
hz=lambda m:440*2**((m-69)/12)
def piano(m,d=1.6): t=T(d); f=hz(m); return sum(np.sin(2*np.pi*f*k*t*(1+.0003*k*k))*np.exp(-t*(1.8+1.1*k))/k**1.5 for k in range(1,7))*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.05)
def pluck(m,d=.5): t=T(d); f=hz(m); return (np.sin(2*np.pi*f*t)+.5*np.sin(4*np.pi*f*t)*np.exp(-t*9)+.25*np.sin(8*np.pi*f*t)*np.exp(-t*18))*np.exp(-t*7)*np.minimum(1,t/.003)
def pad(m,d): 
    t=T(d); f=hz(m); x=sum(2*((f*c*t+p)%1)-1 for c,p in((1,.1),(1.004,.4),(.996,.7))); return filt(x,1100)*np.minimum(1,t/.35)*np.minimum(1,(d-t)/.35)*.25
def bass(m,d): t=T(d); f=hz(m); return np.tanh(1.6*np.sin(2*np.pi*f*t)+.4*np.sin(4*np.pi*f*t))*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.04)*np.exp(-t*1.3)
def kick(): t=T(.32); return np.sin(2*np.pi*(48*t+ (150-48)/28*(1-np.exp(-28*t))))*np.exp(-t*11)
def clap(): t=T(.22); return filt(rng.normal(0,1,len(t)),[900,5200],'band')*(np.exp(-t*24)+.6*np.exp(-np.abs(t-.012)*300))
def hat(d=.05): t=T(d); return filt(rng.normal(0,1,len(t)),7500,'high')*np.exp(-t*70)
def whoosh(d=.7,lo=300,hi=4500,rev=False):
    t=T(d); n=rng.normal(0,1,len(t)); e=np.sin(np.pi*(t/d))**2; k=8; out=np.zeros(len(t))
    for i in range(k): c=lo*(hi/lo)**(i/(k-1)); w=np.exp(-((t/d*(k-1)-i)/1.3)**2); out+=filt(n,[c*.7,min(c*1.4,20000)],'band')*w
    out*=e; return out[::-1] if rev else out
def popf(f=500,d=.12): t=T(d); return np.sin(2*np.pi*(f*t+f*3*t*t))*np.exp(-t*28)*np.minimum(1,t/.002)
def bell(m,d=1.2): t=T(d); f=hz(m); return (np.sin(2*np.pi*f*t)+.45*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*6)+.2*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*12))*np.exp(-t*4.2)*np.minimum(1,t/.002)
def riser(d): t=T(d); return (filt(rng.normal(0,1,len(t)),2500,'high')*.35+np.sin(2*np.pi*(180*t+520*t**2/d/2))*.35)*(t/d)**2.4
def boom(): t=T(1.4); return (np.sin(2*np.pi*(38*t+60/9*(1-np.exp(-9*t))))*np.exp(-t*3)+filt(rng.normal(0,1,len(t)),500)*np.exp(-t*7)*.7)
def boing(): t=T(.3); return np.sin(2*np.pi*(240*t+700*t*t))*np.exp(-t*8)*.8*np.minimum(1,t/.004)
# --- música: 0-5 melancólica, 5-10 mágica, 10-30 animada (120 bpm) ---
for t,ns in((.1,(57,64,72)),(1.3,(76,)),(1.9,(74,)),(2.5,(53,60,69)),(3.6,(72,)),(4.1,(71,))):
    for m in ns: put(mus,t,piano(m,2.4),.16,(m-64)/40,.5)
for m in(45,52,57): put(mus,0,pad(m,2.6),.16,(m-52)/20,.3)
for m in(41,53,57): put(mus,2.5,pad(m,2.5),.16,(m-52)/20,.3)
CH=[(48,(60,64,67,71)),(55,(59,62,67,74)),(57,(60,64,69,72)),(53,(60,65,69,72))]
for i in range(2):
    b,ns=CH[(3,1)[i]]; t=5+i*2.5
    for m in ns: put(mus,t,pad(m,2.6),.17,(m-66)/14,.4)
    put(mus,t,bass(b-12,2.4),.16)
    for j in range(10): put(mus,t+j*.25,pluck(ns[(j*3)%4]+12),.10,np.sin(j*1.7)*.6,.5)
for bar in range(9):
    t=10+bar*2; b,ns=CH[bar%4]; last=t>=28
    for m in ns: put(mus,t,pad(m,2.1),.13,(m-66)/14,.3)
    for j,q in enumerate((0,.75,1.,1.5)): put(mus,t+q,bass(b-12 if j!=2 else b,.42),.24)
    for j in range(16 if not last else 4):
        if j%4!=3: put(mus,t+j*.125,pluck(ns[(j*3+bar)%4]+12,.35),.075,np.sin(j)*.7,.35)
    mel=[(0,76),(.5,79),(1,81),(1.5,79)] if bar%2==0 else [(0,74),(.75,76),(1.25,72)]
    if bar>=2 and not last:
        for q,m in mel: put(mus,t+q,bell(m,.8),.055,.2,.5)
    if last:
        for m in(60,64,67,72,76): put(mus,28,piano(m,2.),.12,0,.5)
        put(mus,28,boom(),.3); continue
    soft=.55 if t in(20,) else 1
    for j in range(4): put(mus,t+j*.5,kick(),.42*soft)
    for q in(.5,1.5): put(mus,t+q,clap(),.16*soft,.05,.15)
    for j in range(8): put(mus,t+j*.25+(.125 if j%2 else .0),hat(),.075*soft,.25)
# --- efeitos, casados com a animação ---
for t in(.95,1.25,1.55,1.85): put(fx,t,whoosh(.22,300,900),.06)
put(fx,2.3,popf(300),.25); [put(fx,t,popf(900,.05),.10) for t in(2.6,2.9)]
s=T(.8); put(fx,3.55,filt(rng.normal(0,1,len(s)),[350,1700],'band')*np.sin(np.pi*s/.8)**2*np.linspace(1.2,.5,len(s)),.16,0,.1)  # suspiro
put(fx,3.95,riser(1.05),.42,0,.3); put(fx,4.95,boom(),.55,0,.4); put(fx,4.9,whoosh(1.3,4500,250),.38,0,.3)
for i in range(11): put(fx,5.35+i*.11,popf(420+55*i),.20,(-1)**i*.6,.3)
for i in range(14): put(fx,5.1+i*.09,bell(84+[0,4,7,11,12,16,19][i%7],.7),.045,np.sin(i*2)*.8,.7)
for t in(6.5,6.9): put(fx,t,bell(88),.12,.3,.5)
put(fx,8.85,popf(700),.35,.4,.3); put(fx,8.87,bell(83),.13,.4,.5)
put(fx,9.75,whoosh(.55),.45); put(fx,10.45,boing(),.10)
for i in range(4): put(fx,10.5+i*.45,whoosh(.4,500,2600),.15,.4,.2)
for i in range(6): put(fx,10.78+i*.27,popf(520+70*i),.17,.5-.15*i,.2)
for i in range(7): put(fx,10.78+.09*i,popf(800+60*i,.08),.10,(-1)**i*.5,.2)
put(fx,13.05,whoosh(.55),.45)
for i in range(16): put(fx,13.57+i*.17,popf(560+[0,140,260,90][i%4],.09),.12,.5*np.sin(i),.2)
put(fx,16.15,whoosh(.55),.45)
for i,t in enumerate((16.95,17.62,18.29,18.96)):
    put(fx,t,boing(),.20,-.3+.2*i,.1); put(fx,t+.42,kick(),.35); put(fx,t-.35,whoosh(.35,200,1800),.18); put(fx,t+.42,bell(79+[0,4,7,12][i],.9),.17,-.2+.15*i,.4); put(fx,t+.48,bell(91+[0,4,7,12][i],.6),.08,.2,.4)
put(fx,19.2,riser(.8),.28,0,.2); put(fx,19.95,boom(),.35,0,.3)
put(fx,20.55,bell(88,1.4),.24,-.1,.5); put(fx,20.68,bell(93,1.6),.24,.1,.5)
put(fx,21.33,whoosh(.4,400,3500),.28); put(fx,21.45,popf(260,.2),.5,0,.3); put(fx,21.95,kick(),.4)
for t,p in((22.75,-.5),(23.2,.5)): put(fx,t,popf(260,.2),.45,p,.3); put(fx,t,whoosh(.4,900,6000),.18,p)
for t in(23.0,23.45): put(fx,t,kick(),.25)
put(fx,24.75,whoosh(.55),.42); put(fx,26.0,popf(420,.16),.5,0,.3); put(fx,26.03,bell(84),.15,0,.5)
for i in range(3): put(fx,26.85+i*.5,popf(650,.07),.14,-.3,.1)
put(fx,28.0,popf(260,.2),.4,0,.3); put(fx,28.8,bell(96,1.),.18,.2,.6)
# reverb
t=T(1.8); ir=np.stack([filt(rng.normal(0,1,len(t)),5000)*np.exp(-t*3.4) for _ in(0,1)],1); ir/=np.sqrt((ir**2).sum(0)); wet=np.stack([fftconvolve(send[:,c],ir[:,c])[:len(send)] for c in(0,1)],1)
v=wavfile.read(A+'voz.wav')[1].astype(float); v=filt(v,85,'high'); v=np.tanh(v/np.abs(v).max()*1.7)*.62
env=filt(np.abs(v),7)*3.2; duck=1-.52*np.clip(env/.45,0,1)
x=(mus[:N]*.80+wet[:N]*.40)*duck[:,None]+fx[:N]*.75*(1-.35*np.clip(env/.45,0,1))[:,None]+v[:,None]*1.0
f=np.ones(N); f[-int(.6*SR):]=np.linspace(1,0,int(.6*SR))**1.5; x=np.tanh(x*f[:,None]*.95); x/=np.abs(x).max()/.93; wavfile.write(A+'mix.wav',SR,(x*32767).astype(np.int16)); print('ok',np.sqrt((x**2).mean()))
