import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const sm=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
export const lerp=(a,b,u)=>a+(b-a)*u;
export const lv=(a,b,u)=>a.map((q,i)=>lerp(q,b[i],u));
export const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
export const noise=(t,k)=>{const i=Math.floor(t),f=t-i,u=f*f*(3-2*f);return lerp(hash(i+k*57),hash(i+1+k*57),u)*2-1};
export const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.62,metalness:0,...o});
const gc={};
export const rb=(w,h,d,r=.06)=>gc[[w,h,d,r]]??=new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2.01,h/2.01,d/2.01));
export function box(p,w,h,d,m,x=0,y=0,z=0,r=.02,sh=true){const q=new THREE.Mesh(r?rb(w,h,d,r):new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=q.receiveShadow=sh;p.add(q);return q}
export function cv(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');f&&f(g,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.g=g;return t}

/* ---------- Personagem em blocos (15 partes) ---------- */
function headGeo(r,h){const k=.2,p=[[0,-h/2]];for(let i=0;i<=6;i++){const a=-Math.PI/2+i/6*Math.PI/2;p.push([r-k+Math.cos(a)*k,-h/2+k+Math.sin(a)*k])}
 for(let i=0;i<=6;i++){const a=i/6*Math.PI/2;p.push([r-k+Math.cos(a)*k,h/2-k+Math.sin(a)*k])}p.push([0,h/2]);return new THREE.LatheGeometry(p.map(q=>new THREE.Vector2(Math.max(q[0],0),q[1])),36)}
const HR=.66,HH=1.26,HG=headGeo(HR,HH);
const FG=new THREE.CylinderGeometry(HR+.008,HR+.008,.98,32,1,true,-.95,1.9);
export class Char{
 constructor(o){this.o=o;const s=o.scale,M=o.mats={skin:mat(o.skin,{roughness:.5}),top:mat(o.top),bot:mat(o.bot),shoe:mat(o.shoe),hair:mat(o.hair,{roughness:.45})};
  const R=this.root=new THREE.Group();const B=this.body=new THREE.Group();B.scale.setScalar(s);R.add(B);
  const hips=this.hips=new THREE.Group();hips.position.y=2;B.add(hips);
  const T=this.torso=new THREE.Group();hips.add(T);
  box(T,1.96,1.5,.98,M.top,0,1.24,0,.12);box(T,1.94,.52,.97,o.longTop?M.top:M.bot,0,.24,0,.1);
  const limb=(p,x,y,a,b,hand)=>{const g=new THREE.Group();g.position.set(x,y,0);p.add(g);box(g,.94,1.12,.94,a,0,-.42,0,.13);const e=new THREE.Group();e.position.y=-.92;g.add(e);
    box(e,.92,.78,.92,b,0,-.3,0,.12);box(e,.9,.42,hand==='foot'?1.08:.9,hand==='foot'?M.shoe:M.skin,0,-.85,hand==='foot'?.08:0,.12);g.e=e;return g};
  const sl=o.shortSleeve?M.skin:M.top;
  this.aL=limb(T,1.46,1.72,M.top,sl);this.aR=limb(T,-1.46,1.72,M.top,sl);
  this.lL=limb(hips,.49,0,M.bot,M.bot,'foot');this.lR=limb(hips,-.49,0,M.bot,M.bot,'foot');
  const H=this.head=new THREE.Group();H.position.y=1.98;T.add(H);const hs=this.hs=o.headS||1.2;H.scale.setScalar(hs);
  const hm=new THREE.Mesh(HG,M.skin);hm.position.y=HH/2-.02;hm.castShadow=hm.receiveShadow=true;H.add(hm);
  this.ft=cv(512,384);this.fm=new THREE.Mesh(FG,new THREE.MeshStandardMaterial({map:this.ft,transparent:true,roughness:.4}));this.fm.position.y=.58;this.fm.renderOrder=2;H.add(this.fm);
  this.et=cv(512,384);this.em=new THREE.Mesh(FG,new THREE.MeshBasicMaterial({map:this.et,transparent:true,depthWrite:false}));this.em.material.color.setScalar(3.2);this.em.scale.set(1.006,1,1.006);this.em.position.y=.58;this.em.renderOrder=3;H.add(this.em);
  o.dress&&o.dress(this,M,box);
  this.seed=o.seed||1;
 }
 pose(p,t){const c=this,e=(g,a=[0,0,0])=>g.rotation.set(a[0]||0,a[1]||0,a[2]||0);
  c.root.position.set(...(p.at||[0,0,0]));c.root.rotation.set(0,p.ry||0,0);e(c.hips,p.hips);
  const br=Math.sin(t*(p.breath||2)+c.seed)*.012*(p.br??1);
  const T=[...(p.torso||[0,0,0])];T[0]+=br;e(c.torso,T);c.torso.scale.set(1,1+br*.6,1+br);
  const arm=(g,a,s)=>{a=a||[0,.06,-.12];g.rotation.set(a[0]+br,a[3]||0,s*a[1]);g.e.rotation.x=a[2]};arm(c.aL,p.aL,1);arm(c.aR,p.aR,-1);
  const leg=(g,a)=>{a=a||[0,0];g.rotation.set(a[0],0,a[2]||0);g.e.rotation.x=a[1]};leg(c.lL,p.lL);leg(c.lR,p.lR);
  let h=[...(p.head||[0,0,0])];
  if(p.look){c.root.updateMatrixWorld(true);const q=c.head.parent.worldToLocal(V(...p.look)).sub(V(0,1.98+.6*c.hs,0));const w=p.lw??1;
   h[1]+=clamp(Math.atan2(q.x,q.z),-1.25,1.25)*w;h[0]+=clamp(-Math.atan2(q.y,Math.hypot(q.x,q.z)),-.6,.6)*w}
  h[0]+=noise(t*.7,c.seed)*.02;h[1]+=noise(t*.6,c.seed+9)*.03;const k=p.talk||0;h[0]-=k*.05;c.head.rotation.order='YXZ';e(c.head,h);
  c.face(p.f||{},t,k)}
 face(f,t,talk){const g=this.ft.g,W=512,H=384;f={eo:1,px:0,py:0,bh:0,ba:0,mc:.4,mo:0,mw:1,evil:0,...f};
  g.clearRect(0,0,W,H);const ge=this.et.g;ge.clearRect(0,0,W,H);
  const per=3.1+this.seed*.37,ph=((t+this.seed*1.3)%per);let bl=ph<.16?Math.abs(ph-.08)/.08:1;if(f.eo>1.2||f.evil>.3||f.noblink)bl=1;
  const eo=f.eo*bl,mo=clamp(f.mo+talk*.95),cx=256,ey=150,dx=88;
  // bochechas
  if(!f.evil){g.fillStyle=this.o.blush||'rgba(255,90,90,.20)';for(const s of[-1,1]){g.beginPath();g.ellipse(cx+s*132,226,32,19,0,0,7);g.fill()}}
  for(const s of[-1,1]){const x=cx+s*dx;const ry=48*Math.min(eo,1.35),rx=35*(eo>1.1?1.08:1);
   if(f.evil<.5){ if(eo<.14){g.strokeStyle='#1a1014';g.lineWidth=9;g.lineCap='round';g.beginPath();g.arc(x,ey-8,31,.35,Math.PI-.35);g.stroke()}
    else{g.save();g.beginPath();g.ellipse(x,ey,rx,ry,0,0,7);g.fillStyle='#fff';g.fill();g.lineWidth=5;g.strokeStyle='#1a1014';g.stroke();g.clip();
     const ps=eo>1.15?.72:1,ix=x+f.px*15,iy=ey+4+f.py*15;g.fillStyle=this.o.eye||'#5a3315';g.beginPath();g.ellipse(ix,iy,26*ps,33*ps,0,0,7);g.fill();g.fillStyle='#0c0709';g.beginPath();g.ellipse(ix,iy,16*ps,22*ps,0,0,7);g.fill();
     g.fillStyle='#fff';g.beginPath();g.arc(ix-9,iy-13,8,0,7);g.fill();g.beginPath();g.arc(ix+9,iy+11,4,0,7);g.fill();g.restore();
     if(this.o.lash){g.strokeStyle='#1a1014';g.lineWidth=7;g.lineCap='round';for(const k of[0,1]){g.beginPath();g.moveTo(x+s*(rx-3-k*8),ey-ry*.55-k*13);g.lineTo(x+s*(rx+14-k*7),ey-ry*.7-k*18);g.stroke()}}}}
   else{g.fillStyle='#050306';g.beginPath();g.ellipse(x,ey,rx+9,50,0,0,7);g.fill();
     const q=ge.createRadialGradient(x,ey,3,x,ey,32);q.addColorStop(0,'#fff');q.addColorStop(.45,this.o.evilC||'#ffd9d0');q.addColorStop(1,'rgba(255,40,20,0)');ge.fillStyle=q;ge.beginPath();ge.arc(x,ey,32,0,7);ge.fill()}
   // sobrancelha: ba>0 preocupado, <0 bravo
   g.save();g.translate(x,ey-66-f.bh*22-(eo>1.1?8:0));g.rotate(s*f.ba*.42);g.fillStyle=this.o.brow;g.beginPath();g.roundRect(-34,-8,68,15,7);g.fill();g.restore()}
  const my=272;
  if(f.evil>.5){const w=128*f.mw,gr=clamp(f.grin??1);g.fillStyle='#120308';g.beginPath();g.moveTo(cx-w,my-44*gr);g.quadraticCurveTo(cx,my+22,cx+w,my-44*gr);g.quadraticCurveTo(cx,my+92*gr+talk*40,cx-w,my-44*gr);g.fill();g.save();g.clip();g.fillStyle='#efe6da';for(let i=-7;i<7;i++){const X=cx+i*19+1,u=(i+.5)*19/w;const yb=my-12+(1-u*u)*4-34*gr*u*u;g.beginPath();g.moveTo(X,yb-30);g.lineTo(X+17,yb-30);g.lineTo(X+15,yb+20);g.lineTo(X+8.5,yb+30);g.lineTo(X+2,yb+20);g.fill()}g.restore()}
  else if(mo>.07){const w=(46-mo*8)*f.mw,h=10+mo*48;g.fillStyle='#4a0f18';g.beginPath();g.ellipse(cx,my+4,w,h*.62,0,0,7);g.fill();g.save();g.clip();g.fillStyle='#fff';g.fillRect(cx-w,my-h*.62-2,w*2,h*.3+5);g.fillStyle='#e0606c';g.beginPath();g.ellipse(cx,my+h*.62,w*.7,h*.34,0,0,7);g.fill();g.restore();g.lineWidth=5;g.strokeStyle='#2a0a10';g.beginPath();g.ellipse(cx,my+4,w,h*.62,0,0,7);g.stroke()}
  else{g.strokeStyle='#2a0a10';g.lineWidth=9;g.lineCap='round';const w=48*f.mw;g.beginPath();g.moveTo(cx-w,my-f.mc*13);g.quadraticCurveTo(cx,my+f.mc*26,cx+w,my-f.mc*13);g.stroke()}
  this.ft.needsUpdate=true;this.et.needsUpdate=true;this.em.visible=f.evil>.5}
}
/* cabelo e roupas; coordenadas da cabeça: centro y .61, raio .66 */
const hb=(c,m,w,h,d,x,y,z,rx=0,ry=0,rz=0,r=.12)=>{const q=box(c.head,w,h,d,m,x,y,z,r);q.rotation.set(rx,ry,rz);return q};
export const LEO={scale:.25,headS:1.32,skin:'#e8b48c',top:'#2f6fe0',bot:'#2b3040',shoe:'#f2f2f2',hair:'#4a2a16',brow:'#3a1f10',eye:'#6b3d18',seed:1,dress(c,M,box){
  const h=M.hair;hb(c,h,1.42,.42,1.42,0,1.16,-.04,0,0,0,.2);hb(c,h,1.38,.8,.5,0,.82,-.5,0,0,0,.2);for(const s of[-1,1])hb(c,h,.2,.5,.8,s*.64,.92,-.18,0,0,0,.09);
  [[-.48,1.1,.6,.35],[-.12,1.14,.68,.15],[.24,1.12,.66,-.25],[.54,1.08,.5,-.45]].forEach(([x,y,z,r],i)=>hb(c,h,.42,.4,.26,x,y,z,.35,0,r,.11));
  [[-.3,1.4,.1,.4],[.15,1.44,-.05,-.3],[.42,1.36,.15,-.6],[-.1,1.4,-.4,.2]].forEach(([x,y,z,r])=>hb(c,h,.44,.3,.5,x,y,z,-.2,.3,r,.12));
  const w=mat('#f4f6ff');box(c.torso,.09,.5,.04,w,-.2,1.55,.5,.02);box(c.torso,.09,.5,.04,w,.2,1.55,.5,.02);box(c.torso,1.2,.42,.06,mat('#2459bb'),0,.72,.48,.05);const hd=box(c.torso,1.5,.5,.5,mat('#2459bb'),0,1.86,-.4,.2);
  const st=mat('#ffd23c');const q=box(c.torso,.34,.34,.04,st,.55,1.45,.5,.03);q.rotation.z=.78}};
export const BIA={scale:.21,headS:1.42,skin:'#f0c3a0',top:'#ff8fbf',bot:'#ff8fbf',shoe:'#ffffff',hair:'#1c1420',brow:'#1c1420',eye:'#3d6b4a',lash:1,longTop:1,seed:2.2,evilC:'#ffe9e0',dress(c,M,box){
  const h=M.hair;hb(c,h,1.44,.42,1.44,0,1.16,-.03,0,0,0,.2);hb(c,h,1.4,.95,.5,0,.74,-.5,0,0,0,.2);for(const s of[-1,1])hb(c,h,.2,.62,.7,s*.66,.84,-.1,0,0,0,.09);
  hb(c,h,1.26,.34,.26,0,1.06,.62,.12,0,0,.1);const bow=mat('#ffd23c');
  for(const s of[-1,1]){hb(c,h,.42,.44,.44,s*.86,1.06,-.2,0,0,0,.18);hb(c,h,.38,.8,.38,s*.98,.56,-.2,0,0,s*.16,.16);hb(c,bow,.2,.3,.3,s*.7,1.16,-.2,0,0,0,.06)}
  const w=mat('#fff2f8');[[-.5,1.5],[.45,1.2],[-.3,.8],[.6,.6],[.05,1.6]].forEach(([x,y])=>{const q=box(c.torso,.2,.2,.03,w,x,y,.495,.02);q.rotation.z=.78});box(c.torso,1.2,.16,.1,w,0,1.93,.42,.05)}};
export const MAE={scale:.33,headS:1.12,skin:'#e8b48c',top:'#3f9c7c',bot:'#e9e2d4',shoe:'#b8455a',hair:'#7a2f1a',brow:'#5a2010',eye:'#6b3d18',lash:1,longTop:1,seed:3.4,dress(c,M,box){
  const h=M.hair;hb(c,h,1.44,.44,1.44,0,1.16,-.03,0,0,0,.2);hb(c,h,1.46,1.5,.5,0,.46,-.52,0,0,0,.2);for(const s of[-1,1])hb(c,h,.24,1.25,.72,s*.67,.58,-.12,0,0,0,.1);
  hb(c,h,.86,.34,.24,-.26,1.06,.62,.1,0,.22,.1);hb(c,h,.6,.32,.24,.38,1.08,.6,.1,0,-.3,.1);hb(c,h,.56,.5,.56,0,1.5,-.3,0,0,0,.22);
  const w=mat('#e9e2d4');box(c.torso,2.02,.2,1.04,w,0,.55,0,.05);box(c.torso,.12,1.2,.05,w,0,1.25,.48,.02)}};
export const sil=(k)=>({scale:[.33,.36,.3,.25][k%4],headS:1.12,skin:'#0b0d14',top:'#0a0c12',bot:'#08090e',shoe:'#08090e',hair:'#07080c',brow:'#07080c',seed:4+k,evilC:'#fff',dress(c,M){hb(c,M.hair,1.44,.44,1.44,0,1.14,-.03,0,0,0,.2);if(k%2)hb(c,M.hair,1.44,1.3,.5,0,.5,-.5,0,0,0,.2)}});
