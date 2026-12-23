import numpy as np,wave
from scipy.signal import butter,sosfilt,fftconvolve
SR=48000;B=.4;NB=54;N=int((NB*B+.0)*SR);rng=np.random.default_rng(3)
mix=np.zeros(N+SR*3);wet=np.zeros(N+SR*3);kick=np.ones(N+SR*3)
T=lambda d:np.arange(int(d*SR))/SR
def f(x,lo=None,hi=None,o=2):
    if lo:x=sosfilt(butter(o,lo,'hp',fs=SR,output='sos'),x)
    if hi:x=sosfilt(butter(o,hi,'lp',fs=SR,output='sos'),x)
    return x
def add(x,b,g=1,r=0,duck=False):
    i=int(b*B*SR);n=min(len(x),len(mix)-i)
    if n<=0:return
    y=x[:n]*g
    if duck:y=y*kick[i:i+n]
    mix[i:i+n]+=y;wet[i:i+n]+=y*r
def cow(hz,d=.42):
    t=T(d);s=np.sign(np.sin(2*np.pi*hz*t))*.6+np.sign(np.sin(2*np.pi*hz*1.504*t))*.5
    return np.tanh(f(s,350,5200)*np.exp(-t*8.5)*2.2)*np.minimum(t/.002,1)
def k808(hz,d):
    t=T(d);p=hz*t+ (150-hz)*(1-np.exp(-t*34))/34;e=np.minimum(t/.002,1)*np.exp(-t*2.0)*np.clip((d-t)/.02,0,1);return np.tanh(np.sin(2*np.pi*p)*e*4.2)*.8
def kik():
    t=T(.28);return np.tanh(3*np.sin(2*np.pi*(48*t+170*(1-np.exp(-t*42))/42))*np.exp(-t*11))
def clap():
    t=T(.3);n=f(rng.normal(size=len(t)),900,7500);e=sum(np.where(t>=a,np.exp(-(t-a)*(120 if a<.02 else 17)),0) for a in(0,.01,.021));return np.tanh(n*e*.9)
def hat(d=.05):
    t=T(d);return f(rng.normal(size=len(t)),7500)*np.exp(-t*(3.2/d))
n={k:v for k,v in zip("C D Eb E F G Ab A Bb B".split(),[261.6,293.7,311.1,329.6,349.2,392,415.3,440,466.2,493.9])}
# riff original em fá menor (semicolcheia = .25 tempo): 8 tempos
R=[(0,'F',2),(.75,'F',2),(1.5,'Ab',2),(2,'G',2),(2.75,'F',2),(3.5,'C',2),(4,'Eb',2),(4.75,'Eb',2),(5.5,'F',2),(6,'C',2),(6.5,'Bb',1),(7,'Ab',1),(7.5,'G',1)]
bs=[(0,43.65),(1.5,43.65),(3,51.9),(4,38.9),(5.5,38.9),(6.5,49)]
D=16
for bar in range(4):
    o=D+bar*8
    for b in(0,1.5,2.5,4,5.5,6.75):
        i=int((o+b)*B*SR);m=int(.2*SR);kick[i:i+m]=np.minimum(kick[i:i+m],np.linspace(.18,1,m))
# intro
t=T(16*B);pad=sum(np.sin(2*np.pi*h*t+k)+.4*np.sin(2*np.pi*h*2.003*t) for k,h in enumerate((87.3,130.8,207.6,174.6)))
add(f(np.tanh(pad*.3),60,900)*np.minimum(t/1.5,1),0,.20,.4);add(f(rng.normal(size=len(t)),2000,6000)*(.4+.6*(rng.random(len(t))>.9993)),0,.006)
for o in(0,8):
    for b,k,oc in R:
        if o+b<15.4:add(f(cow(n[k]*oc/2,.6),None,700+o*130),o+b,.34,.8)
for b in(0,4,8,12):add(np.concatenate([k808(43.65,1.4)]),b,.5,.3)
for b in range(12,15):add(clap(),b,.22+.05*(b-12),.4)
for q in range(12):add(clap(),14+q/8,.08+.025*q,.2)
q=T(4*B);r=f(rng.normal(size=len(q)),600,9000)*(q/q[-1])**2.4;r[int(3.62*B*SR):]=0;add(r,12,.32,.3)
q=T(3.6*B);add(np.sin(2*np.pi*np.cumsum(180*2**(q/q[-1]*2.6))/SR)*(q/q[-1])**2,12,.10,.3)
# drop
def imp(b,g=.8):
    t=T(1.8);add(np.tanh(3*np.sin(2*np.pi*(36*t+60*(1-np.exp(-t*8))/8))*np.exp(-t*2.2))+f(rng.normal(size=len(t)),2500)*np.exp(-t*4)*.35,b,g,.5)
imp(D,.75)
for bar in range(4):
    o=D+bar*8
    for b,k,oc in R:
        add(cow(n[k]*oc),o+b,.42,.18,True)
        if bar>1:add(cow(n[k]*oc*2,.25),o+b,.12,.25,True)
        if bar%2 and b in(2,6):add(cow(n[k]*oc,.2),o+b+.25,.25,.2,True)
    for i,(b,h) in enumerate(bs):add(k808(h,(([x for x,_ in bs]+[8])[i+1]-b)*B),o+b,.62)
    for b in(0,1.5,2.5,4,5.5,6.75):add(kik(),o+b,.72)
    for b in(1,3,5,7):add(clap(),o+b,.5,.25)
    for i in range(32):add(hat(.11 if i%8==6 else .045),o+i/4,.17 if i%2 else .26)
    for i in range(6):add(hat(.03),o+7.5+i/12,.2)
    if bar==2:imp(o,.45)
q=T(2*B);add(f(rng.normal(size=len(q)),800,9000)*(q/q[-1])**2.5,46,.22,.2)
# final
imp(48,.9);add(k808(43.65,2.2),48,.6,.2)
for b,k,oc in R[:6]:add(f(cow(n[k]*oc/2,.6),None,1500),48+b,.30,.9)
ln=int(1.9*SR);tt=np.arange(ln)/SR;ir=f(rng.normal(size=ln)*np.exp(-tt*3.6),250,6000);ir/=np.sqrt((ir**2).sum())
m=(mix+fftconvolve(wet,ir)[:len(mix)]*.5)[:N];m=np.tanh(m*1.15)*.9
t=np.arange(N)/SR;m*=np.interp(t,[0,.02,N/SR-1.0,N/SR],[0,1,1,0])
w=wave.open('beat.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);d=(np.stack([m,np.roll(m,int(.0004*SR))],1)*32767).astype(np.int16);w.writeframes(d.tobytes());w.close();print(N/SR)
