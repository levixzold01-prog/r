import cv2,numpy as np,subprocess,sys
from multiprocessing import Pool
W,H,FB=1080,1920,12
# fonte, inicio, tempos, velocidades(ini,fim), cx[], cy, zoom, modo
S=[('c2',52.7,4,(1,1),[.66,.67],.5,1.0,'i'),('c4',12.75,4,(1,.8),[.47,.46],.62,1.12,'i'),('c4',18.75,4,(.95,.95),[.56,.56,.5,.51],.5,1.0,'i'),('c1',3.55,4,(1.1,.8),[.5,.5],.5,1.0,'i'),
('c4',0.02,4,(1.6,.75),[.48,.5,.51],.5,1.02,'d'),('c1',26.5,4,(2.1,.8),[.46,.5,.52],.5,1.0,'d'),('c1',14.32,3,(1.0,.8),[.47,.46],.62,1.2,'d'),('c1',12.5,2,(1.6,1.6),[.52,.52],.6,1.5,'d'),
('c2',.35,4,(1.9,1.3),[.52,.47,.46,.41,.45],.5,1.0,'d'),('c2',10.6,2,(1.5,.9),[.47,.45],.5,1.0,'d'),('c2',18.2,2,(1.2,1),[.55,.55],.55,1.05,'d'),('c2',6.02,2,(1.7,1.3),[.35,.44],.5,1.0,'d'),
('c4',8.95,2,(1.7,1.5),[.57,.55,.57],.55,1.1,'d'),('c1',18.05,2,(1,1),[.40,.46],.5,1.0,'d'),('c2',49,2,(1.5,1),[.5,.5],.5,1.05,'d'),('c2',42.3,3,(1.7,.8),[.76,.72,.68],.5,1.0,'d'),
('c1',0.35,6,(.95,.5),[.5,.5,.47],.5,1.0,'o')]
F=[];b=0
for k,s in enumerate(S):
    n=s[2]*FB;t=s[1]
    for i in range(n):
        u=i/(n-1);F.append((k,i,n,t,b*FB+i));v=s[3][0]+(s[3][1]-s[3][0])*min(1,u*1.6);t+=v/30
    b+=s[2]
def ip(a,u):return float(np.interp(u*(len(a)-1),range(len(a)),a))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);R2=((xx/W-.5)*1.05)**2+((yy/H-.5)*1.0)**2;VG=(1-1.15*np.clip(R2-.09,0,1)*1.5)[...,None].astype(np.float32)
def work(k):
    s=S[k];cap=cv2.VideoCapture(s[0]+'.mp4');fr=[f for f in F if f[0]==k];a=int(fr[0][3]*30);cap.set(cv2.CAP_PROP_POS_FRAMES,a)
    src=[]
    for _ in range(int(fr[-1][3]*30)-a+3):
        ok,im=cap.read()
        if not ok:break
        src.append(im.astype(np.float32))
    h,w=src[0].shape[:2]
    for _,i,n,t,g in fr:
        q=t*30-a;j=min(int(q),len(src)-2);fa=min(q-j,1);im=src[j]*(1-fa)+src[j+1]*fa if .15<fa<.85 else src[j+(fa>=.85)]
        u=i/(n-1);bt=(g%FB)/30;rng=np.random.default_rng(g);md=s[7]
        z=s[6]*(1.0+.07*u)
        hit=np.exp(-i/2.6);pulse=np.exp(-(g%FB)/3.0)
        if md=='d':z*=1+.24*hit+.035*pulse
        if md=='o':z*=1+.3*hit+.02*pulse
        if md=='i':z*=1+.04*hit
        sh=np.array([0.,0.]);rot=0.
        if md=='d':sh=(rng.random(2)-.5)*(46*hit+9*pulse);rot=(rng.random()-.5)*(4.5*hit+.5)
        cw=h*9/16/z;ch=h/z
        cx=np.clip(ip(s[4],u)*w,cw/2,w-cw/2);cy=np.clip(s[5]*h,ch/2,h-ch/2);sc=H/ch
        M=cv2.getRotationMatrix2D((float(cx),float(cy)),rot,sc);M[:,2]+=[W/2-cx+sh[0],H/2-cy+sh[1]]
        o=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
        o=o+(o-cv2.GaussianBlur(o,(0,0),3.2))*.55
        # borrão de transição (entrada e saída)
        if md!='i':
            am=int(150*hit*(i<5)) if i<5 else (int(70*(i-n+4)) if i>n-4 and k<len(S)-1 else 0)
            if am>6:o=cv2.blur(o,(1,am) if k%2 else (am,1))
        o=np.clip(o/255,0,1);l=(o@np.array([.114,.587,.299],np.float32))[...,None]
        if md=='i':
            sat=.28;o=l+(o-l)*sat;o=o*np.array([1.12,1.0,.92],np.float32);o=np.clip((o-.03)*.92,0,1)**1.18
        else:
            o=l+(o-l)*1.22;c=np.clip(o,0,1);o=c*c*(3-2*c)*.62+c*.38;o=o*(np.array([1.12,1.0,.90],np.float32)*(1-l)+np.array([.94,1.0,1.06],np.float32)*l)
        # brilho
        sm=cv2.resize(np.clip(o-.62,0,1).astype(np.float32),(W//8,H//8),interpolation=cv2.INTER_AREA);sm=cv2.GaussianBlur(sm,(0,0),9);o=o+cv2.resize(sm,(W,H))*(.7 if md!='i' else .4)
        ca=int(16*hit+5*pulse) if md!='i' else 1
        if ca:o[...,2]=np.roll(o[...,2],ca,1);o[...,0]=np.roll(o[...,0],-ca,1)
        o=o*VG+(cv2.resize(rng.normal(size=(H//2,W//2)).astype(np.float32),(W,H))*(.03 if md!='i' else .045))[...,None]
        fl=0
        if md=='d':fl=[.85,.5,.25,.1][i] if i<4 and k in(4,8,12) else ([.42,.2,.08][i] if i<3 else 0)
        if md=='o':fl=[1,.7,.45,.25,.12][i] if i<5 else 0
        o=o+(1-o)*fl
        if md=='i':o=o*min(1,(i+1)/7)*(min(1,(n-i)/5))
        if k==3 and i>=n-6:o=o*0
        if md=='o':o=o*float(np.clip((n-i)/16,0,1))
        cv2.imwrite(f'fr/{g:04d}.jpg',np.clip(o*255,0,255).astype(np.uint8),[1,95])
    return k
if __name__=='__main__':
    import os;os.makedirs('fr',exist_ok=True);cv2.setNumThreads(1)
    with Pool(4) as p:
        for k in p.imap_unordered(work,sorted(range(len(S)),key=lambda k:-S[k][2]) if len(sys.argv)<2 else map(int,sys.argv[1:]),1):pass
    print(len(F))
