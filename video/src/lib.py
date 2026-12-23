"""Utilitários de modelagem, materiais e animação (Blender/bpy)."""
import bpy, math, os, numpy as np
from mathutils import Matrix, Vector
HERE=os.path.dirname(os.path.abspath(__file__)); FONT=os.path.join(HERE,'../fonts/Poppins-Black.ttf')
V=lambda *a:np.array(a,float)
nrm=lambda v:np.asarray(v,float)/(np.linalg.norm(v)+1e-12)
def ss(x,a=0.,b=1.):
    x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
def kf(t,*ks):
    """interpolação suave entre chaves (tempo, valor)"""
    if t<=ks[0][0]: return np.asarray(ks[0][1],float)
    for (a,x),(b,y) in zip(ks,ks[1:]):
        if t<b: return np.asarray(x,float)+(np.asarray(y,float)-np.asarray(x,float))*ss(t,a,b)
    return np.asarray(ks[-1][1],float)
def pop(t,t0,d=.45):
    """entrada elástica 0->1 com overshoot"""
    x=(t-t0)/d
    if x<=0: return 0.
    if x>=2.5: return 1.
    return 1-math.exp(-5*x)*math.cos(7.5*x)
def rot(x=0,y=0,z=0):
    cx,sx,cy,sy,cz,sz=math.cos(x),math.sin(x),math.cos(y),math.sin(y),math.cos(z),math.sin(z)
    return np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])
def M4(R=np.eye(3),p=(0,0,0),s=1.):
    m=np.eye(4); m[:3,:3]=np.asarray(R)*s; m[:3,3]=p; return Matrix(m.tolist())
