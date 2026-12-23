import * as THREE from 'three';
import {V,mat,box,cv,hash,Char,LEO,BIA,MAE,sil,rb,clamp} from './lib.js';
const wood=(c1,c2,n=8)=>cv(512,512,(g,w,h)=>{for(let i=0;i<n;i++){const x=i*w/n;g.fillStyle=i%2?c1:c2;g.fillRect(x,0,w/n,h);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x,0,3,h);const o=hash(i)*h;g.fillRect(x,o,w/n,3);g.fillStyle='rgba(0,0,0,.06)';for(let k=0;k<14;k++)g.fillRect(x+hash(i*20+k)*w/n,0,2,h)}});
const paper=(a,b)=>cv(256,256,(g,w,h)=>{g.fillStyle=a;g.fillRect(0,0,w,h);g.fillStyle=b;for(let i=0;i<4;i++)g.fillRect(i*64,0,26,h)});
const rep=(t,x,y)=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(x,y);return t};
const addM=(o)=>new THREE.MeshBasicMaterial({transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,...o});
function door(p,x,z,col='#c9b28f'){const g=new THREE.Group();g.position.set(x-.47,0.02,z);p.add(g);const m=mat(col),d=mat('#a98f6a');box(g,.94,2.06,.07,m,.47,1.04,0,.02);
  for(const s of[1,-1])for(const[y,h]of[[.55,.7],[1.5,.85]])for(const q of[.26,.68])box(g,.32,h,.02,d,q,y,s*.037,.01);
  const k=mat('#e0b64a',{metalness:.6,roughness:.3});g.knobs=[1,-1].map(s=>{const K=new THREE.Group();K.position.set(.84,1.02,s*.09);g.add(K);const b=new THREE.Mesh(new THREE.SphereGeometry(.045,16,12),k);K.add(b);box(K,.13,.03,.03,k,-.06,0,s*.01,.01);return K});return g}
function frame(p,x,z,m){for(const s of[-1,1])box(p,.09,2.2,.16,m,x+s*.53,1.1,z,.01);box(p,1.15,.1,.16,m,x,2.2,z,.01)}
const people=(S,d)=>{for(const c of Object.values(d))S.add(c.root)};

export function photoScene(){const S=new THREE.Scene();S.background=new THREE.Color('#7fc4ee');S.add(new THREE.HemisphereLight('#fff','#8a9a70',2.2));const l=new THREE.DirectionalLight('#fff2d8',2.6);l.position.set(2,4,5);S.add(l);
  box(S,20,.1,20,mat('#6cbf4e'),0,-.05,0,0);for(let i=0;i<5;i++){box(S,.3,1.4,.3,mat('#7a5230'),-3+i*1.7,.7,-3.5);box(S,1.3,1.2,1.2,mat('#4c9e40'),-3+i*1.7,1.9,-3.5,.2)}
  const m=new Char(MAE),l2=new Char(LEO);people(S,{m,l2});m.pose({at:[-.3,0,0],aL:[-.2,.35,-.3],f:{mc:1}},1);l2.pose({at:[.35,0,.3],aL:[-2.6,.3,-.2],f:{mc:1,mo:.4}},1);
  const c=new THREE.PerspectiveCamera(30,1.25,.1,50);c.position.set(.05,1.25,4.6);c.lookAt(.05,1.02,0);return{S,c}}

