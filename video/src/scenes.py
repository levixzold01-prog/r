"""Cenários e encenação dos planos. Cada plano devolve update(t), com t em segundos do filme."""
from char import *; import json, random
A=os.path.join(HERE,'../assets/'); W=[w for g in json.load(open(A+'palavras.json')) for w in g]
sin,cos,pi=math.sin,math.cos,math.pi
# ---------- lip-sync ----------
VIS=dict(a=(.62,1.05),á=(.7,1.05),ã=(.55,1.),ç=(.14,1.),e=(.40,1.12),é=(.5,1.12),ê=(.4,1.1),i=(.22,1.18),í=(.25,1.18),o=(.46,.72),ó=(.5,.75),õ=(.45,.75),u=(.24,.62),m=(0,.95),b=(0,.95),p=(0,.95),f=(.05,1.),v=(.05,1.),h=None)
_vk=[(0,0.,1.)]
for w,a,b in W:
    l=[c for c in w.lower() if c.isalpha() and VIS.get(c,1) is not None]; _vk.append((a-.05,.05,1.))
    for i,c in enumerate(l): o,wd=VIS.get(c,(.17,1.)); _vk.append((a+(b-a)*(i+.5)/len(l),o,wd))
    _vk.append((b+.06,.03,1.))
_vt,_vo,_vw=map(np.array,zip(*_vk)); _o=np.argsort(_vt,kind='stable'); _vt,_vo,_vw=_vt[_o],_vo[_o],_vw[_o]
def talk(t):
    q=t+np.linspace(-.035,.05,7); return float(np.interp(q,_vt,_vo).mean()),float(np.interp(q,_vt,_vw).mean())
def blink(t,ts):
    return 1-max([0]+[max(0,1-abs(t-b)/.085) for b in ts])
def hop(t,a,b,h):
    x=(t-a)/(b-a); return 4*h*x*(1-x) if 0<x<1 else 0.
def world(top,hor,st=1.,stars=0):
    s=bpy.context.scene; w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; n=w.node_tree; N=n.nodes; bg=next(x for x in N if x.type=='BACKGROUND')
    tc=N.new('ShaderNodeTexCoord'); sp=N.new('ShaderNodeSeparateXYZ'); r=N.new('ShaderNodeValToRGB'); n.links.new(tc.outputs['Generated'],sp.inputs[0]); mr=N.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.25; mr.inputs[2].default_value=.75
    n.links.new(sp.outputs[2],mr.inputs[0]); n.links.new(mr.outputs[0],r.inputs[0]); e=r.color_ramp.elements; e[0].color=srgb(hor[0]); e[1].color=srgb(top)
    for i,c in enumerate(hor[1:]): x=e.new(.22+.22*i); x.color=srgb(c)
    n.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=st
# ---------- objetos ----------
def phone(img,parent=None):
    e=empty(parent); box(.108,.013,.215,mat('phb','20222e',.25,coat=.6),e,bev=.006); q=quad(.098,.2,imgmat('scr'+img,A+img,1.5),e,(0,-.0070,0)); return e,q
