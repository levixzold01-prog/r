"""Trilha e efeitos originais, 100% sintetizados (120 BPM, la menor)."""
import sys,wave
import numpy as np
MUSICA=False  # True = trilha + efeitos; False = só efeitos
SR=48000;D=60;N=SR*D;rng=np.random.default_rng(7)
mus=np.zeros((N,2));fx=np.zeros((N,2));duck=np.ones(N)
def T(d):return np.arange(int(d*SR))/SR
def put(b,x,t,v=1,pan=0):
    i=int(t*SR);x=x[:max(0,N-i)];b[i:i+len(x),0]+=x*v*(1-max(0,pan));b[i:i+len(x),1]+=x*v*(1+min(0,pan))
def filt(x,lo=0,hi=24000):
    n=len(x)+2048;X=np.fft.rfft(x,n);f=np.fft.rfftfreq(n,1/SR)
    X*=1/(1+(f/hi)**4)
    if lo:X*=1-1/(1+(f/lo)**4)
    return np.fft.irfft(X,n)[:len(x)]
def hz(m):return 440*2**((m-69)/12)
def env(t,a,d):return np.minimum(1,t/a)*np.exp(-t/d)
def saw(f,t,det=(0,)):return sum(2*((f*2**(c/1200)*t+rng.random())%1)-1 for c in det)/len(det)
def noise(d):return rng.standard_normal(int(d*SR))
def fade(x,d=.02):
    n=int(d*SR);x=x.copy();x[-n:]*=np.linspace(1,0,n);return x
# --- instrumentos
t=T(.35);kick=np.sin(2*np.pi*(46*t+22*(1-np.exp(-t*32))/1.6))*np.exp(-t*9);kick[:200]+=filt(noise(.05),1500)[:200]*.25
t=T(.28);clap=filt(noise(.28),900,7000)*(np.exp(-t*20)+.6*np.exp(-((t-.012)%.013)*300)*(t<.04));clap/=abs(clap).max()
hat=filt(noise(.06),7500)*np.exp(-T(.06)*70);hat/=abs(hat).max()
ohat=filt(noise(.2),7000)*np.exp(-T(.2)*16);ohat/=abs(ohat).max()
CH=[(57,[69,72,76]),(53,[65,69,72]),(48,[67,72,76]),(55,[67,71,74])]
def pluck(m,d=.4,b=3200):t=T(d);return fade(filt(saw(hz(m),t,(-7,7)),150,b)*env(t,.003,.12))
def bass(m,d=.23):t=T(d);return fade(filt(saw(hz(m),t),0,520)*env(t,.004,.2)+.6*np.sin(2*np.pi*hz(m)*t)*env(t,.004,.22))
def pad(ms,d,b):
    t=T(d);e=np.minimum(1,np.minimum(t/.4,(d-t)/.3));return [filt(sum(saw(hz(m),t,(-11,-3,5,12)) for m in ms),120,b)*e for _ in(0,1)]
bank={}
def P(f,*a):
    k=(f.__name__,)+a
    if k not in bank:bank[k]=f(*a)
    return bank[k]
ARP=[0,1,2,1,0,2,1,2]
for bar in range(30):
    t0=bar*2;r,c=CH[bar%4];s=t0
    full=14<=s<32 or 44.9<s+1<58 and s>=46 or s==44
    dark=s<10;brk=32<=s<36;build=36<=s<42
    pl,prr=pad([r]+[m-12 for m in c],2.25,500 if dark else 900 if brk or s in(42,) else 2000)
    v=.035 if dark else .05
    put(mus,pl,t0,v,-.6);put(mus,prr,t0,v,.6)
    if s>=58:continue
    for b in range(4):
        tb=t0+b*.5
        k=(full and tb>=45 or full and s<44) or build
        if dark and b in(0,):put(mus,kick,tb,.4);put(mus,kick,tb+.25,.25)
        if k:
            put(mus,kick,tb,.62);i=int(tb*SR);n=int(.28*SR);duck[i:i+n]=np.minimum(duck[i:i+n],np.linspace(.35,1,n))
            if b%2 and not(build and s<38):put(mus,clap,tb,.26)
            put(mus,ohat,tb+.25,.1,.2)
            for q in range(4):put(mus,hat,tb+q*.125,.07 if q%2 else .1,-.3)
            for q in(1,2,3):put(mus,P(bass,r-24+(12 if q==3 else 0)),tb+q*.125,.2)
        for q in range(2 if not k else 4):
            st=.5/(2 if not k else 4);idx=ARP[(b*4+q*(1 if k else 2))%8];oc=12 if k and q==3 else 0
            if s>=10 and not s==42:put(mus,P(pluck,c[idx]+oc,.4,3800 if k else 1500),tb+q*st,.11 if k else .09,.5*(-1)**q)
