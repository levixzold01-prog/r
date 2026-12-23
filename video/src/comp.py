"""Pós: brilho, transições, vinheta e legendas dinâmicas; codifica o MP4.  comp.py QUADROS SAIDA [quadros p/ amostra]"""
import sys,os,json,math,subprocess,numpy as np,cv2; from PIL import Image,ImageDraw,ImageFont
H=os.path.dirname(os.path.abspath(__file__)); A=H+'/../assets/'; W_,H_=1080,1920; FPS=24; src,out=sys.argv[1:3]
F=ImageFont.truetype(H+'/../fonts/Poppins-Black.ttf',84); FB=ImageFont.truetype(H+'/../fonts/Poppins-Black.ttf',128)
P=json.load(open(A+'palavras.json')); KEY={'nada','acontece?','problema','produto,','maneira','divulga.','atenção,','interesse','venda.','começar?','eu','quero','link!','oportunidades','transformar'}
C=[]  # blocos de até 3 palavras curtas
for g in P:
    cur=[]
    for i,w in enumerate(g):
        L=sum(len(x[0]) for x in cur)+len(cur)
        if cur and (L+len(w[0])>15 or len(cur)>=3 or cur[-1][0][-1] in ',?.' or w[0]=='EU' or cur[-1][0]=='QUERO'): C.append(cur); cur=[]
        cur.append(w)
    C.append(cur)
E=[]
for i,c in enumerate(C): n=C[i+1][0][1] if i+1<len(C) else 99; E.append((c[0][1]-.05,min(n-.05,c[-1][2]+.40)))
_c={}
def word(s,col,big):
    k=(s,col,big)
    if k not in _c:
        f=FB if big else F; b=f.getbbox(s,stroke_width=12); im=Image.new('RGBA',(b[2]-b[0]+30,f.size+80),(0,0,0,0)); d=ImageDraw.Draw(im); d.text((15-b[0],24),s,font=f,fill=(0,0,0,110),stroke_width=12,stroke_fill=(0,0,0,110)); 
        im2=Image.new('RGBA',im.size,(0,0,0,0)); ImageDraw.Draw(im2).text((15-b[0],16),s,font=f,fill=col,stroke_width=10,stroke_fill=(24,14,52,255)); im.alpha_composite(im2); _c[k]=im
    return _c[k]
def captions(im,t):
    for c,(a,b) in zip(C,E):
        if not a<=t<b: continue
        big=c[0][0]=='EU'; ws=[word(w[0].upper(),((255,214,60,255) if w[0].lower() in KEY else (255,255,255,255)) if t>=w[1]-.04 else (255,255,255,255),big) for w in c]; gap=-14 if not big else -4
        tot=sum(w.width for w in ws)+gap*(len(ws)-1); fit=min(1,960/tot); x=W_/2-tot*fit/2; y=1395
        for w,s in zip(c,ws):
            q=(t-w[1]+.05)/.26; 
            if q>0:
                z=fit*(1-math.exp(-5*q)*math.cos(6*q)) if q<2.5 else fit; act=w[1]-.04<=t<w[2]+.04; z*=1.07 if act else 1; k=s.resize((max(1,int(s.width*z)),max(1,int(s.height*z))),Image.BICUBIC); 
                cx=x+s.width*fit/2; im.alpha_composite(k,(max(0,int(cx-k.width/2)),int(y-k.height/2+max(0,1-q)*26)))
            x+=(s.width+gap)*fit
yy,xx=np.mgrid[0:H_,0:W_].astype(np.float32); vig=(1-.30*np.clip((((xx/W_-.5)/.75)**2+((yy/H_-.5)/.72)**2),0,1)**1.4)[...,None]
WH=[(10,1),(13.3,-1),(16.4,1),(25,-1)]; FL=[(5,(255,250,225)),(20,(225,248,255))]  # chicotes de câmera e clarões (BGR)
rng=np.random.default_rng(0); GR=[cv2.GaussianBlur(rng.normal(0,1,(H_,W_)).astype(np.float32),(0,0),.8)[...,None]*3.2 for _ in range(6)]
def frame(f):
    t=f/FPS; a=cv2.imread(f'{src}/{f:04d}.png').astype(np.float32); a=cv2.resize(a,(W_,H_),interpolation=cv2.INTER_LANCZOS4); a=np.clip(a,0,255); a=a+.35*(a-cv2.GaussianBlur(a,(0,0),2.2))
    s=cv2.resize(a,(W_//4,H_//4),interpolation=cv2.INTER_AREA); h=np.clip(s-170,0,None)*1.3; h=h*(s.max(2,keepdims=True)>185); g=cv2.GaussianBlur(h,(0,0),6)*.45+cv2.GaussianBlur(h,(0,0),24)*.45; a=a+cv2.resize(g,(W_,H_),interpolation=cv2.INTER_LINEAR)*.75
    for c,d in WH:
        q=(t+.5/FPS-c)/.17
        if abs(q)<1:
            e=(1-abs(q))**2; k=int(2+560*e); a=cv2.blur(np.roll(a,int(d*(-q if q<0 else -q)*0+d*np.sign(q)*-330*e),1),(k|1,1),borderType=cv2.BORDER_REFLECT)
    for c,col in FL:
        q=t+.5/FPS-c; e=max(0,1+q/.42)**2.2 if q<0 else max(0,1-q/.60)**1.8
        if e>0:
            if q<0:  # mergulho: zoom radial para dentro da luz
                acc=np.zeros_like(a); 
                for i in range(8): z=1+e*.55*(1+i/8*.35); M=cv2.getRotationMatrix2D((W_/2,H_*.52),e*5,z); acc+=cv2.warpAffine(a,M,(W_,H_),borderMode=cv2.BORDER_REFLECT)
                a=acc/8
            a=a*(1-e)+np.array(col,np.float32)*e
    y=a@np.array([.114,.587,.299],np.float32); a=y[...,None]+(a-y[...,None])*1.20; a=np.clip(a,0,255)/255; a=255*(a+.10*np.sin((a-.5)*2*np.pi)*.5+.015)
    a=a*vig+GR[f%6]; 
    if t>29.75: a=a*max(0,1-(t-29.75)/.25*.5)
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8)[...,::-1]).convert('RGBA'); captions(im,t); return im.convert('RGB')
if __name__=='__main__':
    if len(sys.argv)>3:
        os.makedirs(out,exist_ok=True); [frame(int(f)).save(f'{out}/{int(f):04d}.png') for f in sys.argv[3].split(',')]; sys.exit()
    from multiprocessing import Pool
    cv2.setNumThreads(1); p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W_}x{H_}','-r',str(FPS),'-i','-','-i',A+'mix.wav','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-vf','scale=out_color_matrix=bt709','-c:a','aac','-b:a','192k','-af','loudnorm=I=-14:TP=-1.2:LRA=9','-ar','48000','-t','30','-movflags','+faststart',out],stdin=subprocess.PIPE)
    with Pool(3) as q:
        for im in q.imap(frame,range(720),chunksize=4): p.stdin.write(im.tobytes())
    p.stdin.close(); sys.exit(p.wait())