export function bedroom(photoTex){const S=new THREE.Scene();S.background=new THREE.Color('#04060d');const A={};
  const W=mat('#5d6f9c',{map:rep(paper('#ffffff','#e6e9f6'),3,1)}),tr=mat('#e8e4da'),wd=mat('#9a6a42');
  const fl=mat('#ffffff',{map:rep(wood('#7a5236','#6c472e'),2,2),roughness:.45});
  box(S,4.4,.1,6.2,fl,0,-.05,0,0);box(S,4.4,.1,6.2,mat('#38415e'),0,2.85,0,0);
  box(S,1.67,2.8,.1,W,-1.365,1.4,-3.05,0);box(S,1.67,2.8,.1,W,1.365,1.4,-3.05,0);box(S,1.08,.6,.1,W,0,2.5,-3.05,0);
  box(S,.1,2.8,6.2,W,2.25,1.4,0,0);
  // parede esquerda com janela z -.6..0.7, y 1..2.2
  box(S,.1,2.8,2.4,W,-2.25,1.4,-1.8,0);box(S,.1,2.8,2.4,W,-2.25,1.4,1.9,0);box(S,.1,1,1.3,W,-2.25,.5,.05,0);box(S,.1,.6,1.3,W,-2.25,2.5,.05,0);
  for(const z of[-.6,.05,.7])box(S,.08,1.2,.05,tr,-2.23,1.6,z,.01);for(const y of[1,1.6,2.2])box(S,.08,.05,1.35,tr,-2.23,y,.05,.01);
  const cu=mat('#33418a');for(const s of[-1,1])for(let i=0;i<3;i++)box(S,.09,1.7,.13,cu,-2.12,1.5,.05+s*(.72+i*.13),.04);
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(5,4),new THREE.MeshBasicMaterial({map:cv(256,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#0a1230');q.addColorStop(1,'#31508c');g.fillStyle=q;g.fillRect(0,0,w,h);g.fillStyle='#eef4ff';for(let i=0;i<40;i++)g.fillRect(hash(i)*w,hash(i+99)*h*.7,1.6,1.6)})}));sky.position.set(-4,1.8,0);sky.rotation.y=Math.PI/2;S.add(sky);
  box(S,4.4,.12,.04,tr,0,.06,-2.98,.01).scale.x=1;frame(S,0,-3,tr);box(S,1.0,.14,.1,fl,0,.0,-2.98,0);
  const D=A.door=door(S,0,-3.02);
  // vão da porta: luz + sombra dos pés
  A.gap=new THREE.Mesh(new THREE.PlaneGeometry(.94,.035),new THREE.MeshBasicMaterial({color:new THREE.Color(5,3.4,1.8)}));A.gap.position.set(0,.085,-2.925);S.add(A.gap);
  A.gapT=cv(512,256);A.spill=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.0),addM({map:A.gapT}));A.spill.rotation.x=-Math.PI/2;A.spill.position.set(0,.022,-2.42);S.add(A.spill);
  // corredor atrás
  A.back=new THREE.Mesh(new THREE.PlaneGeometry(1.4,2.4),new THREE.MeshBasicMaterial({map:cv(256,256,(g,w,h)=>{const q=g.createRadialGradient(w/2,h*.4,10,w/2,h*.5,w*.7);q.addColorStop(0,'#ffcf90');q.addColorStop(1,'#3a1408');g.fillStyle=q;g.fillRect(0,0,w,h)})}));A.back.position.set(0,1.15,-4.2);S.add(A.back);
  // camas
  const bed=(x,c1)=>{const g=new THREE.Group();g.position.set(x,0,-1.75);S.add(g);box(g,1.06,.22,2.2,wd,0,.2,0,.04);box(g,1.06,.95,.1,wd,0,.5,-1.12,.04);box(g,1.06,.5,.1,wd,0,.3,1.1,.04);box(g,.98,.2,2.1,mat('#e8ecf5'),0,.4,0,.08);box(g,.68,.14,.4,mat('#ffffff'),0,.55,-.82,.07);
    const q=g.q=box(g,1.04,.13,1.25,mat(c1),0,.5,.45,.06);g.q2=box(g,1.05,.05,.2,mat('#f3f5ff'),0,.555,-.1,.025);return g};
  A.bedL=bed(-1.62,'#3558b8');A.bedB=bed(1.62,'#c65a92');
  // criado-mudo, abajur, relógio
  const ns=mat('#7d5535');box(S,.42,.5,.4,ns,-.82,.25,-2.72,.03);box(S,.34,.16,.02,mat('#8f6440'),-.82,.34,-2.51,.01);
  box(S,.05,.2,.05,mat('#d8c9a4'),-.9,.6,-2.8,.01);A.shade=box(S,.24,.2,.24,new THREE.MeshStandardMaterial({color:'#ffd9a0',emissive:'#ff9a3c',emissiveIntensity:1.4}),-.9,.78,-2.8,.04,false);
  A.lamp=new THREE.PointLight('#ffa650',3,6,1.8);A.lamp.position.set(-.85,.95,-2.55);S.add(A.lamp);
  A.clk=new THREE.Group();A.clk.position.set(-.73,.575,-2.6);S.add(A.clk);A.clk.rotation.y=.1;box(A.clk,.24,.13,.1,mat('#15161c'),0,0,0,.025);A.clkT=cv(512,256);const cf=new THREE.Mesh(new THREE.PlaneGeometry(.21,.105),new THREE.MeshBasicMaterial({map:A.clkT}));cf.material.color.setScalar(1.7);cf.position.z=.0515;A.clk.add(cf);
  // foto na parede direita
  const ph=new THREE.Group();ph.position.set(2.19,1.55,-1.35);ph.rotation.y=-Math.PI/2;S.add(ph);A.ph=ph;box(ph,.72,.6,.04,mat('#5b3a20'),0,0,0,.02);const pm=new THREE.Mesh(new THREE.PlaneGeometry(.62,.5),new THREE.MeshStandardMaterial({map:photoTex,roughness:.35,emissive:'#fff',emissiveMap:photoTex,emissiveIntensity:.05}));pm.position.z=.0215;ph.add(pm);A.pm=pm;
  // pôster, estante, brinquedos, tapete
  const pt=new THREE.Mesh(new THREE.PlaneGeometry(.6,.8),mat('#fff',{map:cv(256,340,(g,w,h)=>{g.fillStyle='#1b2350';g.fillRect(0,0,w,h);g.fillStyle='#ffcf4a';g.beginPath();g.arc(128,120,52,0,7);g.fill();g.fillStyle='#e2573a';g.fillRect(100,170,56,90);g.beginPath();g.moveTo(100,170);g.lineTo(128,110);g.lineTo(156,170);g.fill();g.fillStyle='#fff';g.font='900 34px Montserrat';g.textAlign='center';g.fillText('ESPAÇO',128,316)})}));pt.position.set(-1.3,1.75,-2.99);S.add(pt);
  box(S,.9,.05,.24,wd,1.35,1.7,-2.88,.01);['#e2573a','#ffcf4a','#48a868','#4c7be0','#b45ad0','#e8e4da'].forEach((c,i)=>box(S,.08,.24+hash(i)*.08,.17,mat(c),1.02+i*.095,1.87,-2.88,.01));box(S,.17,.17,.17,mat('#ff8a3c'),1.68,1.81,-2.86,.03);
  const rug=new THREE.Mesh(new THREE.CylinderGeometry(.95,.95,.02,40),mat('#fff',{map:cv(256,256,(g,w)=>{['#d9574a','#f3e6c8','#2f6a8c','#f3e6c8','#d9574a'].forEach((c,i)=>{g.fillStyle=c;g.beginPath();g.arc(128,128,128-i*25,0,7);g.fill()})})}));rug.position.set(0,.01,-.9);rug.receiveShadow=true;S.add(rug);
  [['#ff5a5a',.5,.12],['#5ac8ff',.68,.1],['#ffd23c',.58,.1]].forEach(([c,x,s],i)=>box(S,.15,.15,.15,mat(c),x,i==2?.23:.08,.35+i*.06,.02));
  // baú onde "seria" a segunda cama (cena final)
  A.empty=new THREE.Group();S.add(A.empty);box(A.empty,.7,.4,.5,ns,1.75,.2,-2.6,.03);box(A.empty,.74,.08,.54,wd,1.75,.42,-2.6,.03);for(let i=0;i<4;i++)box(A.empty,.4,.34,.4,mat('#a9814f'),1.9,.17+(i>2?.34:0),-1.7+(i%3)*.47,.02);
  // luz
  S.add(A.hemi=new THREE.HemisphereLight('#5f7fd0','#1c1830',.75));
  const mo=A.moon=new THREE.SpotLight('#8fb4ff',90,16,.5,.5,1.6);mo.position.set(-5.8,4.3,1.6);mo.target.position.set(.5,.2,-1.1);mo.castShadow=true;mo.shadow.mapSize.set(1024,1024);mo.shadow.bias=-.0006;mo.shadow.normalBias=.02;mo.shadow.camera.near=2;mo.shadow.camera.far=14;S.add(mo,mo.target);
  A.fill=new THREE.PointLight('#7f9cff',1.2,6,1.6);A.fill.position.set(.4,2.3,1.2);S.add(A.fill);
  A.phl=new THREE.PointLight('#9fe0ff',0,3,1.8);S.add(A.phl);A.key=new THREE.PointLight('#ffd2ac',0,5,1.3);S.add(A.key);
  const bm=new THREE.Mesh(new THREE.PlaneGeometry(4.2,1.15),addM({map:cv(256,64,(g,w,h)=>{const q=g.createLinearGradient(0,0,w,0);q.addColorStop(0,'rgba(140,175,255,.30)');q.addColorStop(1,'rgba(140,175,255,0)');g.fillStyle=q;for(let i=0;i<32;i++){g.globalAlpha=1-Math.abs(i-16)/16;g.fillRect(0,i*2,w,2)}})}));A.beams=[-.3,.05,.4].map(z=>{const b=bm.clone();b.position.set(-.5,.95,z-.3);b.rotation.set(0,.28,-.52);S.add(b);return b});
  const n=140,pp=new Float32Array(n*3);for(let i=0;i<n;i++){pp[i*3]=hash(i)*4-2;pp[i*3+1]=hash(i+500)*2.6;pp[i*3+2]=hash(i+900)*5-2.8}const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pp,3));A.dust=new THREE.Points(pg,addM({}));A.dust.material=new THREE.PointsMaterial({color:'#a9c4ff',size:.007,transparent:true,opacity:.5,depthWrite:false});S.add(A.dust);
  A.leo=new Char(LEO);A.bia=new Char(BIA);A.mae=new Char(MAE);people(S,{a:A.leo,b:A.bia,c:A.mae});
  // celular
  const P=A.phone=new THREE.Group();S.add(P);box(P,.18,.36,.018,mat('#8f9bb5',{roughness:.3}),0,0,0,.02);A.scrT=cv(540,1080);A.scr=new THREE.Mesh(new THREE.PlaneGeometry(.164,.336),new THREE.MeshBasicMaterial({map:A.scrT}));A.scr.position.z=.0096;P.add(A.scr);
  A.hands=new THREE.Group();P.add(A.hands);const sk=mat(LEO.skin),bl=mat(LEO.top);for(const s of[-1,1]){const h=box(A.hands,.1,.13,.11,sk,s*.125,-.1,-.03,.03);h.rotation.z=-s*.15;const th=box(A.hands,.045,.1,.04,sk,s*.088,-.06,.025,.018);th.rotation.z=s*.35;const f=box(A.hands,.14,.34,.14,bl,s*.17,-.31,-.05,.03);f.rotation.z=s*.22}
  return{S,A}}