# melodia nos drops
MEL=[(0,76),(.75,74),(1.5,72),(2,72),(2.75,74),(3.5,76),(4,79),(4.75,76),(5.5,74),(6,74),(6.75,71),(7.5,74)]
for base in(14,22,46,50):
    for o,m in MEL:
        if base+o<(32 if base<40 else 57.5):
            t=T(.5);put(mus,fade(filt(saw(hz(m),t,(-8,0,8))+.5*saw(hz(m+12),t),200,4500)*env(t,.006,.25)),base+o,.1);put(mus,P(pluck,m,.4,2000),base+o+.375,.05,.7)
mus*=np.where(duck<1,duck,1)[:,None]*.35+.65*duck[:,None]**.5
# eco
for d,g in((.375,.16),(.75,.07)):n=int(d*SR);w=np.zeros_like(mus);w[n:]=mus[:-n,::-1];mus+=w*g*(np.arange(N)/SR>10)[:,None]
# --- efeitos
def whoosh(at,d=.5,v=.3):
    t=T(d);x=noise(d);x=filt(x,300,2500)*np.sin(np.pi*t/d)**3;put(fx,x/abs(x).max(),at-d*.6,v)
def boom(at,v=.6):
    t=T(1.3);x=np.sin(2*np.pi*(34*t+14*(1-np.exp(-t*12))))*np.exp(-t*3.2)+filt(noise(1.3),0,900)*np.exp(-t*8)*.5;put(fx,x,at,v)
def riser(a,b,v=.22):
    d=b-a;t=T(d);x=filt(noise(d),2000)*(t/d)**2.5+.35*np.sin(2*np.pi*(200*t+500*t*t/d))*(t/d)**2;put(fx,fade(x/abs(x).max()),a,v)
def bell(at,ms,v=.2,gap=.07):
    for i,m in enumerate(ms):
        t=T(1.2);f=hz(m);put(fx,(np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*2.76*f*t)*np.exp(-t*9)+.25*np.sin(4*np.pi*f*t))*env(t,.002,.3),at+i*gap,v,(-1)**i*.3)
def click(at,v=.2):put(fx,filt(noise(.03),1200,6000)*np.exp(-T(.03)*180),at,v)
def cash(at,v=.2):click(at,v*1.3);bell(at+.03,[88,93],v,.08)
def err(at):
    for o in(0,.16):t=T(.13);put(fx,fade(filt(np.sign(np.sin(2*np.pi*155*t))+np.sign(np.sin(2*np.pi*164*t)),0,1800)),at+o,.13)
    boom(at,.4)
for a in(2.5,5.25,7.75):err(a)
for a,b in((0,2.4),(3.6,5.1),(42.6,44.3)):
    u=a
    while u<b:click(u,.1+.12*rng.random());u+=.07+.12*rng.random()
t=T(.8);put(fx,np.sin(2*np.pi*(300*t-170*t*t))*np.exp(-t*4),9.05,.2)
for a in(10,22,33):whoosh(a)
whoosh(10.75,.6,.15);click(11.25,.6);whoosh(11.9,.7,.4)
for a in(12,12.5,14.5,57.75):boom(a,.45)
boom(13,.8);riser(13,14);boom(14,.7);bell(15,[81,88],.09)
for i in range(4):bell(16+i*.5,[76+[0,3,5,8][i]],.13)
bell(19,[81,84,88],.12);riser(26,28);click(28,.9);boom(28,.5);riser(28.1,29,.15)
bell(29.35,[69,76,81,85,88],.17);boom(29.35,.5);bell(30.4,[88],.1)
for i in range(1,30):
    y=i/30;p=(y/4)**(1/3) if y<.5 else 1-(2*(1-y))**(1/3)/2;click(33.5+2.2*p,.22)
for i in range(6):whoosh(36+i,.3,.2);click(36+i,.4)
riser(39,42,.25);boom(42,.55);riser(44,45,.12)
boom(45,.85);bell(45.05,[81,85,88,93],.15)
for a in(45,46.5,47.5,48.25,49,49.5,50,50.5):cash(a,.17)
riser(50,51);boom(51,.7)
for i in range(9,42):cash(51+5.4*((i-8)/33)**(1/1.25),.055)
boom(56.4,.7);bell(56.4,[69,76,81,88,93],.15);whoosh(57.5);bell(58.05,[81,88],.12);click(58,.4)
x=mus*.9*MUSICA+fx;x=np.tanh(x*1.15);x/=abs(x).max()/.9;n=int(.7*SR);x[-n:]*=np.linspace(1,0,n)[:,None]
w=wave.open(sys.argv[1],'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
