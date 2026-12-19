const { chromium } = require('playwright');
const fs=require('fs'); const path=require('path');
(async()=>{
  const T=JSON.parse(fs.readFileSync(path.join(__dirname,'timeline.json'),'utf8'));
  const args=process.argv.slice(2); const outDir=args[0]; const times=args[1]?args[1].split(',').map(Number):null;
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
  await p.goto('file://'+path.join(__dirname,'index.html')); await p.evaluate(d=>init(d),T);
  await p.evaluate(()=>document.fonts.ready);
  fs.mkdirSync(outDir,{recursive:true});
  const list=times||Array.from({length:Math.round(T.dur*T.fps)},(_,i)=>i/T.fps);
  for(let i=0;i<list.length;i++){
    await p.evaluate(t=>renderAt(t),list[i]);
    const name=times?`t${list[i].toFixed(2)}.jpg`:`f${String(i).padStart(5,'0')}.jpg`;
    await p.screenshot({path:path.join(outDir,name),type:'jpeg',quality:93});
    if(!times&&i%150==0) console.log(i);
  }
  await b.close();
})();