export function momRoom(){const S=new THREE.Scene();S.background=new THREE.Color('#020202');const A={};S.add(new THREE.HemisphereLight('#ffffff','#777777',.45));const l=new THREE.SpotLight('#ffffff',26,14,.8,.8,1.6);l.position.set(1.6,3,3);l.castShadow=true;S.add(l,l.target);
  box(S,6,.1,6,mat('#8a6a50'),0,-.05,0,0);box(S,6,3,.1,mat('#8d93a8'),0,1.5,-1.9,0);box(S,.1,3,6,mat('#8d93a8'),-2,1.5,0,0);const w=mat('#8a5f3e');
  box(S,1.7,.3,2.5,w,0,.2,-.45,.04);box(S,1.7,1.1,.12,w,0,.6,-1.75,.04);box(S,1.6,.22,2.4,mat('#e8e8f0'),0,.44,-.45,.08);box(S,.9,.18,.45,mat('#fff'),0,.62,-1.4,.08);A.bl=box(S,1.66,.28,1.55,mat('#9a5a6a'),0,.6,.02,.1);
  box(S,.5,.6,.45,w,-1.25,.3,-1.5,.03);box(S,.2,.3,.2,mat('#ffe9c0'),-1.25,.8,-1.5,.04);box(S,.7,.9,.05,mat('#5a4030'),.9,1.9,-1.84,.02);box(S,.6,.8,.02,mat('#aab8c8'),.9,1.9,-1.81,.01);
  A.mae=new Char({...MAE,evilC:'#fff'});S.add(A.mae.root);const c=new THREE.PerspectiveCamera(50,.488,.1,30);return{S,A,c}}

