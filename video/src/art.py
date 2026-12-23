"""Texturas das telas, janelas e pôsteres, desenhadas por código."""
from PIL import Image,ImageDraw,ImageFont,ImageFilter; import os,random,math
D=os.path.dirname(os.path.abspath(__file__)); A=D+'/../assets/'; F=lambda s,b='Black':ImageFont.truetype(f'{D}/../fonts/Poppins-{b}.ttf',s)
def grad(w,h,cs):
    im=Image.new('RGB',(1,len(cs))); [im.putpixel((0,i),c) for i,c in enumerate(cs)]; return im.resize((w,h),Image.BICUBIC)
def phone(name,big,lab,cs,ok):
    im=grad(540,1100,cs); d=ImageDraw.Draw(im); d.text((270,130),'Minhas vendas',font=F(48,'ExtraBold'),fill='white',anchor='mm')
    d.rounded_rectangle((40,220,500,640),50,fill=(255,255,255)); d.text((270,390),big,font=F(230 if len(big)<2 else 150),fill=(232,69,60) if not ok else (20,170,100),anchor='mm'); d.text((270,560),lab,font=F(60),fill=(60,60,90),anchor='mm')
    for i in range(3):
        y=700+i*115; d.rounded_rectangle((40,y,500,y+90),28,fill=tuple(int(c*.75+60) for c in cs[0])); d.ellipse((62,y+20,112,y+70),fill=(255,255,255)); d.rounded_rectangle((135,y+34,(300,420,350)[i],y+56),10,fill=(200,205,230))
    im.save(A+name)
phone('tel0.png','0','vendas',[(48,60,120),(28,32,72)],0); phone('tel1.png','1ª','venda!',[(20,190,140),(20,90,150)],1)
random.seed(3)
im=grad(600,800,[(10,16,52),(26,38,96),(60,66,140)]); d=ImageDraw.Draw(im)
for _ in range(70): x,y,r=random.random()*600,random.random()*560,random.choice([1,2,2,3]); d.ellipse((x-r,y-r,x+r,y+r),fill=(235,240,255))
g=Image.new('RGB',im.size); ImageDraw.Draw(g).ellipse((360,110,500,250),fill=(120,130,170)); im=Image.composite(im,im,Image.new('L',im.size)); from PIL import ImageChops; im=ImageChops.add(im,g.filter(ImageFilter.GaussianBlur(40))); d=ImageDraw.Draw(im); d.ellipse((380,130,480,230),fill=(255,250,225))
def city(d,c,lit):
    x=0
    while x<600:
        w=random.randint(50,100); h=random.randint(110,270); d.rectangle((x,800-h,x+w,800),fill=c)
        for a in range(x+10,x+w-14,20):
            for b in range(800-h+14,790,26):
                if random.random()<.45: d.rectangle((a,b,a+9,b+12),fill=lit)
        x+=w+4
city(d,(16,20,48),(255,205,110)); im.save(A+'noite.png')
random.seed(3); im=grad(600,800,[(90,180,245),(170,220,250),(255,225,170)]); d=ImageDraw.Draw(im)
for x,y in((120,180),(400,300),(250,420)):
    for a,b,r in((0,0,45),(50,-15,55),(105,0,42)): d.ellipse((x+a-r,y+b-r*.8,x+a+r,y+b+r*.6),fill=(255,255,255))
city(d,(225,150,120),(255,235,190)); im.save(A+'dia.png')
im=grad(500,700,[(255,120,90),(250,70,130)]); d=ImageDraw.Draw(im); d.polygon([(250,120),(330,330),(250,300),(170,330)],fill='white'); d.polygon([(215,340),(250,480),(285,340)],fill=(255,210,80)); d.text((250,590),'FOCO',font=F(110),fill='white',anchor='mm'); im.save(A+'poster1.png')
im=grad(500,500,[(40,60,140),(30,160,190)]); d=ImageDraw.Draw(im); d.polygon([(0,500),(180,190),(300,380),(370,290),(500,500)],fill=(16,40,90)); d.polygon([(180,190),(135,268),(180,250),(228,265)],fill='white'); d.ellipse((340,70,420,150),fill=(255,220,120)); im.save(A+'poster2.png')
im=grad(700,440,[(70,50,190),(230,70,170)]); d=ImageDraw.Draw(im); d.text((350,90),'MEU CONTEÚDO',font=F(58),fill='white',anchor='mm'); d.rounded_rectangle((60,160,390,380),24,fill='white'); d.polygon([(190,210),(190,330),(290,270)],fill=(232,69,100)); [d.rounded_rectangle((430,170+i*75,640-i*40,215+i*75),16,fill=(255,210,80)) for i in range(3)]; im.save(A+'laptop.png')
