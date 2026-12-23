import json,re
S=json.load(open('starts.json'));L=json.load(open('lines.json'))
C={"NARRADOR":"&HFFFFFF","BIA":"&HC88CFF","LÉO":"&HFFB45A","VOZ NA PORTA":"&H3C3CFF","MÃE?":"&H3C3CFF","MÃE":"&HA0E65A","MÃE (TELEFONE)":"&HA0E65A"}
H="""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: C,Montserrat Black,90,&H00FFFFFF,&H00FFFFFF,&H00100808,&H80000000,0,0,0,0,100,100,0,0,1,8,4,5,60,60,0,1
Style: N,Montserrat Black,42,&H00FFFFFF,&H00FFFFFF,&H00100808,&H80000000,0,0,0,0,100,100,2,0,1,5,2,5,60,60,0,1
Style: T,Lilita One,118,&H00FFFFFF,&H00FFFFFF,&H00140A0A,&H90000000,0,0,0,0,100,100,1,0,1,10,6,5,40,40,0,1
[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
"""
def ts(t):t=max(t,0);c=round(t*100);return f"{c//360000}:{c//6000%60:02d}:{c//100%60:02d}.{c%100:02d}"
E=[]
def ev(a,b,st,x,l=1):E.append(f"Dialogue: {l},{ts(a)},{ts(b)},{st},,0,0,0,,{x}")
Y=1395
for l in L:
    s=S[l['id']]
    if l['id'] in('n6','n7'):continue
    tok=l['text'].split();W=l['words']
    # alinha tokens (com pontuação) às palavras do TTS
    norm=lambda x:re.sub(r'[^\wÀ-ÿ-]','',x).lower()
    assert [norm(a) for a in tok]==[norm(w[0]) for w in W],(tok,W)
    G=[];g=[]
    for i,k in enumerate(tok):
        g.append(i);n=sum(len(tok[j])+1 for j in g)
        if i==len(tok)-1 or re.search(r'[.!?]$',k) or n+len(tok[i+1])>26 or (k.endswith(',') and n>9):G.append(g);g=[]
    c=C[l['who']]
    if l['who']!="NARRADOR":ev(s,s+l['dur']+.15,'N',f"{{\\pos(540,{Y-140})\\1c{c}&\\fad(80,80)}}{l['who']}")
    for gi,g in enumerate(G):
        end=(W[G[gi+1][0]][1] if gi+1<len(G) else l['dur']+.15)
        for q,i in enumerate(g):
            a=W[i][1] if q else (W[g[0]][1]-.03);b=W[g[q+1]][1] if q+1<len(g) else end
            out=[];n=0
            for j in g:
                if n and n+len(tok[j])>14:out.append('\\N');n=0
                w=tok[j].upper()
                out.append((f"{{\\1c{c if c!='&HFFFFFF' else '&H32D2FF'}&\\fscx92\\fscy92\\t(0,90,\\fscx110\\fscy110)}}{w}{{\\1c&HFFFFFF&\\fscx100\\fscy100}} " if j==i else w+' '));n+=len(tok[j])+1
            pop="\\fscx70\\fscy70\\t(0,80,\\fscx100\\fscy100)" if False else ""
            ev(s+a,s+b,'C',f"{{\\pos(540,{Y}){pop}}}"+''.join(out).replace(' \\N','\\N').strip())
E[:]=[x for x in E]
ev(5.5,8.0,'T',"{\\pos(540,1180)\\fs84\\fad(100,200)}NAQUELA CIDADE…")
ev(6.1,8.0,'T',"{\\pos(540,1340)\\fs200\\1c&H3232FF&\\fad(0,200)\\fscx160\\fscy160\\t(0,140,\\fscx100\\fscy100)}PARTE 2")
ev(90.0,92.7,'T',"{\\pos(540,1420)\\fs130\\fad(200,250)}UM ANO DEPOIS…")
ev(113.6,116.2,'T',"{\\pos(540,1330)\\fs112\\fad(120,150)}E VOCÊ…\\N{\\1c&H3232FF&}ABRIRIA A PORTA?")
ev(118.5,119.45,'T',"{\\pos(540,1420)\\fs190\\1c&H3232FF&\\fscx160\\fscy160\\t(0,120,\\fscx100\\fscy100)}FIM?")
open('subs.ass','w').write(H+'\n'.join(E)+'\n');print(len(E),'eventos')