def srgb(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
_m={}
def mat(name,col='ffffff',rough=.5,emit=0,metal=0,sss=0,coat=0,bump=None,sheen=0):
    if name in _m: return _m[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=next(x for x in n.nodes if x.type=='BSDF_PRINCIPLED'); c=srgb(col)
    I=b.inputs; I['Base Color'].default_value=c; I['Roughness'].default_value=rough; I['Metallic'].default_value=metal
    if emit: I['Emission Color'].default_value=c; I['Emission Strength'].default_value=emit
    if emit and name not in('ring','cup','bulb'): m.cycles.emission_sampling='NONE'
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(1,.35,.2); I['Subsurface Scale'].default_value=.02
    if coat: I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.08
    if sheen: I['Sheen Weight'].default_value=sheen
    if bump:
        t=n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=bump[0]; t.inputs['Detail'].default_value=3
        u=n.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump[1]; u.inputs['Distance'].default_value=.01
        co=n.nodes.new('ShaderNodeTexCoord'); n.links.new(co.outputs['Object'],t.inputs['Vector'])
        n.links.new(t.outputs[0],u.inputs['Height']); n.links.new(u.outputs[0],I['Normal'])
    _m[name]=m; return m
def imgmat(name,path,strength=1.):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; n.nodes.clear()
    i=n.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(path); e=n.nodes.new('ShaderNodeEmission'); o=n.nodes.new('ShaderNodeOutputMaterial')
    e.inputs['Strength'].default_value=strength; n.links.new(i.outputs[0],e.inputs[0]); n.links.new(e.outputs[0],o.inputs[0]); return m
def link(o,parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent=parent
    return o
def empty(parent=None): return link(bpy.data.objects.new('e',None),parent)
def mesh(name,v,f,mats,parent=None,smooth=True,mi=None):
    me=bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(),[],[tuple(map(int,x)) for x in f])
    for m in (mats if isinstance(mats,(list,tuple)) else [mats]): me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if mi is not None: me.polygons.foreach_set('material_index',np.asarray(mi,dtype=np.int32))
    me.update(); return link(bpy.data.objects.new(name,me),parent)
def setv(o,v):
    o.data.vertices.foreach_set('co',np.asarray(v,dtype=np.float32).ravel()); o.data.update()
def gridf(n,m,off=0,close=True):
    f=[]
    for i in range(n-1):
        for j in range(m if close else m-1):
            k=(j+1)%m; f.append((off+i*m+j,off+i*m+k,off+(i+1)*m+k,off+(i+1)*m+j))
    return f
def tube(P,rx,ry=None,ref=(1,0,0),seg=16,cap=4,capk=1.):
    """tubo com pontas arredondadas ao longo de P; devolve anéis (n*seg,3)"""
    P=np.asarray(P,float); n=len(P); rx=np.broadcast_to(rx,(n,)).astype(float); ry=rx if ry is None else np.broadcast_to(ry,(n,)).astype(float)
    T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-12
    X=[];r=nrm(ref)
    for q in T:
        x=r-q*(r@q)
        if np.linalg.norm(x)<1e-3: x=np.cross(q,V(.3,.5,.8))
        r=nrm(x); X.append(r)
    X=np.array(X); Y=np.cross(T,X)
    if cap:
        th=np.linspace(math.pi/2,0,cap+1)[:-1]
        def c(i,sg,th): 
            m=min(rx[i],ry[i])*capk; return P[i]+sg*T[i]*(m*np.sin(th))[:,None],np.maximum(np.cos(th),.02)
        a,ka=c(0,-1,th); b,kb=c(-1,1,th[::-1])
        P=np.vstack([a,P,b]); rx=np.r_[ka*rx[0],rx,kb*rx[-1]]; ry=np.r_[ka*ry[0],ry,kb*ry[-1]]
        X=np.vstack([np.repeat(X[:1],cap,0),X,np.repeat(X[-1:],cap,0)]); Y=np.vstack([np.repeat(Y[:1],cap,0),Y,np.repeat(Y[-1:],cap,0)])
    a=np.linspace(0,2*math.pi,seg,endpoint=False)
    v=P[:,None]+X[:,None]*(np.cos(a)[None,:,None]*rx[:,None,None])+Y[:,None]*(np.sin(a)[None,:,None]*ry[:,None,None])
    return v.reshape(-1,3)
class Tubes:
    """malha única feita de vários tubos, com topologia fixa e vértices atualizáveis"""
    def __init__(s,name,vs,seg,m,parent=None):
        f=[];o=0
        for v in vs: f+=gridf(len(v)//seg,seg,o); o+=len(v)
        s.o=mesh(name,np.vstack(vs),f,m,parent)
    def set(s,vs): setv(s.o,np.vstack(vs))
def smoothpath(P,n=16,k=.35):
    """polilinha a-b-c com a dobra arredondada"""
    a,b,c=[np.asarray(x,float) for x in P]; p=b+(a-b)*k; q=b+(c-b)*k; out=[]
    for i in range(n):
        t=i/(n-1)
        if t<.36: out.append(a+(p-a)*t/.36)
        elif t<.64:
            u=(t-.36)/.28; out.append((1-u)**2*p+2*u*(1-u)*b+u*u*q)
        else: out.append(q+(c-q)*(t-.64)/.36)
    return np.array(out)
def ik(a,c,l1,l2,pole):
    a=np.asarray(a,float);c=np.asarray(c,float); d=c-a; L=np.linalg.norm(d); m=(l1+l2)*.998
    if L>m: c=a+d*m/L; L=m
    L=max(L,abs(l1-l2)+.01); u=nrm(d); x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(l1*l1-x*x,0)); p=np.asarray(pole,float); p=nrm(p-u*(p@u))
    return a+u*x+p*h,c
def sphere(r,m,parent=None,loc=(0,0,0),sc=(1,1,1),seg=32,name='s'):
    n=seg//2+1; th=np.linspace(.0005,math.pi-.0005,n); a=np.linspace(0,2*math.pi,seg,endpoint=False)
    v=np.stack([np.sin(th)[:,None]*np.cos(a),np.sin(th)[:,None]*np.sin(a),np.cos(th)[:,None]*np.ones(seg)],-1).reshape(-1,3)*r
    o=mesh(name,v*np.array(sc),gridf(n,seg),m,parent); o.location=loc; return o
def box(sx,sy,sz,m,parent=None,loc=(0,0,0),bev=.02,rz=0,segs=4):
    x,y,z=sx/2,sy/2,sz/2; v=[(a*x,b*y,c*z) for a in(-1,1) for b in(-1,1) for c in(-1,1)]
    o=mesh('box',v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,parent,smooth=bool(bev))
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=min(bev,min(sx,sy,sz)*.49); b.segments=segs; b.harden_normals=True
    o.location=loc; o.rotation_euler[2]=rz; return o
def lathe(prof,m,parent=None,loc=(0,0,0),seg=32):
    a=np.linspace(0,2*math.pi,seg,endpoint=False)
    v=[(r*math.cos(x),r*math.sin(x),z) for r,z in prof for x in a]; o=mesh('lathe',v,gridf(len(prof),seg),m,parent); o.location=loc; return o
def cyl(r,h,m,parent=None,loc=(0,0,0),b=.006,seg=32):
    b=min(b,h*.45,r*.9); return lathe([(.0001,0),(r-b*1.08,0),(r-b,0),(r-b*.3,b*.3),(r,b),(r,h-b),(r-b*.3,h-b*.3),(r-b,h),(r-b*1.08,h),(.0001,h)],m,parent,loc,seg)
def torus(R,r,m,parent=None,loc=(0,0,0),seg=48):
    a=np.linspace(0,2*math.pi,seg,endpoint=False);b=np.linspace(0,2*math.pi,12,endpoint=False)
    v=[((R+r*math.cos(y))*math.cos(x),(R+r*math.cos(y))*math.sin(x),r*math.sin(y)) for x in a for y in b]
    f=[(i*12+j,((i+1)%seg)*12+j,((i+1)%seg)*12+(j+1)%12,i*12+(j+1)%12) for i in range(seg) for j in range(12)]
    o=mesh('torus',v,f,m,parent); o.location=loc; return o
def shape(polys,depth,m,parent=None,loc=(0,0,0),bev=.008,scale=1.):
    """forma 2D (plano XZ, frente em -Y) extrudada com chanfro"""
    c=bpy.data.curves.new('shape','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=depth/2; c.bevel_depth=bev; c.bevel_resolution=3
    for p in polys:
        s=c.splines.new('POLY'); s.points.add(len(p)-1); s.use_cyclic_u=True
        for q,(x,y) in zip(s.points,p): q.co=(x*scale,y*scale,0,1)
    c.materials.append(m); o=link(bpy.data.objects.new('shape',c),parent); o.rotation_euler[0]=math.pi/2; o.location=loc; return o
def heart(n=48):
    return [(16*math.sin(a)**3/17,(13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a)+2.5)/17) for a in np.linspace(0,2*math.pi,n,endpoint=False)+math.pi/n if abs(a-math.pi)>.30 and min(a,2*math.pi-a)>.12]
def rrect(w,h,r,n=8):
    p=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1): a=math.radians(a0+90*i/n); p.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return p
def circ(r,cx=0,cy=0,n=40): return [(cx+r*math.cos(a),cy+r*math.sin(a)) for a in np.linspace(0,2*math.pi,n,endpoint=False)]
def bubble(w,h,r):
    p=rrect(w,h,r); k=2*9+9  # cauda na base esquerda
    i=next(i for i,(x,y) in enumerate(p) if y<=-h/2+1e-6 and x<0)
    return p[:i+1]+[(-w*.30,-h/2-h*.28),(-w*.08,-h/2)]+p[i+1:]
def text(s,size,m,parent=None,loc=(0,0,0),depth=.02,bev=.004):
    c=bpy.data.curves.new('txt','FONT'); c.body=s; c.size=size; c.font=bpy.data.fonts.load(FONT,check_existing=True); c.space_character=1.04; c.align_x='CENTER'; c.align_y='CENTER'
    c.extrude=depth/2; c.bevel_depth=bev; c.bevel_resolution=2; c.materials.append(m)
    o=link(bpy.data.objects.new('txt',c),parent); o.rotation_euler[0]=math.pi/2; o.location=loc; return o
def quad(w,h,m,parent=None,loc=(0,0,0)):
    """retângulo com UV no plano XZ, voltado para -Y"""
    o=mesh('quad',[(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[(0,1,2,3)],m,parent,False)
    u=o.data.uv_layers.new(); 
    for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): u.data[i].uv=c
    o.location=loc; return o
def light(kind,loc,target,power,col,size=1.,parent=None):
    l=bpy.data.lights.new('l',kind); l.energy=power; l.color=srgb(col)[:3]
    if kind=='AREA': l.size=size
    elif kind=='SUN': l.angle=size
    else: l.shadow_soft_size=size
    o=link(bpy.data.objects.new('l',l),parent); o.location=loc; aim(o,target); return o
def aim(o,target,roll=0):
    d=Vector(target)-Vector(o.location); q=d.to_track_quat('-Z','Y'); o.rotation_euler=(q.to_matrix()@Matrix.Rotation(roll,3,'Z')).to_euler()
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear()
def camera():
    c=bpy.data.cameras.new('c'); c.sensor_fit='VERTICAL'; c.sensor_height=24; o=link(bpy.data.objects.new('c',c)); bpy.context.scene.camera=o; c.dof.use_dof=True; c.dof.aperture_fstop=2.; return o
def cam(o,loc,tgt,lens=35,focus=None,roll=0,shake=0,t=0):
    loc=np.asarray(loc,float)+shake*V(math.sin(t*1.3)+.4*math.sin(t*2.9),0,math.sin(t*1.7+1)+.4*math.sin(t*3.3)); o.location=loc; o.data.lens=lens; aim(o,tgt,roll)
    o.data.dof.focus_distance=float(np.linalg.norm(loc-np.asarray(tgt if focus is None else focus)))