SY={}
def icon(kind,col,parent=None,s=1.,tile=True):
    e=empty(parent); w=mat('icw','ffffff',.3,coat=.5,emit=.6); c=mat('ic'+col,col,.28,coat=.8,emit=.30); y=-.055 if tile else 0; d=.03 if tile else .06; fg=w if tile else c; k=.085 if tile else .13
    if tile: shape([rrect(.26,.26,.075)],.07,c,e,bev=.014)
    if kind=='heart': shape([heart()],d,fg,e,(0,y,0),scale=k,bev=.006)
    elif kind=='play': shape([[(-.7,-.85),(.95,0),(-.7,.85)]],d,fg,e,(0,y,0),scale=k*.85,bev=.012)
    elif kind=='chat':
        shape([bubble(2.1,1.5,.6)],d,fg,e,(0,y,.012),scale=k*.85)
        for x in(-1,0,1): sphere(.011*k/.085,c if tile else w,e,(x*.045*k/.085,y-d/2-.008,.012))
    elif kind=='cam': shape([rrect(2.1,1.45,.35),circ(.48)],d,fg,e,(0,y,0),scale=k*.85); shape([circ(.27)],d,fg,e,(0,y,0),scale=k*.85); shape([rrect(.7,.3,.1)],d,fg,e,(0,y,k*.72),scale=k*.85)
    elif kind=='bag':
        shape([[(-.85,-.95),(.85,-.95),(.72,.5),(-.72,.5)]],d,fg,e,(0,y,-.01),scale=k*.9,bev=.012); a=np.linspace(0,pi,12); v=tube(np.stack([np.cos(a)*k*.36,0*a+y,k*.42+np.sin(a)*k*.55],-1),k*.09,ref=(0,1,0),seg=10); mesh('alca',v,gridf(len(v)//10,10),fg,e)
    elif kind=='bell': shape([[(-.9,-.55),(-.6,-.2),(-.55,.35),(-.25,.8),(.25,.8),(.55,.35),(.6,-.2),(.9,-.55)]],d,fg,e,(0,y,.005),scale=k*.9,bev=.012); sphere(k*.2,fg,e,(0,y,-k*.72))
    elif kind=='star': shape([[( (1 if i%2==0 else .5)*sin(i*pi/5),(1 if i%2==0 else .5)*cos(i*pi/5)) for i in range(10)]],d,fg,e,(0,y,0),scale=k,bev=.012)
    elif kind=='eye':
        q=np.linspace(-1,1,20); shape([[(x,.62*(1-x*x)) for x in q]+[(x,-.62*(1-x*x)) for x in q[::-1][1:-1]]],d,w,e,(0,y,0),scale=k*1.15); o=sphere(k*.42,mat('ic3aa0ff','3aa0ff',.2,coat=1),e,(0,y-d*.5,0),(1,.4,1)); sphere(k*.20,mat('pupil','070505',.05,coat=1),e,(0,y-d*.5-k*.12,0),(1,.5,1))
    elif kind=='coin':
        g=mat('gold','ffbf2e',.22,metal=.75,emit=.25); shape([circ(1)],.035,g,e,scale=.13,bev=.010); 
        text('R$',.115,mat('gold2','8a4a00',.4),e,(0,-.032,0),.012,.002)
    e.scale=(s,)*3; return e
def product(name,col,col2,parent=None,s=1.):
    e=empty(parent); c=mat('pr'+col,col,.35,coat=.6,emit=.12); box(.25,.075,.34,c,e,bev=.012); box(.235,.066,.325,mat('pag','f7f2e4',.8),e,(.010,0,0),bev=.004); w=mat('icw','ffffff',.3,coat=.5,emit=.6)
    text(name,.056,w,e,(0,-.043,.105),.006,.001); shape([circ(.062)],.010,mat('pr'+col2,col2,.3,coat=.6,emit=.2),e,(0,-.041,-.025),bev=.004); shape([[(-.7,-.85),(.95,0),(-.7,.85)]],.010,w,e,(0,-.052,-.025),scale=.030,bev=.003); box(.15,.006,.016,w,e,(0,-.040,-.125),bev=.002); e.scale=(s,)*3; return e
def bulb(parent=None,s=1.):
    e=empty(parent); g=mat('bulb','ffd84a',.15,emit=2.2,coat=1); lathe([(.078*sin(a)+.0001,.045+.072*cos(a)) for a in np.linspace(0,1.75,16)]+[(.078-.043*ss(u),.030-.100*u) for u in np.linspace(.08,1,12)],g,e); mt=mat('metal','b9bfcc',.3,metal=.9)
    for i in range(3): torus(.031,.009,mt,e,(0,0,-.072-.015*i),24)
    sphere(.018,mt,e,(0,0,-.112)); e.scale=(s,)*3; return e
def fly(parent=None,col='7fd6ff',s=1.):
    """seguidor: bolinha fofa com olhos"""
    e=empty(parent); sphere(.11,mat('fw'+col,col,.45,sheen=.4,emit=.08),e,sc=(1,.95,1.02))
    for x in(-1,1): sphere(.027,mat('sclera','fbf8f2',.12,coat=.6),e,(x*.037,-.088,.025),(1,.6,1.15)); sphere(.015,mat('pupil','070505',.05,coat=1),e,(x*.034,-.103,.026),(1,.5,1.15)); sphere(.017,mat('ff7fa0','ff7fa0',.6),e,(x*.068,-.079,-.018),(1,.4,.7))
    q=np.linspace(-1,1,9); v=tube(np.stack([q*.022,-.104+0*q+.004*q*q,-.018+.010*q*q],-1),.0045,seg=8); mesh('m',v,gridf(len(v)//8,8),mat('pupil'),e); e.scale=(s,)*3; return e
class Confetti:
    def __init__(s,n,t0,org,seed=1,sp=2.2,size=.022):
        r=np.random.default_rng(seed); s.t0=t0; s.o=np.array(org,float); s.v=r.normal(0,1,(n,3))*V(.42,.42,.35)*sp*.7+V(0,0,sp); s.w=r.uniform(-9,9,(n,3)); s.d=r.uniform(0,.25,n); cs=['ffcf3f','ff5c7a','3ad0ff','7be36b','b07bff','ff8c3a']; s.b=[box(size,size*.12,size*.6,mat('cf'+cs[i%6],cs[i%6],.4,emit=.25),bev=0) for i in range(n)]
    def up(s,t):
        for i,b in enumerate(s.b):
            x=t-s.t0-s.d[i]
            if x<=0: b.scale=(0,0,0); continue
            k=(1-math.exp(-1.7*x))/1.7; p=s.o+s.v[i]*k*1.5+V(.05*sin(4*x+i),0,-.62*x*x/(1+.55*x)); b.scale=(1,1,1); b.location=p; b.rotation_euler=tuple(s.w[i]*x)
# ---------- quarto ----------
def room(day):
    world('9fc6ee' if day else '1a2350',['ffe0b8' if day else '141a3c'],.55 if day else .35)
    wall=mat('wall','6c98d0' if day else '4a66a6',.9,bump=(30,.05)); wood=mat('wood','b87443' if day else '8a5a3c',.55,bump=(9,.12)); w=mat('white','f3efe6',.6); 
    box(5,.1,3,wall,loc=(0,1.75,1.5),bev=0); box(.1,5,3,wall,loc=(-1.75,-.6,1.5),bev=0); box(.1,5,3,wall,loc=(1.75,-.6,1.5),bev=0)
    for i in range(26): box(.146,6,.04,mat('wd%d'%(i%4),['a9693c','b3733f','9d6037','ad6c44'][i%4],.45,coat=.2),loc=(-1.85+i*.15,-1,-.021),bev=.004,segs=2)
    box(5,.03,.12,w,loc=(0,1.69,.06),bev=.008)
    # cama
    sheet=mat('sheet','3f8f9b',.9,sheen=.4,bump=(14,.35)); box(1.75,1.55,.14,wood,loc=(.05,.72,.09),bev=.03); o=box(1.68,1.5,.16,w,loc=(.05,.70,.19),bev=.07); 
    n=44; g=np.linspace(-1,1,n); X,Y=np.meshgrid(g,g); Z=.285+.012*np.sin(X*7+Y*3)*np.cos(Y*5-X*2)+.008*np.sin(X*15-Y*9); ed=np.maximum(np.abs(X),np.where(Y<0,-Y,0)); Z-=.20*ss(ed,.955,1.0); Z-=.05*np.exp(-((X*.87)**2+(Y+.92)**2)/.05)
    mesh('manta',np.stack([X*.88+.05,Y*.62+.52,Z],-1).reshape(-1,3),gridf(n,n,close=False),sheet).modifiers.new('s','SOLIDIFY').thickness=.02
    for x,c in((-.36,'f6f1e7'),(.42,'ffb648')): p=sphere(.5,mat('pil'+c,c,.9,sheen=.3,bump=(10,.2)),loc=(x,1.28,.45),sc=(.62,.24,.34)); p.rotation_euler[0]=-.35
    box(1.8,.07,.75,wood,loc=(.05,1.55,.42),bev=.03)
    # janela
    q=quad(.86,1.12,imgmat('win',A+('dia.png' if day else 'noite.png'),2.2 if day else 1.0),loc=(.62,1.685,1.55))
    for a in((.96,.06,.07,.62,2.13),(1.04,.12,.06,.62,.96),(.07,.06,1.2,.17,1.55),(.07,.06,1.2,1.07,1.55),(.035,.04,1.12,.62,1.55),(.86,.04,.035,.62,1.62)): box(a[0],a[1],a[2],w,loc=(a[3],1.67,a[4]),bev=.01)
    for x in(.05,1.20):
        u=np.linspace(-1,1,60); z=np.linspace(2.28,.78,14); v=np.array([[(x+a*(.15+.02*k/13),1.60+.030*sin(a*17),zz) for a in u] for k,zz in enumerate(z)]).reshape(-1,3); mesh('cort',v,gridf(14,60,close=False),mat('cort','f2b441' if day else 'b5564a',.9,sheen=.3))
    v=tube(np.array([(-.2,1.6,2.29),(.6,1.6,2.29),(1.45,1.6,2.29)]),.014,ref=(0,0,1),seg=12); mesh('varao',v,gridf(len(v)//12,12),wood)
    # pôsteres, prateleira, luzinhas
    for im,x,z,a,b in(('poster1.png',-.62,1.62,.42,.59),('poster2.png',-1.12,1.45,.34,.34)): box(a+.05,.025,b+.05,wood,loc=(x,1.69,z),bev=.006); quad(a,b,imgmat(im,A+im,.55 if day else .22),loc=(x,1.673,z))
    box(.75,.18,.03,wood,loc=(-.78,1.6,1.12),bev=.008)
    r=random.Random(2); x=-1.1
    for i in range(9): h=r.uniform(.12,.20); t=r.uniform(.025,.045); box(t,.12,h,mat('lv%d'%(i%5),['e8453c','3aa0ff','ffcf3f','57c785','9a6bff'][i%5],.6),loc=(x+t/2,1.6,1.135+h/2),bev=.004); x+=t+.004
    cyl(.045,.08,mat('vaso','f2f0ea',.4),loc=(-.55,1.6,1.135))
    for i in range(12):
        a=i*2.4; q=np.linspace(0,1,7); v=tube(np.stack([-.55+np.cos(a)*q*.10,1.6+np.sin(a)*q*.06,1.21+q*.16-q*q*.05*(i%3)],-1),.014*np.sin(q*pi*.9+.15),.003,seg=8); mesh('fol',v,gridf(len(v)//8,8),mat('fol','3f9e5a',.6))
    P=np.array([(x,1.66,2.42-.10*abs(sin((x+1.6)*2.6))) for x in np.linspace(-1.6,1.6,60)]); v=tube(P,.004,ref=(0,0,1),seg=6); mesh('fio',v,gridf(len(v)//6,6),mat('fio','222222',.6))
    for i in range(2,60,4): sphere(.020,mat('luz','ffc66a',.3,emit=1.5 if day else 9),loc=P[i]-V(0,.012,.02),seg=14)
    # criado-mudo + abajur, escrivaninha + laptop
    box(.42,.42,.40,wood,loc=(1.24,.95,.20),bev=.02); box(.34,.02,.14,w,loc=(1.24,.735,.24),bev=.01); sphere(.018,mat('metal','b9bfcc',.3,metal=.9),loc=(1.24,.72,.24)); cyl(.07,.02,w,loc=(1.24,.95,.40)); cyl(.012,.22,w,loc=(1.24,.95,.41)); lathe([(.13,.60),(.085,.78)],mat('cup','ffcf8a',.7,emit=.4 if day else 3.2),loc=(1.24,.95,0))
    box(.62,1.0,.04,wood,loc=(-1.38,.25,.58),bev=.012); [box(.04,.04,.57,wood,loc=(-1.38+a*.26,.25+b*.44,.285),bev=.006) for a in(-1,1) for b in(-1,1)]
    e=empty(); e.location=(-1.40,.28,.605); e.rotation_euler[2]=1.15; box(.36,.24,.014,mat('metal'),e,bev=.005); l=empty(e); l.location=(0,.12,.01); l.rotation_euler[0]=-.25; box(.36,.012,.24,mat('metal'),l,(0,0,.12),bev=.005); quad(.335,.21,imgmat('lt',A+'laptop.png',.9),l,(0,-.0075,.12))
    cyl(.035,.09,mat('can','e8453c',.4,coat=.5),loc=(-1.25,-.08,.60))
    cyl(.72,.018,mat('tap','6a4fa3' if not day else 'f2d3a0',.95,sheen=.5,bump=(60,.4)),loc=(0,-.62,0),b=.008,seg=64); torus(.60,.008,mat('tap2','ffb648',.95),loc=(0,-.62,.018),seg=64)
    if day:
        light('SUN',(2,-3,3.5),(0,0,.6),2.6,'ffdcae',.12); light('AREA',(-1.4,-2.6,2.2),(0,-.4,.9),42,'ffd9c0',1.6); light('AREA',(.62,1.5,1.7),(0,-.6,.9),30,'cfe6ff',.9); light('AREA',(0,-1,2.9),(0,0,0),22,'ffeeda',2)
    else:
        light('AREA',(.55,1.4,1.9),(0,-.1,.7),42,'7f9cff',.8); light('POINT',(1.2,.85,.85),(0,0,0),11,'ffb060',.10); light('AREA',(-1.4,-2.2,2.0),(0,0,.6),38,'7f95f0',1.4); light('AREA',(1.3,-1.6,1.3),(0,0,.7),13,'ffb27a',.8)
SAD=dict(smile=-.45,ang=.75,up=.25,lid=.66,low=.15)
def seated(t):
    sigh=kf(t,(3.45,0),(3.85,1),(4.3,-.35),(4.6,0)); b=sin(t*2)*.012
    return dict(loc=V(0,.03,0),hip=V(0,.0,.345),lean=.42-.13*float(sigh)+b,breath=t*2,ftl=V(.12,-.36,.07),ftr=V(-.13,-.32,.07),kl=V(.25,-.5,1),kr=V(-.25,-.5,1),fpl=(0,.25),fpr=(0,-.25),
      hr=V(-.10,-.44,.46)+V(0,0,.012*sin(t*2.1)),fr=V(.22,-.62,.72),nr=V(.12,.72,.66),cr=(.75,.05,.05,.06,.08),pr=V(-.9,.3,-.8))
def s1a(sh):
    room(False); c=Char(); ph,_=phone('tel0.png'); L=light('AREA',(0,0,0),(0,0,-1),2.0,'9fd0ff',.16); L.parent=ph; L.location=(0,-.02,.0); L.rotation_euler=(-pi/2,0,0); o=camera()
    
    if sh=='b':
        for q in list(c.head.children_recursive)+[c.neck.o,c.collar,c.str.o]: q.hide_render=True
    cy=[sphere(.010+.008*random.Random(i).random(),mat('cy','59e1ff',.3,emit=9),seg=12) for i in range(34)] if sh=='c' else []
    def up(t):
        p=seated(t); gl=float(kf(t,(4.25,0),(4.95,1))); g=kf(t,(0,0),(.9,0),(1.3,1),(2.1,1),(2.4,0)); F=dict(SAD); F.update(gx=-.08,gz=-.34); bl=blink(t,(.6,1.75,3.05))
        shk=float(kf(t,(.95,0),(1.1,1),(1.9,1),(2.15,0)))*sin(t*9)*.13
        hd=V(-.10,-.04+shk,.07); hl=V(.235,-.30,.70)
        if sh=='c':
            sg=float(kf(t,(3.5,0),(3.8,1),(4.15,1),(4.35,0))); F.update(lid=.66*(1-sg)+.0,smile=-.6,puff=1.5*sg,open=.12*float(kf(t,(3.75,0),(3.95,1),(4.2,0))),wide=.8)
            if t>4.2: q=float(ss(t,4.3,4.55)); F.update(lid=.6*q+.62*q,smile=-.4+.5*q,up=.25+1.0*q,ang=.7-.5*q,open=.55*q,wide=1-.38*q,puff=0,low=0); hd=V(-.10-.10*q,-.04,.07*(1-q)); p['lean']-=.12*q
        F['lid']*=bl
        c.pose(**p,head=tuple(hd),hl=hl,fl=V(-.15,.12,1),nl=V(-1,.15,0),cl=(.0,.35,.45,.55,.6),pl=V(.8,-.4,-.9),face=F)
        ph.matrix_world=c.handm('r',(.004,.036,.090)); L.data.energy=1.5+7*gl; L.data.color=tuple(np.array(srgb('9fd0ff')[:3])*(1-gl)+np.array(srgb('35d8ff')[:3])*gl)
        P=np.array(ph.matrix_world)[:3,3]; N=-np.array(ph.matrix_world)[:3,1]
        if sh=='a': x=ss(t,-.6,2.6); cam(o,(.95-.40*x,-3.35+.75*x,1.12-.1*x),(.03,0,.78+.03*x),34,(0,-.15,.9),shake=.006,t=t); o.data.dof.aperture_fstop=1.6
        elif sh=='b':
            th=kf(t,(2.3,0),(3.5,1)); cam(o,P+N*(.60-.13*th)+V(.09-.05*th,0,.03),P+V(0,0,-.012),45,P,shake=.003,t=t); o.data.dof.aperture_fstop=3
        else:
            x=ss(t,3.4,5.05); cam(o,(.34-.24*x,-1.62+.30*x,.80+.06*x),(.0,-.15,.90),35,(0,-.3,.94),shake=.005,t=t)
            for i,b in enumerate(cy):
                r=random.Random(i+50); k=(t-4.3-r.random()*.45)/.75
                if k<=0: b.scale=(0,0,0); continue
                a=r.random()*6.3+k*5; R=.05+.42*k*r.uniform(.5,1.2); b.scale=(min(1,k*4),)*3; b.location=P+N*.03+V(cos(a)*R,-.35*k*r.random(),sin(a)*R*1.2+.12*k)
    return up
# ---------- universo digital ----------
def digital():
    world('160b45',['ff5fa8','8f3fd6','3d1f9c'],.75)
    fl=mat('dfl','1d1160',.16,coat=.8); mesh('piso',[(-11,-11,0),(11,-11,0),(11,11,0),(-11,11,0)],[(0,1,2,3)],fl,smooth=False); cl=mat('dl','3ad8ff',.3,emit=2.6)
    for R in(1.05,2.1,3.4,5.2,7.6): torus(R,.010+.003*R,cl,loc=(0,0,.0),seg=96)
    for i in range(16): a=i*pi/8; q=box(7.5,.014,.008,mat('dl2','8a5cff',.3,emit=1.6),loc=(cos(a)*4.9,sin(a)*4.9,.0),bev=0); q.rotation_euler[2]=a
    r=random.Random(8); cm=mat('nuv','c9a2ff',.85,emit=.10,sheen=.5); cm2=mat('nuv2','ff9fd0',.85,emit=.12,sheen=.5)
    for i in range(13):
        a=pi*(.02+.96*i/12)+r.uniform(-.06,.06); R=r.uniform(4.6,6.8); z=r.choice([.1,.3,1.6,2.8,3.6]); 
        for k in range(6): sphere(r.uniform(.28,.62),cm if i%2 else cm2,loc=(cos(a)*R+r.uniform(-.7,.7),sin(a)*R+r.uniform(-.2,.2),z+r.uniform(-.1,.28)),seg=24)
    st=mat('est','fff3c4',.3,emit=7)
    for i in range(70): a=r.uniform(.05,pi-.05); R=r.uniform(6.5,8.5); sphere(r.uniform(.012,.032),st,loc=(cos(a)*R,sin(a)*R,r.uniform(1.2,6.5)),seg=8)
    light('AREA',(-1.7,-2.4,2.6),(0,0,.9),95,'ffd9d0',1.3); light('AREA',(1.9,1.3,2.3),(0,0,1),130,'38d2ff',1.2); light('AREA',(-1.8,1.6,1.4),(0,0,1),80,'ff4fb0',1.); light('AREA',(1.6,-2.2,.8),(0,0,.8),22,'a78bff',1.2)
def s2(sh):
    digital(); c=Char(); o=camera(); IC=[]
    ks=[('heart','ff4f78'),('play','ff5a3c'),('chat','2fb5ff'),('cam','b45cff'),('bag','ffae1f'),('bell','23c78a'),('star','ffc21f'),('eye','2f6bff'),('coin','ffffff'),('heart','ff4f78'),('chat','23c78a')]
    for i,(k,cl) in enumerate(ks): IC.append(icon(k,cl,s=1.15,tile=k!='coin'))
    pr=[product('E-BOOK','ff5a7a','ffd23f',s=1.15),product('CURSO','2f8bff','ff8c3a',s=1.15)]; B=[bulb(s=1.25),bulb(s=1.)]
    P2=[(-.50,-.15,1.62),(.50,.05,1.70),(-.62,.35,1.12),(.62,-.1,1.18),(-.55,-.30,.66),(.60,.35,.70),(0,.75,1.95),(.95,.9,1.55),(-.95,.9,1.6),(1.05,1.2,.95),(-1.1,1.25,.85)]; 
    st=[sphere(.008,mat('cy','59e1ff',.3,emit=8),seg=8) for _ in range(50)]
    def up(t):
        fall=float(ss(t,5,6.35)); h=.34; z=(1-fall)*1.45+h+.03*sin(t*2.2); w=1-float(ss(t,5.9,6.7)); sw=sin(t*2.4)
        look=kf(t,(6.6,0),(7.0,-.45),(7.7,-.45),(8.15,.42),(8.9,.42),(9.3,0)); wow=float(kf(t,(5,.6),(6.3,1),(7.9,1),(8.4,.25))); 
        rea=float(kf(t,(8.35,0),(8.8,1),(9.5,1),(9.9,.7))); W2=V(cos(t*7),sin(t*7),0)*.06*w
        c.pose(loc=V(0,0,z),yaw=(1-fall)*-2.6+.12*sin(t*.9),tilt=(-.35*w,.12*w),hip=V(0,0,.56),lean=-.06+.04*sw,breath=t*2,head=(-.10-.12*rea*0,float(look),.05*sw),
           ftl=V(.11+.05*w,.05+.05*sw,.12),ftr=V(-.11-.05*w,.12-.05*sw,.16),fpl=(.5,.15),fpr=(.6,-.15),
           hl=V(.36,-.12,.98)*(1-rea)+V(.30,-.26,1.10)*rea+W2+V(0,0,.03*sw),hr=V(-.38,-.10,.96+.03*sw)-W2,fl=V(.75-.4*rea,-.35,.25+.5*rea),fr=V(-.8,-.35,.25),nl=V(0,-.3,-1)*(1-rea)+V(.2,-1,.2)*rea,nr=V(0,-.3,-1),cl=(.0,.12+.0*rea,.18+.6*rea,.22+.7*rea,.2+.8*rea),cr=(0,.1,.16,.2,.2),
           face=dict(open=.55*wow,wide=.78+.34*(1-wow),smile=.45+.4*(1-wow),up=1.0*wow+.35,ang=.1,lid=1.12*blink(t,(6.8,8.05,9.55)),gx=float(look)*.6,gz=.12))
        for i,e in enumerate(IC):
            x=np.array(P2[i]); k=pop(t,5.35+i*.11,.4)*(1+(.28*max(0,sin((t-8.85)*9))*math.exp(-(t-8.85)*3) if i==3 and t>8.85 else 0)); a=(1-ss(t,5.3+i*.1,6.6+i*.1))*2.2; q=rot(z=a)@(x*V(1,1,1)); e.location=q+V(0,0,.05*sin(t*1.8+i*1.7)); e.scale=(k*1.1,)*3; e.rotation_euler=(.12*sin(t*1.3+i),.10*sin(t*1.1+i*2),.45*sin(t*.9+i*1.3)*(1 if i!=8 else 3))
        for i,e in enumerate(pr): e.location=((-1,1)[i]*(.92-.0*t),.55+.25*i,1.98-.35*i+.05*sin(t*1.5+i*2)); e.rotation_euler=(0,.1*sin(t),(.5,-.5)[i]+.35*sin(t*1.1+i)); e.scale=(1.15*pop(t,5.9+.3*i),)*3
        for i,e in enumerate(B): e.location=((.18,-.33)[i],(.15,.5)[i],(2.0,1.98)[i]+.04*sin(t*2+i)); e.scale=(pop(t,6.5+.4*i)*1.1,)*3; e.rotation_euler=(.1*sin(t*2),.15*sin(t*1.7+i),0)
        for i,b in enumerate(st): r=random.Random(i); a=r.random()*6.28; R=r.uniform(.5,1.6); b.location=(cos(a+t*.2)*R,sin(a+t*.2)*R,(r.random()*3+t*(.25-1.8*(1-fall)))%3); 
        if sh=='a': x=ss(t,5,7.3); cam(o,(.75-.5*x,-4.3+.75*x,.75+.45*x),(0,0,min(z+.75,2.0)*.65+.48),32,(0,0,1.3),roll=.10*(1-x),shake=.008,t=t); o.data.dof.aperture_fstop=2.4
        else: x=(t-7.3)/2.7; cam(o,(-.75+1.35*x,-2.45+.18*x,1.38),(.02,0,1.40),34,(0,-.1,1.5),shake=.006,t=t); o.data.dof.aperture_fstop=1.8
    return up
def s3a():
    digital(); c=Char(); o=camera(); cyl(.42,.14,mat('pod','ff8c3a',.3,coat=.7),b=.02,seg=48); torus(.42,.012,mat('dl','3ad8ff'),loc=(0,0,.14))
    M=empty(); lathe([(.030,0),(.034,.03),(.050,.10),(.085,.19),(.140,.265),(.148,.27),(.140,.262),(.080,.18),(.028,.05),(.0001,.05)],mat('meg','ff4f62',.3,coat=.8),M); torus(.146,.010,mat('icw','ffffff',.3,coat=.5,emit=.6),M,(0,0,.268)); cyl(.040,.03,mat('icw'),M,(0,0,-.012)); hd=box(.03,.036,.11,mat('phb','20222e',.25,coat=.6),M,(0,0,.09),bev=.012); hd.rotation_euler[0]=pi/2; hd.location=(0,.0,.10)
    R=[torus(.15,.006,mat('onda','ffe04a',.3,emit=3.),seg=40) for _ in range(7)]
    cols=['7fd6ff','ffd166','b6f28a','ff9fc4','c7a6ff','ffb27a','8ff0dd']; FP=[(.62,-1.0,.13),(.33,-1.28,.10),(.02,-1.05,.11),(-.36,-1.22,.11),(-.66,-.85,.14),(.95,-.55,.13),(-.98,-.4,.13)]
    U=[fly(col=cols[i]) for i in range(7)]; pr=[product('E-BOOK','ff5a7a','ffd23f',s=1.25),product('CURSO','2f8bff','ff8c3a',s=1.25)]
    for x,y in((-.66,.30),(.68,.42)): cyl(.22,.5,mat('ped','7a4be0',.3,coat=.7),loc=(x,y,0),b=.02); torus(.22,.008,mat('dl'),loc=(x,y,.5))
    E=[icon(k,cc,s=.6,tile=False) for k,cc in(('heart','ff4f78'),('star','ffc21f'),('chat','2fb5ff'),('heart','ff4f78'),('bell','23c78a'),('star','ffc21f'))]
    def up(t):
        op,wd=talk(t); sh=float(kf(t,(10.2,0),(10.55,1),(12.0,1),(12.35,0))); b=abs(sin((t-10)*pi*1.6))*.02; d=nrm(V(.93,-.50,.16+.06*sin(t*3))); mp=V(.235,-.265,1.075+b); lw=float(kf(t,(12.05,0),(12.45,1)))
        mp=mp+V(-.02,-.02,-.30)*lw; wv=sin(t*8)*.05*lw
        c.pose(loc=V(0,0,.14),yaw=.10*sin(t*1.5),hip=V(.01*sin(t*4),0,.55+b),lean=-.08*sh+.05*lw,breath=t*2,head=(-.04*sh,.80*sh-.05*lw,-.05*lw),hl=mp+d*.085+V(.012,.035,-.115),fl=V(-.1,-.3,.95),nl=V(-.4,-.9,-.1),cl=(.75,.75,.8,.85,.9),pl=V(1,.2,-.9),
          hr=V(-.30,-.12,.62)*(1-sh)*(1-lw)+V(-.33,-.16,1.02)*sh+V(-.33+wv,-.16,1.14)*lw,fr=V(-.3,-.2,1),nr=V(.2,-1,.1),cr=(0,.05,.05,.05,.1),face=dict(open=op*1.25*sh+.45*lw*0+.30*lw,wide=wd*(1-lw)+1.2*lw,smile=.35+.5*lw,up=.6,lid=1.05*blink(t,(10.9,12.15)),low=.35*lw,gx=.2*sh,gz=0))
        z=d; x=nrm(np.cross(V(0,0,1),z)); M.matrix_world=c.root.matrix_world@M4(np.stack([x,np.cross(z,x),z],1),mp); Q=np.array(M.matrix_world); org=Q[:3,3]+Q[:3,2]*.27
        for i,r in enumerate(R):
            k=((t-10.5)*1.5-i*.33)
            if k<0 or t>12.9: r.scale=(0,0,0); continue
            k=k%2.31; q=k/1.0
            if q>1 or t-10.5>1.7+.0*i+.7: r.scale=(0,0,0); continue
            r.matrix_world=Matrix(Q.tolist())@M4(np.eye(3),(0,0,.27+q*.95),.8+q*2.0); r.scale*=1.
        for i,e in enumerate(E):
            k=(t-10.75-i*.27)/1.5
            if not 0<k<1: e.scale=(0,0,0); continue
            a=i*2.1; e.location=org+Q[:3,2]*k*1.0+V(cos(a)*.42*k,0,sin(a)*.2*k+.42*k); e.scale=(.62*min(1,k*5)*min(1,(1-k)*5),)*3; e.rotation_euler=(0,.3*sin(t*4+i),.4*sin(t*3+i))
        for i,e in enumerate(U):
            tr=float(ss(t,10.75+.09*i,11.15+.09*i)); x,y,z=FP[i]; face=math.atan2(-x,y*-1)*-1; f1=math.atan2(0-x,-(0-y)); j=abs(sin((t*2.6+i*.37)*pi))*.09*tr; e.location=(x,y,z+j); sq=1+.10*tr*cos((t*2.6+i*.37)*2*pi); e.scale=(1.12/sq**.5*1,1.12/sq**.5,1.12*sq); e.rotation_euler=(-.35*tr,0,(f1)*tr+(.5*sin(i*2.)+(.6 if i%2 else -.6))*(1-tr))
        for i,e in enumerate(pr): e.location=((-.66,.68)[i],(.30,.42)[i],.80+.03*sin(t*2+i*2)); e.rotation_euler=(0,0,(.35,-.35)[i]+.25*sin(t*1.4+i)); 
        x=ss(t,9.8,13.5); cam(o,(-.55+.75*x,-3.95+.45*x,1.02+.18*x),(.15,-.1,.86+.03*x),33,(0,-.2,1.2),shake=.006,t=t); o.data.dof.aperture_fstop=2.2
    return up
def s3b():
    digital(); c=Char(); o=camera(); gr=mat('phb','20222e',.25,coat=.6); T=empty(); T.location=(.56,-.80,0); torus(.175,.021,mat('ring','fff2dc',.3,emit=5.5),T).matrix_local=M4(rot(x=pi/2),(0,0,1.14)); ph,_=phone('laptop.png',T); ph.location=(0,.0,1.14); ph.rotation_euler[2]=pi
    cyl(.012,.72,gr,T,(0,0,.24)); T.rotation_euler[2]=-.60
    for i in range(3): a=i*2.09+.5; v=tube(np.array([(0,0,.36),(cos(a)*.1,sin(a)*.1,.2),(cos(a)*.22,sin(a)*.22,.01)]),.010,seg=8); mesh('tri',v,gridf(len(v)//8,8),gr,T)
    light('AREA',(.55,-.75,1.2),(0,0,1.15),13,'fff0dd',.35); eb=product('E-BOOK','ff5a7a','ffd23f',s=.72); ks=[('heart','ff4f78'),('chat','2fb5ff'),('heart','ff4f78'),('star','ffc21f'),('heart','ff7fb0'),('eye','2f6bff')]; E=[icon(*ks[i%6],tile=False) for i in range(16)]
    cyl(.75,.03,mat('tapd','ff8c3a',.8,sheen=.4),seg=64)
    rec=empty(T); 
    def up(t):
        op,wd=talk(t); a=sin(t*3.1); q=float(ss(t,13.3,13.7)); g=float(kf(t,(14.7,0),(15.1,1),(16.3,1))); b=.012*sin(t*6)
        c.pose(loc=V(-.12,0,.03),yaw=.42+.08*sin(t*1.4),hip=V(.015*a,0,.55+b),lean=.05+.04*sin(t*2.3),roll=.03*a,breath=t*2,head=(-.02+.05*sin(t*4.1),.05+.10*sin(t*1.9),.07*sin(t*2.3)),
          hr=V(-.33,-.24,.93+.03*a),fr=V(-.1,-.15,1),nr=V(.35,-.9,.1),cr=(.55,.35,.4,.42,.45),pr=V(-1,.3,-.6),
          hl=V(.26+.04*a,-.28,.86+.05*sin(t*3.1+1))*(1-g)+V(.02,-.36,.90+.02*sin(t*8))*g,fl=V(.35,-.7,.45)*(1-g)+V(-1,-.25,.15)*g,nl=V(-.2,-.4,.9)*(1-g)+V(0,.3,-1)*g,cl=(0,.05,.1+.8*g,.15+.8*g,.2+.75*g),
          face=dict(open=op*1.15+.10*(1-float(ss(t,14.9,14.95)))*0+(.28 if t>15.0 else 0)*float(ss(t,14.9,15.15)),wide=wd*(1+.12*g),smile=.65+.25*g,up=.45+.25*sin(t*2.7),lid=1.02*blink(t,(13.6,14.95,16.1)),low=.25+.25*g,gx=.06,gz=0.))
        eb.matrix_world=c.handm('r',(.0,.052,.105))@M4(rot(0,0,0),(0,0,.02),.72)
        for i,e in enumerate(E):
            r=random.Random(i*7+1); k=(t-13.55-i*.17)/1.9
            if not 0<k<1: e.scale=(0,0,0); continue
            e.location=V(.55,-.8,1.32)+V((r.random()-.62)*.95*k+.05*sin(t*5+i),.5*k*r.random(),1.05*k); s=(.42+.3*r.random())*min(1,k*6)*min(1,(1-k)*4); e.scale=(s,)*3; e.rotation_euler=(0,.35*sin(t*3+i),.5*sin(t*2+i))
        x=ss(t,13.1,16.7); cam(o,(-.55+.33*x,-3.80+.35*x,1.22),(.24,-.15,1.03),33,(0,-.12,1.2),shake=.007,t=t); o.data.dof.aperture_fstop=2.4
    return up
def s3c():
    digital(); c=Char(); o=camera(); n=5; X=[-1.0,-.5,0,.5,1.0]; H=[.22,.50,.84,1.22,1.66]; cs=['3aa0ff','23c78a','ffc21f','ff8c3a','ff4f78']; B=[]
    for i in range(n): e=empty(); e.location=(X[i],0,0); box(.42,.42,1.,mat('bar'+cs[i],cs[i],.25,coat=.9,emit=.18),e,(0,0,-.5),bev=.03); B.append(e)
    LT=[16.95,17.62,18.29,18.96]; EY=[icon('eye','2f6bff',tile=False) for _ in range(5)]; CO=[icon('coin','ffffff',tile=False) for _ in range(5)]; cf=[Confetti(16,LT[i]+.40,(X[i+1],-.1,H[i+1]+.55),i,1.1,.018) for i in range(4)]
    ar=[]; q=np.linspace(0,1,40); path=np.stack([-1.35+2.75*q,.5+0*q,.75+1.75*q**1.4+.09*np.sin(q*15)],-1); am=mat('seta','fff0a0',.3,emit=2.2); at=Tubes('seta',[tube(path,.032,ref=(0,1,0),seg=12)],12,am); tip=shape([[(-.8,-.6),(.9,0),(-.8,.6)]],.05,am,scale=.14,bev=.012); tipE=empty(); tip.parent=tipE; tip.location=(0,0,0)
    def ht(i,t): 
        t0=16.4 if i==0 else LT[i-1]-.35; return H[i]*max(.02,pop(t,t0-(.4 if i==0 else 0),.42)) if i else H[0]
    def up(t):
        hs=[ht(i,t) for i in range(n)]
        for e,h in zip(B,hs): e.location[2]=h
        i=sum(t>=a for a in LT); D=.42; x=X[i];z=hs[i];air=0.; k=1.
        if i>0 and t<LT[i-1]+D: k=(t-LT[i-1])/D; x=X[i-1]+(X[i]-X[i-1])*k; air=4*.26*k*(1-k); z=hs[i-1]*(1-k)+hs[i]*k+air
        lnd=(t-LT[i-1]-D) if i>0 else 9; sq=.075*math.exp(-lnd*7)*cos(lnd*13) if lnd>0 else 0; nxt=LT[i]-t if i<4 else 9; sq+=.085*float(ss(.22-nxt,0,.22)) if nxt<.22 else 0
        fin=float(ss(t,19.35,19.65)); ar_=sin(k*pi) if air else 0; yaw=1.0*(1-fin)+.05*sin(t*2); f=air/.26
        c.pose(loc=V(x,0,z),yaw=yaw,hip=V(0,0,.56-sq*1.6),lean=.12+sq*2.2-.10*fin,breath=t*3,head=(-.10-.06*fin,-.30*(1-fin),0),
          ftl=V(.08,-.10*f+.05*f*sin(k*pi*2),.07+.12*f),ftr=V(-.08,.12*f,.07+.05*f),fpl=(-.3*f,.15),fpr=(.5*f,-.15),
          hl=V(.30+.04*f,-.10-.12*f,.72+.30*f)*(1-fin)+V(.27,-.10,1.47)*fin,hr=V(-.30-.04*f,.02+.05*f,.72+.18*f)*(1-fin)+V(-.24,-.17,.60)*fin,fl=V(.3,-.5,.2)*(1-fin)+V(.1,0,1)*fin,fr=V(-.3,-.5,.1)*(1-fin)+V(.75,-.45,.0)*fin,nl=V(-1,0,.0)*(1-fin)+V(0,-1,.1)*fin,nr=V(1,0,0)*(1-fin)+V(0,.8,-.6)*fin,cl=(.8,.85,.9,.9,.9),cr=(.7,.8,.85,.85,.85),
          face=dict(open=.25+.25*f+.2*fin,wide=1.12,smile=.8,up=.5+.4*f,lid=1.05*blink(t,(17.3,18.7)),low=.3,gx=.1*(1-fin),gz=.10))
        for j in range(n):
            u=LT[j-1]+.42 if j else 16.55; e,g=EY[j],CO[j]; zz=H[j]+(1.62 if j else .0); s=1.0-float(ss(t,u-.02,u+.14)); X0=X[j]; r=0
            if j==0: e.scale=g.scale=(0,0,0); continue
            e.location=(X0+.0,-.02,zz+.04*sin(t*3+j)); e.scale=(1.15*s*pop(t,u-1.0,.35),)*3; e.rotation_euler=(0,0,.3*sin(t*3+j)); y=t-u; g.location=(X0,-.02,zz+.04+.16*pop(y,0,.5)); g.scale=(1.25*pop(t,u,.35),)*3; g.rotation_euler=(0,0,max(0,1-y/1.1)**2*12+.35*sin(t*2+j))
        pr=float(kf(t,(16.5,.06),(19.4,1))); m=np.linspace(0,pr,40); pp=np.stack([np.interp(m,q,path[:,a]) for a in range(3)],-1); at.set([tube(pp,.032,ref=(0,1,0),seg=12)]); dd=nrm(pp[-1]-pp[-4]); tipE.location=pp[-1]+dd*.05; tipE.rotation_euler=(0,-math.atan2(dd[2],dd[0]),0)
        for a in cf: a.up(t)
        cx=float(np.interp(t,[16.4,17.0,17.4,18.0,18.7,19.5,20],[-.85,-.75,-.42,.05,.5,.86,.90])); cz=float(np.interp(t,[16.4,17.0,17.4,18.0,18.7,19.5,20],[.95,1.0,1.18,1.5,1.85,2.32,2.38])); w=float(ss(t,19.3,20)); cam(o,(cx-.35+.2*w,-3.85+.75*w,cz+.12),(cx,0,cz),34,(cx,0,cz),shake=.007,t=t); o.data.dof.aperture_fstop=2.6
    return up
# ---------- final: quarto de dia ----------
def s4(sh):
    room(True); c=Char(); ph,_=phone('tel1.png'); o=camera(); L=V(0,-.70,.018); cf=[Confetti(46,21.45,(0,-.55,1.0),3,2.3),Confetti(46,22.75,(-.55,-.5,.8),5,2.3),Confetti(46,23.2,(.55,-.5,.8),6,2.3)]
    w=mat('icw','ffffff',.3,coat=.5,emit=.6); nt=empty(); shape([rrect(.62,.17,.06)],.04,w,nt,bev=.010); text('1ª venda!',.098,mat('verde','0a7a44',.4),nt,(.055,-.034,0),.006,.0006); k=icon('bag','23c78a',nt,s=.42); k.location=(-.235,-.03,0)
    E=[icon(*k,tile=False,s=.5) for k in(('heart','ff4f78'),('coin','ffffff'),('star','ffc21f'),('heart','ff7fb0'),('chat','2fb5ff'),('star','ffc21f'))]
    def up(t):
        r=float(ss(t,20.55,20.85)); j=hop(t,21.35,21.95,.26)+hop(t,22.65,23.0,.10)+hop(t,23.1,23.45,.10); cr=float(kf(t,(21.1,0),(21.3,1),(21.38,0),(21.93,0),(22.02,.8),(22.25,0))); ce=float(ss(t,21.32,21.5)); f=j/.26; bt=t*2.22*2*pi/1.; pw=float(kf(t,(23.55,0),(23.85,1)))
        dance=float(ss(t,22.3,22.6))*(1-pw); sw=sin((t-22.4)*2*pi*1.1)*dance
        hr=V(-.13,-.40,.80)*(1-ce)+V(-.30+.05*sw,-.13,1.42+.05*sw)*ce; hl=V(.23,-.10,.62)*(1-r)+V(.24,-.20,.98)*r; hl=hl*(1-ce)+V(.32+.05*sw,-.12,1.36-.08*sw)*ce
        hr=hr+V(-.20,-.20,0)*4*ce*(1-ce); hl=hl*(1-pw)+V(.17,-.30,.96-.05*sin((t-23.7)*7)*math.exp(-max(0,t-23.7)*1.5))*pw; hr=hr*(1-pw)+V(-.25,-.25,.98)*pw
        c.pose(loc=L+V(0,0,j),yaw=.10*sw,hip=V(.035*sw,0,.56-.13*cr-.015*abs(sw)),lean=.10*(1-r)+.18*cr-.10*ce*(1-pw)*(1-cr)+.03*pw,roll=.05*sw,breath=t*2.4,head=(.12*(1-ce)-.10*ce*(1-pw)+.05*pw,-.10*(1-ce)+.10*sw,.08*sw-.05*pw),
          ftl=V(.09+.05*f,.10*f,.07+.12*f),ftr=V(-.09-.05*f,.14*f,.07+.10*f),fpl=(.6*f,.15),fpr=(.6*f,-.15),
          hr=hr,fr=V(.15,-.25-.35*(1-ce),.95-.25*(1-ce)),nr=V(.12,.75,.62)*(1-ce)+V(.15,-1,0)*ce*1.,cr=(.75,.05,.05,.06,.08),pr=V(-.9,.3,-.7),hl=hl,fl=V(-.05,-.1,1),nl=V(-.3,-1,.1)*(1-pw)+V(-1,.2,0)*pw,cl=(.05+.75*max(ce,pw),.1+.85*max(ce,pw),.1+.85*max(ce,pw),.1+.85*max(ce,pw),.15+.8*max(ce,pw)),pl=V(.8,.6,-.6),
          face=dict(open=.10*(1-r)*0+.55*r*(1-ce)+(.75*ce)*(1-pw)+.0*pw,wide=1-.25*r*(1-ce)+.22*ce,smile=.05*(1-r)+.3*r*(1-ce)+.85*ce,up=.1+1.1*r-.55*pw,ang=-.25*pw,lid=(.88+.30*r-.12*ce)*blink(t,(20.3,22.2,23.6,24.5)),low=.1+.45*ce,gx=-.05,gz=-.35*(1-ce)+.0*pw))
        ph.matrix_world=c.handm('r',(.004,.036,.090))
        for a in cf: a.up(t)
        s=pop(t,20.55 if sh=='a' else 22.0,.45); nt.scale=(s*1.05,)*3; nt.location=(0,-.80,1.80+.02*sin(t*3)) if sh=='a' else (0,-.62,1.82+.02*sin(t*3)); nt.rotation_euler=(0,.04*sin(t*3),.12*sin(t*2))
        for i,e in enumerate(E):
            k=((t-21.6)*.62+i*.31)%1; g=float(ss(t,21.6,21.9)); a=1 if i%2 else -1; e.location=(a*(.30+.14*(i%3)+.03*sin(t*4+i)),-.35-.1*(i%2),.75+1.15*k); e.scale=(.50*g*min(1,k*6)*min(1,(1-k)*4),)*3; e.rotation_euler=(0,.2*sin(t*3+i),.6*sin(t*2+i))
        if sh=='a': x=ss(t,19.8,22.6); cam(o,(-.65+.45*x,-4.15+.15*x,1.0),(0,-.5,.98),35,(0,-.7,1.1),shake=.006,t=t); o.data.dof.aperture_fstop=2.
        else: x=ss(t,22.4,25.2); cam(o,(.42-.30*x,-3.10+.50*x,1.28),(0,-.6,1.33),35,(0,-.8,1.25),shake=.006,t=t); o.data.dof.aperture_fstop=1.7
    return up
def s5():
    room(True); c=Char(); o=camera(); L=V(0,-.70,.018); C=V(0,-2.62,1.24); w=mat('icw','ffffff',.3,coat=.5,emit=.6)
    bb=empty(); shape([bubble(.66,.24,.09)],.05,mat('bubl','e3073f',.35,coat=.6,emit=.12),bb,bev=.014); text('EU QUERO',.170,w,bb,(0,-.043,0),.012,.0008)
    E=[icon(*k,tile=False) for k in(('heart','ff4f78'),('chat','2fb5ff'),('heart','ff7fb0'),('star','ffc21f'))]; cf=Confetti(50,28.0,(0,-.45,.9),9,2.4)
    def up(t):
        op,wd=talk(t); pt=float(kf(t,(25.05,0),(25.4,1),(26.0,1),(26.35,0))); dn=float(kf(t,(26.45,0),(26.8,1),(28.0,1),(28.3,0))); th=float(ss(t,28.05,28.4)); a=sin(t*3.); bob=abs(sin((t-26.6)*pi*2.0))*.045*dn; rest=max(0,1-pt-dn-th)
        hr=V(-.25,-.22,.92+.02*a)*rest+V(-.20,-.40,1.0)*pt+V(-.29,-.36,.93-bob)*dn+V(-.30,-.34,1.00+.012*sin(t*7))*th
        fr=V(-.2,-.6,.6)*rest+V(.16,-1,.22)*pt+V(.12,-.30,-1)*dn+V(.95,-.35,.0)*th; nr=V(.3,-.4,.8)*rest+V(.1,-.1,-1)*pt+V(.45,.8,-.2)*dn+V(-.1,.9,-.0)*th
        ix=.1*rest+0*pt+0*dn+.92*th; oc=.25*rest+.95*(pt+dn+th); tb=.1*rest+.8*(pt+dn)-1.*th
        wk=float(kf(t,(28.75,0),(28.86,1),(29.15,1),(29.3,0)))
        c.pose(loc=L,yaw=.05*sin(t*1.1),hip=V(.012*a,0,.56),lean=.06+.06*pt+.02*sin(t*2.6),roll=.03*sin(t*1.7),breath=t*2.2,head=(-.03+.06*sin(t*3.7)*(t<28)+.06*dn*0,.06*sin(t*1.6),.07*sin(t*2.1)-.10*th),
          hr=hr,fr=fr,nr=nr,cr=(tb,ix,oc,oc,oc),pr=V(-1,.2,-.6),hl=V(.27,-.22,.90+.02*sin(t*2.6))*(1-dn*.0),fl=V(.25,-.65,.5),nl=V(-.25,-.3,.9),cl=(0,.12,.18,.22,.28),pl=V(1,.3,-.6),
          face=dict(open=op*1.15+.22*float(ss(t,27.75,28.)),wide=wd*1.05+.1*th,smile=.6+.3*float(ss(t,27.7,28.)),up=.45+.35*sin(t*2.9)*(t<28)+.2*th,lid=1.0*blink(t,(25.2,26.4,27.75)),low=.2+.25*th,gx=-.02,gz=.0))
        if wk>0: 
            L_=c.eyes[0][2]; L_[0].rotation_euler[0]=L_[0].rotation_euler[0]*(1-wk)+math.radians(18)*wk; L_[1].rotation_euler[0]=L_[1].rotation_euler[0]*(1-wk)+math.radians(4)*wk
        s=pop(t,26.0,.5)*(1+.06*max(0,sin((t-26.6)*pi*4))*dn); bb.scale=(s,)*3; bb.location=(.02,-.78,1.775+.012*sin(t*3)); bb.rotation_euler=(0,.03*sin(t*4)+(1-min(1,s))*.5,.08*sin(t*2))
        for i,e in enumerate(E): k=((t-26.3)*.55+i*.25)%1; g=float(ss(t,26.3,26.6)); x=1 if i%2 else -1; e.location=(x*(.33+.03*sin(t*4+i)),-.45,.85+1.0*k); e.scale=(.38*g*min(1,k*6)*min(1,(1-k)*4),)*3; e.rotation_euler=(0,.2*sin(t*3+i),.5*sin(t*2+i))
        cf.up(t); x=ss(t,24.9,26.4); y=ss(t,27.8,30); cam(o,(.10*(1-x),-2.45-.55*x+.18*y,1.24+.08*x),(0,-.7,1.20+.13*x),35,(0,-.92,1.22),shake=.005,t=t); o.data.dof.aperture_fstop=1.8
    return up
SHOTS=[('1a',0,2.3,lambda:s1a('a')),('1b',2.3,3.45,lambda:s1a('b')),('1c',3.45,5,lambda:s1a('c')),('2a',5,7.3,lambda:s2('a')),('2b',7.3,10,lambda:s2('b')),('3a',10,13.3,s3a),('3b',13.3,16.4,s3b),('3c',16.4,20,s3c),('4a',20,22.4,lambda:s4('a')),('4b',22.4,25,lambda:s4('b')),('5',25,30,s5)]
