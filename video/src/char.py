"""Léo - personagem original, rig procedural (IK, dedos, rosto com boca real)."""
from lib import *
R0=V(.245,.232,.25); MOUTH=nrm((0,-.885,-.44)); MX=V(1,0,0); MZ=np.cross(MX,MOUTH); MZ=MZ if MZ[2]>0 else -MZ
def _g(d,c,s): return np.exp(-((d-nrm(c))**2).sum(-1)/(2*s*s))
def surf(d,jaw=0.,puff=0.):
    """superfície da cabeça para direções unitárias d"""
    d=np.asarray(d,float); z=d[...,2]; p=d*R0
    p[...,0]*=1-.13*ss(-z,.15,1.); 
    fr=ss(-d[...,1],0,.8)
    b=.020*(1+puff)*(_g(d,(.62,-.72,-.32),.26)+_g(d,(-.62,-.72,-.32),.26))+.016*_g(d,(0,-.62,-.78),.2)-.016*(_g(d,(.36,-.92,.08),.2)+_g(d,(-.36,-.92,.08),.2))+.008*_g(d,(0,-.8,.6),.35)
    p+=d*b[...,None]; p[...,2]-=jaw*.05*fr*ss(-z,.38,.85); return p
def dirs(th,ph): return np.cos(th)[...,None]*MOUTH+np.sin(th)[...,None]*(np.cos(ph)[...,None]*MX+np.sin(ph)[...,None]*MZ)
def de(az,el): return V(math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))
NP=72; NR=46; BAG=4
FACE=dict(open=0.,wide=1.,smile=.2,up=0.,ang=0.,lid=1.,low=.0,gx=0.,gz=0.,puff=0.)
def headverts(F):
    ph=np.linspace(0,2*math.pi,NP,endpoint=False); c,s=np.cos(ph),np.sin(ph)
    W=.25*F['wide']; o=max(F['open'],0); hu=.010+.075*o; hl=.012+.20*o; sm=F['smile']
    sq=np.sign(s)*np.abs(s)**(.8); u=W*np.sign(c)*np.abs(c)**.9; v=np.where(s>0,hu*sq,hl*sq)+sm*(.17*(np.abs(u)/.25)**2-.05)
    thL=np.hypot(u,v); phL=np.arctan2(v,u); out=[]
    lip=surf(dirs(thL,phL),o); dl=dirs(thL,phL)
    for k,(dep,sh) in enumerate([(.10,.75),(.055,.95),(.022,1.),(.007,1.)]):
        cen=lip.mean(0); out.append(cen+(lip-cen)*sh-MOUTH*-0-nrm(MOUTH)*dep)
    k=np.linspace(0,1,NR); th1=np.concatenate([np.linspace(0,1,16),1+np.arange(1,NR-15)])
    for i in range(NR):
        if i<16:
            w=(i/15); e=ss(w); r=.56; tu=r*c; tv=r*s; uu=u*(1+w*.3)*(1-e)+tu*e*1. ; vv=(v+w*.10*s)*(1-e)+tv*e
            d=dirs(np.hypot(uu,vv),np.arctan2(vv,uu)); p=surf(d,o,F['puff']+max(sm,0)*.6); p=p+d*(.0065*math.exp(-((w-.10)/.075)**2))
        else:
            q=(i-15)/(NR-16); d=dirs(np.full(NP,.56+(math.pi-.002-.56)*q),ph); p=surf(d,o,F['puff']+max(sm,0)*.6)
        out.append(p)
    # dentes e língua
    tu=np.linspace(-1,1,15); n=4; W2=min(W*.86,.27); top=hu+.02+sm*(.17*(np.abs(tu*W2)/.25)**2-.05); T=[]
    for j in range(n+1):
        x=tu*W2; y=top-(.085+.02)*j/n; T.append(surf(dirs(np.hypot(x,y),np.arctan2(y,x)),o*.2)*.945)
    ty=-hl*.95+sm*-.05; a=surf(dirs(np.array([abs(ty)]),np.array([-math.pi/2 if ty<0 else math.pi/2])),o)[0]-MOUTH*.045
    return np.vstack(out),np.vstack(T),a