export function hall(){const S=new THREE.Scene();S.background=new THREE.Color('#050306');S.fog=new THREE.Fog('#050306',4,11);const A={};
  const wp=mat('#6d3f4a',{map:rep(paper('#ffffff','#e2d3cf'),8,1)}),tr=mat('#3a241a'),fl=mat('#fff',{map:rep(wood('#5a3826','#4b2e1f'),1,4),roughness:.3});
  box(S,1.9,.1,11,fl,0,-.05,1,0);box(S,1.9,.1,11,mat('#2a2030'),0,2.75,1,0);for(const s of[-1,1]){box(S,.1,2.8,11,wp,s*1,1.4,1,0);box(S,.04,.9,11,tr,s*.94,.45,1,0);box(S,.06,.05,11,mat('#55382a'),s*.93,.92,1,0)}
  box(S,2,2.8,.1,wp,0,1.4,-4.15,0);frame(S,0,-4.06,mat('#e8e4da'));A.door=door(S,0,-4.05);
  for(const[z,s]of[[-2.4,1],[-.2,-1],[2,1]]){box(S,.05,.5,.4,mat('#2a1810'),s*.93,1.65,z,.01);box(S,.02,.42,.32,mat('#7f8c98'),s*.905,1.65,z,.01)}
  A.l1=new THREE.SpotLight('#ffb060',26,9,.75,.7,1.5);A.l1.position.set(0,2.65,-2.6);A.l1.target.position.set(0,0,-3.2);A.l1.castShadow=true;A.l1.shadow.mapSize.set(1024,1024);A.l1.shadow.bias=-.0008;S.add(A.l1,A.l1.target);box(S,.3,.06,.3,A.lm=new THREE.MeshStandardMaterial({color:'#fff',emissive:'#ffc27a',emissiveIntensity:3}),0,2.68,-2.7,.02,false);
  S.add(new THREE.HemisphereLight('#5c6cc0','#301820',.55));A.rim=new THREE.PointLight('#5a7cff',5,6,1.6);A.rim.position.set(.3,2,.2);S.add(A.rim);A.red=new THREE.PointLight('#ff2a18',0,4,1.5);A.red.position.set(0,1.1,-1.4);S.add(A.red);
  A.mae=new Char(MAE);A.leo=new Char(LEO);A.bia=new Char(BIA);for(const c of[A.mae,A.leo,A.bia])S.add(c.root);A.key=new THREE.PointLight('#ffd2ac',0,5,1.3);S.add(A.key);return{S,A}}

