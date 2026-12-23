import json,wave,numpy as np
o={}
for l in json.load(open("lines.json")):
    w=wave.open(f"tts/{l['id']}.wav");x=np.frombuffer(w.readframes(-1),np.int16)/32768
    n=2000;e=np.array([np.sqrt((x[i:i+n]**2).mean()) for i in range(0,len(x),n)]);e=np.clip(e/(np.percentile(e,92)+1e-6),0,1)**.8
    o[l['id']]=[round(float(v),3) for v in e]
json.dump(o,open("env.json","w"))