class Char:
    def __init__(s,shirt='f5a21b'):
        s.root=empty(); s.head=empty(s.root); s.skin=mat('skin','a9683f',.48,sss=.12); H=s.head
        s.hood=mat('hoodie',shirt,.85,sheen=.3,bump=(55,.10)); s.hood2=mat('hoodie2','d97f0c',.88,bump=(120,.18)); jean=mat('jean','2b3f73',.85,bump=(140,.2)); white=mat('shoew','f4f1ea',.45); red=mat('shoer','e8453c',.5); hair=mat('hair','24130d',.55)
        lipm=mat('lip','93503a',.4,sss=.1); inm=mat('mouthin','4a0f14',.6); s.P=None
        hv,tv,ty=headverts(FACE); nr=BAG+NR; f=gridf(nr,NP); mi=[]
        for i in range(nr-1): mi+=[1 if i<BAG-2 else (2 if i<BAG+3 else 0)]*NP
        s.hm=mesh('head',hv,f,[s.skin,inm,lipm],H,mi=mi); s.teeth=mesh('teeth',tv,gridf(5,15,close=False),mat('teeth','fffaf0',.25),H)
        s.tong=sphere(.036,mat('tongue','d2565a',.4),H,ty,(1.1,1.,.5))
        sphere(.030,s.skin,H,surf(de(0,-.10))+V(0,-.010,0),(1.08,.95,.88)); 
        for x in(-1,1): sphere(.017,s.skin,H,surf(de(x*.085,-.135))+V(0,-.002,0),(1,.9,.8))
        for x in(-1,1):
            e=empty(H); e.location=(x*.243,.012,-.012); e.rotation_euler=(0,0,x*.35); sphere(.05,s.skin,e,(x*.012,0,0),(.42,.78,1.05)); sphere(.03,mat('earin','8a4f30',.6,sss=.1),e,(x*.026,-.012,.004),(.35,.7,1.05))
        # olhos
        s.eyes=[];ew=mat('sclera','fbf8f2',.12,coat=.6); ir=mat('iris','7a4416',.2,coat=1,emit=.12); ir2=mat('iris2','35190a',.2,coat=1); pu=mat('pupil','070505',.05,coat=1); lash=mat('lash','1b0d09',.6); gl=mat('glint','ffffff',.2,emit=3.)
        a=np.linspace(0,2*math.pi,48,endpoint=False); th=np.radians([.1,8,16,17,24,33,36,37,50,65,80,95,120,150,179.9])
        ev=np.array([[(math.sin(q)*math.cos(b),-math.cos(q),math.sin(q)*math.sin(b)) for b in a] for q in th]).reshape(-1,3)
        mm=[0 if q<17 else 1 if q<33 else 2 if q<37 else 3 for q in np.degrees(th)[:-1]]; r=.0665
        for x in(-1,1):
            e=empty(H); e.location=surf(de(x*.375,.075))*V(1,1,1)-de(x*.375,.075)*.040; g=empty(e); o=mesh('eye',ev*r,gridf(len(th),48),[pu,ir,ir2,ew],g,mi=np.repeat(mm,48))
            k=sphere(.0085,gl,g,V(-.30,-.93,.30)*r*1.0,(1,.5,1)); sphere(.0042,gl,g,V(.26,-.95,-.20)*r*1.0,(1,.5,1))
            th2=np.linspace(.001,math.pi/2,12); hem=np.array([[(math.sin(q)*math.cos(b),math.sin(q)*math.sin(b),math.cos(q)) for b in a] for q in th2]).reshape(-1,3); L=[]
            for sg in(1,-1):
                hh=hem*r*1.075*V(1,1,sg); rim=hem[-48:]*r*V(1,1,0); o=mesh('lid',np.vstack([hh,rim]),gridf(13,48),s.skin,e); L.append(o)
            q=np.linspace(math.pi+.12,2*math.pi-.12,20); lv=tube(np.stack([np.cos(q),np.sin(q),0*q],-1)*r*1.085,.0045*np.sin(np.linspace(.25,math.pi-.25,20))**.4,seg=8); mesh('lash',lv,gridf(len(lv)//8,8),lash,L[0])
            s.eyes.append((e,g,L,x))
        s.brow=Tubes('brows',s._brows(FACE),10,hair,H)
        # cabelo: base + cachos
        rng=np.random.default_rng(4); msk=lambda d:d[...,2]-(.10-.50*d[...,1]*1.0)
        ths=np.linspace(.01,math.pi-.01,60); aa=np.linspace(0,2*math.pi,80,endpoint=False); D=np.array([[(math.sin(q)*math.cos(b),math.sin(q)*math.sin(b),math.cos(q)) for b in aa] for q in ths]).reshape(-1,3)
        mesh('scalp',surf(D)+D*(.030*ss(msk(D),-.05,.10)-.014)[:,None],gridf(60,80),hair,H)
        N=900; i=np.arange(N)+.5; zz=1-2*i/N; ga=math.pi*(1+5**.5)*i; D=np.stack([np.sqrt(1-zz**2)*np.cos(ga),np.sqrt(1-zz**2)*np.sin(ga),zz],-1); vs=[]
        for d in D[msk(D)>.0]:
            m=msk(d[None])[0]; top=ss(d[2],.15,.75); L=.020+.050*top; q=np.linspace(0,1,18); n=nrm(d+rng.normal(0,.22,3)+V(0,-.10,.05)*top); x=nrm(np.cross(n,rng.normal(0,1,3))); y=np.cross(n,x)
            tr=1.6+rng.random(); R=(.010+.012*top)*(1-.35*q); an=q*tr*2*math.pi*rng.choice([-1,1]); vs.append(tube(surf(d[None])[0]+d*.010+np.outer(q*L,n)+np.outer(np.cos(an)*R,x)+np.outer(np.sin(an)*R,y),(.0078+.0042*top)*(1-.5*q**2),seg=7,cap=2))
        Tubes('curls',vs,7,hair,H)
        # corpo
        A=s._body(s.default()); s.torso=mesh('torso',A['torso'],gridf(len(A['torso'])//40,40),[s.hood,s.hood2],s.root,mi=np.repeat([1 if i<8 else 0 for i in range(len(A['torso'])//40-1)],40))
        s.pocket=mesh('pocket',A['pocket'],gridf(7,17,close=False),s.hood2,s.root); s.pocket.modifiers.new('s','SOLIDIFY').thickness=.006
        s.collar=mesh('collar',A['collar'],gridf(49,14),s.hood,s.root); s.neck=Tubes('neck',A['neck'],20,s.skin,s.root); s.str=Tubes('str',A['str'],8,white,s.root)
        s.arms=Tubes('arms',A['arms'],22,s.hood,s.root); s.cuffs=Tubes('cuffs',A['cuffs'],22,s.hood2,s.root); s.legs=Tubes('legs',A['legs'],24,jean,s.root); s.hands=Tubes('hands',A['hands'],12,s.skin,s.root); s.pel=Tubes('pel',A['pel'],24,jean,s.root)
        s.feet=[]
        for x in(-1,1):
            e=empty(s.root); y=np.linspace(.035,-.10,14); k=np.linspace(0,1,14); w=.043+.010*np.sin(k*math.pi*.9)
            for pts,rx,ry,m in((np.stack([0*y,y,-.012-.010*k],-1),w,.042-.014*k,red),(np.stack([0*y,y,0*y-.048],-1),w*1.10,.017+0*k,white),(np.stack([0*y[9:],y[9:]-.004,-.026-0*y[9:]],-1),w[9:]*1.0,.026,white)):
                v=tube(pts,rx,ry,seg=20); mesh('shoe',v,gridf(len(v)//20,20),m,e)
            for q in(0,1,2):
                yy=-.018-.020*q; v=tube(np.array([(-.022,yy,.022-.006*q),(0,yy-.003,.029-.006*q),(.022,yy,.022-.006*q)]),.0045,seg=8); mesh('lace',v,gridf(len(v)//8,8),white,e)
            s.feet.append(e)
    def _brows(s,F):
        out=[]
        for x in(-1,1):
            q=np.linspace(0,1,12); az=x*(.17+.44*q); el=.44+.11*F['up']+.075*np.sin(q*math.pi*.8)+F['ang']*(.5-q)*.30-.03*q
            D=np.array([de(a,e) for a,e in zip(az,el)]); out.append(tube(surf(D)+D*.012,.0145*(1-.55*q**1.6),.0105*(1-.4*q),ref=(0,0,1),seg=10))
        return out
    @staticmethod
    def default():
        return dict(loc=V(0,0,0),yaw=0.,tilt=(0,0),sc=1.,hip=V(0,0,.56),hrot=(0,0,0),lean=0.,roll=0.,twist=0.,head=(0,0,0),
          hl=V(.24,-.03,.56),hr=V(-.24,-.03,.56),fl=V(0,-.15,-1),fr=V(0,-.15,-1),nl=V(-1,0,0),nr=V(1,0,0),cl=(.3,.35,.4,.45,.5),cr=(.3,.35,.4,.45,.5),pl=V(.6,1,-.3),pr=V(-.6,1,-.3),
          kl=V(.15,-1,.1),kr=V(-.15,-1,.1),ftl=V(.085,0,.07),ftr=V(-.085,0,.07),fpl=(0,.15),fpr=(0,-.15),face={})
    def _body(s,p):
        A={}; hip=np.asarray(p['hip'],float); HR=rot(*p['hrot']); CR=HR@rot(p['lean'],p['roll'],p['twist']); up0=HR[:,2]; up1=CR[:,2]; b=hip+up0*.02; c=b+up0*.16+up1*.21
        q=np.linspace(0,1,20)[:,None]; m=b+up0*.17; C=(1-q)**2*b+2*q*(1-q)*m+q*q*c; q=q[:,0]; br=1+.012*math.sin(p.get('breath',0))
        rx=np.interp(q,[0,.08,.14,.35,.6,.8,.92,1],[.150,.158,.170,.168,.170,.158,.118,.07])*br; ry=np.interp(q,[0,.08,.14,.35,.6,.8,.92,1],[.120,.128,.143,.142,.138,.124,.098,.066])*br
        k=np.convolve(np.pad(rx,1,'edge'),[.25,.5,.25],'valid'); ref=nrm(HR[:,0]+CR[:,0]); T=tube(C,k,ry,ref=ref,seg=40,cap=4,capk=.25); A['torso']=T
        G=T.reshape(-1,40,3); cen=G.mean(1,keepdims=True); jf=np.linspace(-4.6,4.6,17); j0=np.floor(jf).astype(int); jw=(jf-j0)[None,:,None]; sel=G[9:16][:,(30+j0)%40]*(1-jw)+G[9:16][:,(31+j0)%40]*jw; A['pocket']=(sel+(sel-cen[9:16])*.045).reshape(-1,3)
        def w(v): return c+CR@np.asarray(v,float)
        a=np.linspace(0,2*math.pi,49); col=[]; 
        for t in a:
            bk=(1+math.sin(t))/2; ctr=V(math.cos(t)*(.088+.018*bk),math.sin(t)*(.075+.045*bk)+.004,-.018+.022*bk-.030*(1-bk)**2); o=nrm(V(math.cos(t),math.sin(t),0)); r=.027+.026*bk**1.5
            for g in np.linspace(0,2*math.pi,14,endpoint=False): col.append(w(ctr+o*math.cos(g)*r+V(0,0,1)*math.sin(g)*r*1.15))
        A['collar']=np.array(col); A['str']=[]
        for x in(-1,1): 
            y=-.108; A['str'].append(tube(np.array([w((x*.036,y+.004,-.03)),w((x*.040,y-.022,-.055)),w((x*.042,y-.036,-.10)),w((x*.043,y-.043,-.15))]),[.005,.005,.005,.0065],seg=8))
        HRt=CR@rot(p['head'][0],p['head'][2],p['head'][1]); nk=w((0,-.004,.035)); hc=nk+HRt@V(0,-.018,.225); A['neck']=[tube(np.array([w((0,0,-.05)),nk,nk+HRt@V(0,-.005,.05)]),[.066,.062,.064],seg=20)]; A['head']=(HRt,hc)
        A['arms']=[];A['cuffs']=[];A['hands']=[]
        for x,h,f,n,cu,po in((1,'hl','fl','nl','cl','pl'),(-1,'hr','fr','nr','cr','pr')):
            cu=p[cu]; sh=w((x*.128,.0,-.062)); e,wr=ik(sh,p[h],.195,.185,CR@np.asarray(p[po],float)); P=smoothpath((sh,e,wr),18); k=np.linspace(0,1,18)
            A['arms'].append(tube(P,.062-.012*k+.004*np.sin(k*25)*k,ref=(0,0,1) if abs(nrm(wr-sh)[2])<.8 else (1,0,0),seg=22)); u=nrm(P[-1]-P[-3]); A['cuffs'].append(tube(np.array([P[-1]-u*.022,P[-1],P[-1]+u*.012]),[.053,.0545,.050],ref=(0,.3,1),seg=22,capk=.4))
            f_=nrm(p[f]); n_=np.asarray(p[n],float); n_=nrm(n_-f_*(n_@f_)); sd=np.cross(f_,n_)*(-1 if x>0 else 1); wp=wr+u*.012  # sd: lado do polegar
            H=[tube(np.array([wp-u*.01,wp+f_*.018,wp+f_*.045,wp+f_*.068]),[.026,.036,.041,.038],[.024,.023,.022,.018],ref=sd,seg=12)]
            for i in range(4):
                bs=wp+f_*(.068-.004*abs(i-1.2))+sd*(.0285-.019*i); L=(.066,.072,.067,.054)[i]; ca=cu[i+1]*1.55; pts=[bs-f_*.01]; d=nrm(f_+sd*(.10-.07*i)*(1-cu[i+1])); q=bs; pts.append(q)
                for sgi in range(3):
                    an=ca*(sgi+.6)*.62; q=q+(d*math.cos(an)+n_*math.sin(an))*L/3*1.15; pts.append(q)
                P=np.array(pts); P=np.vstack([P[0],P[1],(P[1]+P[2])/2,P[2],(P[2]+P[3])/2,P[3],P[4]]); H.append(tube(P,[.0145,.015,.0145,.0145,.0140,.0138,.0125],ref=sd,seg=12))
            t0=wp+f_*.022+sd*.026; ct=cu[0]; d0=nrm(sd*(1-.5*ct)+f_*(.55+.15*ct)+n_*(.25+.7*max(ct,0))); d1=nrm(sd*(.45-1.0*ct)+f_*.9+n_*(.15+.7*max(ct,0)))
            if ct<0: d0=nrm(sd+f_*.15); d1=nrm(sd-f_*.12)
            H.append(tube(np.array([t0-d0*.012,t0,t0+d0*.018,t0+d0*.034,t0+d0*.034+d1*.017,t0+d0*.034+d1*.032]),[.016,.018,.0175,.016,.0155,.0135],ref=n_,seg=12)); A['hands'].append(np.vstack(H)); A['wr'+h[1]]=(wp,f_,n_,sd)
        A['hands']=A['hands']
        A['legs']=[];A['feet']=[]
        for x,h,kn,fp in((-1,'ftr','kr','fpr'),(1,'ftl','kl','fpl')):
            sh=hip+HR@V(x*.078,0,-.01); e,an=ik(sh,p[h],.255,.250,p[kn]); P=smoothpath((sh,e,an),18); k=np.linspace(0,1,18); A['legs'].append(tube(P,np.interp(k,[0,.5,.9,1],[.088,.070,.062,.064]),ref=(1,0,0),seg=24,capk=.5)); A['feet'].append((an,rot(p[fp][0],0,p[fp][1])))
        A['pel']=[tube(np.array([hip+HR@V(0,0,-.05),hip,hip+HR@V(0,0,.05)]),[.13,.15,.15],[.10,.118,.118],ref=HR[:,0],seg=24,capk=.6)]
        return A
    def pose(s,**kw):
        p=s.default(); p.update(kw); F=dict(FACE); F.update(p['face']); A=s._body(p); s.A=A; s.p=p
        s.root.matrix_world=M4(rot(p['tilt'][0],p['tilt'][1],p['yaw']),p['loc'],p['sc'])
        for n in('torso','pocket','collar'): setv(getattr(s,n),A[n])
        for n in('neck','str','arms','cuffs','hands','legs','pel'): getattr(s,n).set(A[n])
        s.head.matrix_local=M4(*A['head']); hv,tv,ty=headverts(F); setv(s.hm,hv); setv(s.teeth,tv); s.tong.location=ty; s.brow.set(s._brows(F))
        for e,g,L,x in s.eyes:
            g.rotation_euler=(-F['gz'],0,F['gx']+x*-.03); up=math.radians(-14+66*F['lid']); lo=math.radians(-12-38*min(F['lid'],1)+34*F['low'])
            L[0].rotation_euler[0]=-up; L[1].rotation_euler[0]=-lo
        for e,(an,R) in zip(s.feet,A['feet']): e.matrix_local=M4(R,an)
    def handm(s,side,off=(0,0,0)):
        """matriz mundial presa à mão: X=lado do polegar, Y=-normal da palma, Z=dedos"""
        wp,f,n,sd=s.A['wr'+side]; X=np.cross(-n,f); R=np.stack([X,-n,f],1); return s.root.matrix_world@M4(R,wp+f*off[2]+n*off[1]+sd*off[0])