export function city(){const S=new THREE.Scene();S.fog=new THREE.FogExp2('#101a3a',.016);const A={h:[]};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(180,32,20),new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,map:cv(1024,512,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#03050f');q.addColorStop(.34,'#0c1638');q.addColorStop(.5,'#2c4480');q.addColorStop(.52,'#0a1024');g.fillStyle=q;g.fillRect(0,0,w,h);for(let i=0;i<500;i++){g.fillStyle=`rgba(230,238,255,${.3+hash(i)*.7})`;const r=hash(i+7)>.93?2:1.1;g.fillRect(hash(i+3)*w,hash(i+5)*h*.46,r,r)}})}));S.add(sky);
  const moon=new THREE.Mesh(new THREE.CircleGeometry(9,48),new THREE.MeshBasicMaterial({fog:false,color:new THREE.Color(.95,1.0,1.1),map:cv(256,256,(g)=>{g.fillStyle='#f4f6ff';g.fillRect(0,0,256,256);for(let i=0;i<16;i++){g.fillStyle='rgba(150,165,200,.35)';g.beginPath();g.arc(hash(i)*256,hash(i+40)*256,8+hash(i+80)*28,0,7);g.fill()}})}));moon.position.set(22,58,-120);moon.lookAt(0,10,20);S.add(moon);
  const gr=mat('#2f5a38',{roughness:.95});box(S,200,.2,200,gr,0,-.1,0,0);const rd=mat('#33363f',{roughness:.55});box(S,6,.06,130,rd,0,.02,-10,0);const ln=mat('#d8c878');for(let i=0;i<24;i++)box(S,.16,.02,1.6,ln,0,.06,-66+i*5,0);for(const s of[-1,1])box(S,1.5,.16,130,mat('#6f737e'),s*3.9,.06,-10,0);
  const cols=['#d9785f','#e0b45c','#6fa8c9','#8fbf7a','#c98fb8','#d8cdb8','#7f8fd0'],rc=['#5a2f2a','#3a3f5a','#4a3a30','#2f4a48'];
  const pr=new THREE.BufferGeometry();{const a=[-.5,0,.5,.5,0,.5,0,1,.5, .5,0,-.5,-.5,0,-.5,0,1,-.5, .5,0,.5,.5,0,-.5,0,1,-.5, .5,0,.5,0,1,-.5,0,1,.5, -.5,0,-.5,-.5,0,.5,0,1,.5, -.5,0,-.5,0,1,.5,0,1,-.5];pr.setAttribute('position',new THREE.Float32BufferAttribute(a,3));pr.computeVertexNormals()}
  const house=(x,z,k,ry)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;S.add(g);const w=5.2,d=5,h=k===0?4.6:3.4+hash(k)*1.8;box(g,w,h,d,mat(cols[k%7]),0,h/2,0,.05);const r=new THREE.Mesh(pr,mat(rc[k%4]));r.scale.set(d+.9,2.3,w+.9);r.rotation.y=Math.PI/2;r.position.y=h-.02;r.castShadow=true;g.add(r);box(g,.6,1.6,.6,mat('#7a4a3c'),1.4,h+1.5,-.8,.03);
    const wm=new THREE.MeshStandardMaterial({color:'#223',emissive:'#ffb347',emissiveIntensity:2.2,roughness:.2}),fr=mat('#f2ede0');const win=(X,Y)=>{box(g,1.16,1.16,.1,fr,X,Y,d/2+.02,.02);box(g,.96,.96,.1,wm,X,Y,d/2+.05,.01,false);box(g,.07,.96,.05,fr,X,Y,d/2+.11,0);box(g,.96,.07,.05,fr,X,Y,d/2+.11,0)};
    win(-1.5,1.5);if(h>4){win(-1.4,3.3);win(1.4,3.3)}else win(1.5,1.5);box(g,1,2,.1,mat('#5a3420'),h>4?1.2:0,1,d/2+.03,.02);box(g,1.5,.16,.8,fr,h>4?1.2:0,2.2,d/2+.35,.02);
    A.h.push({m:wm,z,k});return g};
  let k=1;for(let i=0;i<9;i++)for(const s of[-1,1]){const z=14-i*8;if(s<0&&z===-2){house(-8.2,z,0,Math.PI/2);continue}if(s>0&&(z===-2||z===6))continue;house(s*8.2,z,k++,-s*Math.PI/2)}
  for(let i=0;i<7;i++)for(const s of[-1,1])house(s*(17+hash(i+30)*2),10-i*9,k++,-s*Math.PI/2);
  const tk=mat('#5a3d28'),lf=mat('#2c6a3c');for(let i=0;i<26;i++){const s=i%2?1:-1,x=s*(12.6+hash(i)*1.2),z=18-i*2.9;box(S,.45,2,.45,tk,x,1,z,.03);box(S,2.2,1.8,2.2,lf,x,2.8,z,.25);box(S,1.4,1.2,1.4,lf,x,4.1,z,.2)}
  A.lamps=[];for(let i=0;i<8;i++){const s=i%2?1:-1,z=10-i*8;box(S,.14,4.2,.14,mat('#20232c'),s*3.6,2.1,z,.03);box(S,1,.1,.1,mat('#20232c'),s*3.2,4.2,z,.02);const m=new THREE.MeshStandardMaterial({color:'#fff',emissive:'#ffc878',emissiveIntensity:5});box(S,.4,.14,.26,m,s*2.8,4.1,z,.03,false);
    const co=new THREE.Mesh(new THREE.ConeGeometry(1.5,4,24,1,true),addM({color:'#ffb860',opacity:.3,fog:false,map:cv(8,64,(g)=>{const q=g.createLinearGradient(0,0,0,64);q.addColorStop(0,'#fff');q.addColorStop(.5,'#555');q.addColorStop(1,'#000');g.fillStyle=q;g.fillRect(0,0,8,64)})}));co.position.set(s*2.8,2.05,z);S.add(co);A.lamps.push({m,co,z,s})}
  A.pl=[0,1].map(i=>{const p=new THREE.PointLight('#ffb860',40,14,1.7);p.position.set(i?-2.8:2.8,3.8,i?-6:2);S.add(p);return p});
  // torre do relógio
  const tw=new THREE.Group();tw.position.set(0,0,-62);S.add(tw);const st=mat('#8f8878'),sd=mat('#6d675b');box(tw,7,24,7,st,0,12,0,.1);for(const y of[8,15.5,24])box(tw,7.8,.7,7.8,sd,0,y,0,.08);const rf=new THREE.Mesh(new THREE.ConeGeometry(5.8,8,4),mat('#2c3350'));rf.rotation.y=Math.PI/4;rf.position.y=28.3;tw.add(rf);for(const s of[-1,1])box(tw,1,3.4,.2,new THREE.MeshBasicMaterial({color:'#0a0c14'}),s*1.6,11.8,3.5,.3);
  A.ckT=cv(512,512);const cf=new THREE.Mesh(new THREE.CircleGeometry(2.75,48),new THREE.MeshBasicMaterial({map:A.ckT,fog:false}));cf.material.color.setScalar(1.25);cf.position.set(0,19.9,3.56);tw.add(cf);const rg=new THREE.Mesh(new THREE.TorusGeometry(2.85,.2,10,48),mat('#caa04a',{metalness:.5,roughness:.35}));rg.position.copy(cf.position);tw.add(rg);
  A.ldT=cv(512,160);const ld=new THREE.Mesh(new THREE.PlaneGeometry(4,1.25),new THREE.MeshBasicMaterial({map:A.ldT,fog:false}));ld.material.color.setScalar(1.8);ld.position.set(0,14.2,3.56);tw.add(ld);
  S.add(A.hemi=new THREE.HemisphereLight('#5a7ad8','#141a2c',1.15));const m=A.moon=new THREE.DirectionalLight('#9db8ff',1.7);m.position.set(16,34,-22);m.target.position.set(0,0,-6);m.castShadow=true;m.shadow.mapSize.set(2048,2048);Object.assign(m.shadow.camera,{left:-32,right:32,top:32,bottom:-36,near:1,far:110});m.shadow.bias=-.001;m.shadow.normalBias=.05;S.add(m,m.target);
  const fg=cv(128,128,g=>{const q=g.createRadialGradient(64,64,4,64,64,64);q.addColorStop(0,'rgba(150,175,235,.5)');q.addColorStop(1,'rgba(150,175,235,0)');g.fillStyle=q;g.fillRect(0,0,128,128)});A.fog=[];for(let i=0;i<22;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:fg,transparent:true,opacity:.2,depthWrite:false,fog:false}));s.scale.set(17,3.6,1);s.position.set(hash(i)*24-12,.9,16-i*3.4);S.add(s);A.fog.push(s)}
  A.sil=[];for(let i=0;i<20;i++){const c=new Char(sil(i));c.at=i===0?[1.7,0.05,-6]:[-2.1+(i%4)*1.5+hash(i)*.7,.05,4.6-Math.floor(i/4)*2.7-hash(i+9)*1.1];c.em.material.color.setScalar(9);S.add(c.root);A.sil.push(c)}
  {const k='#0a0a12';const w=A.win=new Char({...BIA,skin:k,top:k,bot:k,hair:'#050508',brow:k,evilC:'#fff',dress(c,M){const o=[];BIA.dress(c,M,(p,w,h,d,m,x,y,z,r)=>box(p,w,h,d,M.hair,x,y,z,r))}});w.lL.visible=w.lR.visible=false;w.body.scale.z*=.12;w.root.traverse(o=>o.castShadow=false);S.add(w.root)}
  A.leo=new Char(LEO);S.add(A.leo.root);A.key=new THREE.PointLight('#ffd2ac',0,8,1.3);S.add(A.key);
  {const k='#0a0a12';const w=A.winM=new Char({...MAE,skin:k,top:k,bot:k,hair:'#050508',brow:k,evilC:'#fff',dress(c,M){MAE.dress(c,M,(p,w,h,d,m,x,y,z,r)=>box(p,w,h,d,M.hair,x,y,z,r))}});w.lL.visible=w.lR.visible=false;w.body.scale.z*=.1;w.root.traverse(o=>o.castShadow=false);S.add(w.root)}
  return{S,A}}
