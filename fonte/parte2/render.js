// node render.js W outdir i/n  |  node render.js W outdir t:1,2,3
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [W,out,sel]=process.argv.slice(2),FPS=24,N=120*FPS;fs.mkdirSync(out,{recursive:true});
const srv=http.createServer((q,r)=>{const f=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.json':'application/json'}[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0,'127.0.0.1',async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.on('console',m=>['error','warning'].includes(m.type())&&!m.text().includes('GPU stall')&&console.log(m.text().slice(0,600)));p.on('pageerror',e=>{console.log('ERR',e.message);process.exit(1)});
 await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?w=${W}`);await p.waitForFunction('window.ready',null,{timeout:60000});
 let L;if(sel[0]==='t')L=sel.slice(2).split(',').map(t=>[+t,`t${(+t).toFixed(2).padStart(6,'0')}`]);else{const[i,n]=sel.split('/').map(Number);L=[];for(let k=i;k<N;k+=n)L.push([k/FPS,String(k).padStart(5,'0')])}
 const t0=Date.now();let c=0;for(const[t,n]of L){const f=`${out}/${n}.jpg`;if(sel[0]!=='t'&&fs.existsSync(f))continue;fs.writeFileSync(f+'.p',Buffer.from(await p.evaluate(t=>grab(t),t),'base64'));fs.renameSync(f+'.p',f);c++}
 console.log(sel.slice(0,8),c,'frames',((Date.now()-t0)/Math.max(c,1)).toFixed(0),'ms/f');await b.close();srv.close()})
