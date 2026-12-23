"""render.py SAIDA LARGURA AMOSTRAS THREADS quadros...  (quadros: lista '12,40' ou 'todos:i/n')"""
import sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scenes import *
out,wd,spp,th,fr=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]; FPS=24
os.makedirs(out,exist_ok=True)
if fr.startswith('todos'): i,n=map(int,fr.split(':')[1].split('/')); st=int(os.environ.get('PASSO','1')); F=[f for k,f in enumerate(range(0,720,st)) if k%n==i]
else: F=[int(x) for x in fr.split(',')]
for name,a,b,fn in SHOTS:
    fs=[f for f in F if a-1e-6<=f/FPS<b-1e-6 and not os.path.exists(f'{out}/{f:04d}.png')]
    if not fs: continue
    reset(); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=float(os.environ.get('ADT','.03')); c.use_denoising=True; c.denoising_quality='FAST'; c.denoising_prefilter='FAST'; c.use_light_tree=False; c.max_bounces=4; c.diffuse_bounces=2; c.glossy_bounces=2; c.transmission_bounces=1; c.caustics_reflective=c.caustics_refractive=False; c.sample_clamp_indirect=4
    s.render.use_persistent_data=True; s.render.threads_mode='FIXED'; s.render.threads=th; s.render.resolution_x=wd; s.render.resolution_y=wd*16//9; s.view_settings.view_transform='AgX'
    try: s.view_settings.look='AgX - Punchy'
    except Exception as e: print(e)
    s.view_settings.exposure=.85 if name[0]=='1' else .5; up=fn()
    for f in fs:
        t=time.time(); up(f/FPS); s.render.filepath=f'{out}/tmp{f:04d}.png'; bpy.ops.render.render(write_still=True); os.rename(f'{out}/tmp{f:04d}.png',f'{out}/{f:04d}.png'); print('FRAME',name,f,round(time.time()-t,2),flush=True)
