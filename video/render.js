// node render.js            -> do-zero-ao-pix.mp4
// node render.js 1,3,8.5 d  -> quadros de teste na pasta d
const {chromium}=require('playwright'),{spawn,execFileSync}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os');
const D=60,FPS=30,N=4,dir=__dirname,url='file://'+dir+'/index.html';
const open=async()=>{const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>{console.error(e);process.exit(1)});await p.goto(url);await p.evaluate(()=>ready);return[b,p]};
(async()=>{if(process.argv[2]){const[b,p]=await open();for(const t of process.argv[2].split(','))fs.writeFileSync(path.join(process.argv[3],`f_${(+t).toFixed(2).padStart(5,'0')}.jpg`),Buffer.from(await p.evaluate(t=>shot(t),+t),'base64'));return b.close()}
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'vid-')),tot=D*FPS;
 await Promise.all([...Array(N)].map(async(_,k)=>{const[b,p]=await open(),ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r',FPS,'-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','medium','-crf','22','-maxrate','5M','-bufsize','10M','-threads','2',`${tmp}/${k}.mp4`],{stdio:['pipe','inherit','inherit']});const done=new Promise(r=>ff.on('close',r));
  for(let i=Math.round(tot*k/N);i<Math.round(tot*(k+1)/N);i++){const buf=Buffer.from(await p.evaluate(t=>shot(t),i/FPS),'base64');if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();if(await done)throw Error('ffmpeg');await b.close()}));
 fs.writeFileSync(`${tmp}/l.txt`,[...Array(N)].map((_,k)=>`file '${k}.mp4'`).join('\n'));
 execFileSync('python3',[dir+'/audio.py',`${tmp}/a.wav`],{stdio:'inherit'});
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-i',`${tmp}/l.txt`,'-i',`${tmp}/a.wav`,'-c:v','copy','-af','alimiter=limit=0.84:level=false','-ar','48000','-c:a','aac','-b:a','192k','-t',D,'-movflags','+faststart',dir+'/do-zero-ao-pix.mp4'],{stdio:'inherit'});fs.rmSync(tmp,{recursive:true});console.log('ok')})();
