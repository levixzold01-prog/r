// Céu, ciclo dia/noite, clima, iluminação, mapa de reflexos e chuva.
import * as THREE from 'three';
import { shared } from './chunks.js';
import { terrain } from './world.js';
const C = (h) => new THREE.Color(h), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
export const WEATHERS = { limpo: { cloud: 0.32, rain: 0, wind: 0.3 }, nublado: { cloud: 0.8, rain: 0, wind: 0.5 }, garoa: { cloud: 0.88, rain: 0.35, wind: 0.5 }, tempestade: { cloud: 1, rain: 1, wind: 1.3 } };
const VS = `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`;
const FS = `varying vec3 vD;uniform vec3 uSun,uZen,uHor,uGlow,uCloud,uCloudD;uniform float uCov,uT,uNight,uFlash;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return r;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.),s=max(dot(d,uSun),0.);vec3 c=mix(uHor,uZen,pow(y,.42));c+=uGlow*(pow(s,6.)*.28+pow(s,48.)*.5)*(1.-uCov*.8);c+=uGlow*smoothstep(.99955,.9998,dot(d,uSun))*26.*(1.-uCov);
 if(uNight>.01){vec2 g=vec2(atan(d.x,d.z)*150.,d.y*190.);float r=h(floor(g));float st=step(.988,r)*smoothstep(.3,.0,length(fract(g)-.5))*smoothstep(0.02,.3,d.y);c+=st*uNight*(1.-uCov)*vec3(.9,.95,1.)*(r-.985)*46.;vec3 mo=normalize(vec3(-uSun.x,abs(uSun.y)+.25,-uSun.z));float md=dot(d,mo);c+=uNight*(1.-uCov*.85)*(smoothstep(.99965,.9998,md)*vec3(1.5,1.5,1.35)*(.7+.3*n(d.xz*160.))+pow(max(md,0.),90.)*vec3(.05,.06,.09));}
 if(d.y>.005){vec2 p=d.xz/(d.y+.12)*1.35;float f=fb(p+uT*.006),f2=fb(p*1.02+uSun.xz*.09+uT*.006);float k=smoothstep(1.-uCov*.78-.12,1.-uCov*.78+.24,f+.22);float li=clamp((f-f2)*3.2+.55,0.,1.);vec3 cl=mix(uCloudD,uCloud,li)+uGlow*pow(s,5.)*.35*(1.-uCov);c=mix(c,cl,k*smoothstep(.0,.16,d.y)*.94);}
 c+=uFlash*vec3(.7,.75,1.)*(.4+.6*fb(d.xz*3.));if(d.y<0.)c=mix(c,uHor*.42,smoothstep(0.,-.12,d.y));gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export class Sky {
  constructor(scene, renderer, q) {
    this.scene = scene; this.r = renderer; this.t = 8.6; this.speed = 1 / 60; this.w = { ...WEATHERS.limpo }; this.kind = 'limpo'; this.auto = true; this.next = 150; this.flash = 0; this.wet = 0;
    const u = (this.u = { uSun: { value: new THREE.Vector3() }, uZen: { value: C(0) }, uHor: { value: C(0) }, uGlow: { value: C(0) }, uCloud: { value: C(0) }, uCloudD: { value: C(0) }, uCov: { value: 0 }, uT: { value: 0 }, uNight: { value: 0 }, uFlash: { value: 0 } });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(50, 40, 24), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, depthWrite: false })); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#bcd3ff', '#6b5a45', 0.3); scene.add(this.hemi); scene.fog = new THREE.Fog('#aabbcc', 60, 700);
    this.pm = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene(); this.envDome = new THREE.Mesh(this.dome.geometry, this.dome.material); this.envScene.add(this.envDome); this.envKey = -99; this.pool = []; this.setQuality(q); this.buildRain();
  }
  setQuality(q) {
    this.q = q; const s = this.sun.shadow; if (s.map) { s.map.dispose(); s.map = null; } s.mapSize.set(q.shadow || 512, q.shadow || 512); this.sun.castShadow = q.shadow > 0; const d = q.shadowDist; Object.assign(s.camera, { left: -d, right: d, top: d, bottom: -d, near: 1, far: 420 }); s.camera.updateProjectionMatrix(); s.bias = -0.00006; s.normalBias = d / 900; this.sd = d;
    for (const l of this.pool) { this.scene.remove(l, l.target); l.dispose(); } this.pool = []; for (let i = 0; i < q.lamps; i++) { const l = new THREE.SpotLight('#ffc27a', 0, 40, 1.2, 0.85, 1.6); this.scene.add(l, l.target); this.pool.push(l); }
  }
  setWeather(k) { this.kind = k; }
  get night() { return this.u.uNight.value; }
  update(dt, cam, world, focus) {
    this.t = (this.t + dt * this.speed) % 24; const W = WEATHERS[this.kind], k = Math.min(1, dt * 0.12); for (const n in W) this.w[n] = lerp(this.w[n], W[n], k);
    if (this.auto) { this.next -= dt; if (this.next < 0) { const r = Math.random(); this.kind = r < 0.5 ? 'limpo' : r < 0.75 ? 'nublado' : r < 0.9 ? 'garoa' : 'tempestade'; this.next = 140 + Math.random() * 220; } }
    const rain = this.w.rain; this.wet += ((rain > 0.05 ? 1 : 0) - this.wet) * Math.min(1, dt * (rain > 0.05 ? 0.09 * (0.5 + rain) : 0.012)); world.rain = this.wet * 0.9; shared.uWet.value = this.wet; shared.uPuddle.value = ss(0.25, 0.9, this.wet) * (0.6 + 0.4 * rain); shared.uTime.value += dt; shared.uWind.value = this.w.wind;
    const a = ((this.t - 6) / 12) * Math.PI, el = Math.sin(a), sun = this.u.uSun.value.set(Math.cos(a) * 0.86, el, 0.42).normalize(); const day = ss(-0.12, 0.22, el), gold = ss(0.42, 0.04, el) * ss(-0.2, 0.0, el), cov = this.w.cloud, over = ss(0.45, 0.95, cov), nig = 1 - ss(-0.14, 0.08, el); this.u.uNight.value = nig; shared.uNight.value = nig;
    const mix = (o, n, d, g) => { o.copy(C(n)).lerp(C(d), day); if (g) o.lerp(C(g), gold * (1 - over)); return o; }; mix(this.u.uZen.value, '#03050c', '#1c56a8', '#2f4a86').lerp(C(day > 0.5 ? '#6f7c88' : '#0b0d12'), over * 0.85); mix(this.u.uHor.value, '#0c1220', '#a8c9e6', '#f0a56a').lerp(C(day > 0.5 ? '#98a3ab' : '#14161c'), over * 0.85); mix(this.u.uGlow.value, '#000000', '#fff1d8', '#ff8a3c').multiplyScalar(ss(-0.1, 0.1, el)); mix(this.u.uCloud.value, '#1a2030', '#ffffff', '#ffc9a0').multiplyScalar(lerp(1.05, 0.62, over)); mix(this.u.uCloudD.value, '#0a0d14', '#8f9fb4', '#8d6a78').multiplyScalar(lerp(1, 0.6, over));
    if (rain > 0.7 && Math.random() < dt * 0.09) { this.flash = 1; this.onThunder && this.onThunder(0.4 + Math.random() * 2.5); } this.flash = Math.max(0, this.flash - dt * 4); this.u.uFlash.value = this.flash * (Math.random() < 0.7 ? 1 : 0.2); this.u.uCov.value = cov; this.u.uT.value += dt * (1 + this.w.wind);
    const moon = el < -0.02, L = this.sun, dir = moon ? new THREE.Vector3(-sun.x, Math.abs(sun.y) + 0.25, -sun.z).normalize() : sun.clone(); if (dir.y < 0.06) dir.y = 0.06; L.color.copy(moon ? C('#8fa8d8') : C('#fff3df').lerp(C('#ff9a55'), gold)); L.intensity = (moon ? 0.22 * ss(-0.02, -0.15, el) : 3.7 * ss(-0.02, 0.13, el)) * lerp(1, 0.16, over) + this.flash * 2;
    const tx = (2 * this.sd) / (this.q.shadow || 512), f = focus; this._r ||= new THREE.Matrix4(); this._r.lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); const inv = this._r.clone().invert(), p = f.clone().applyMatrix4(inv); p.x = Math.round(p.x / tx) * tx; p.y = Math.round(p.y / tx) * tx; p.applyMatrix4(this._r); L.target.position.copy(p); L.position.copy(p).addScaledVector(dir, 200);
    this.hemi.intensity = lerp(0.8, 0.4, day) + gold * 0.95 + over * day * 1.1 + this.flash; this.hemi.color.copy(this.u.uZen.value).lerp(C('#ffffff'), 0.4); this.dome.position.copy(cam.position);
    const fg = this.scene.fog; fg.color.copy(this.u.uHor.value).multiplyScalar(0.92); fg.near = lerp(this.q.far * 0.25, 12, rain * 0.7 + over * 0.12); fg.far = lerp(this.q.far, this.q.far * 0.42, rain);
    const key = this.t * 1.6 + cov * 4 + (nig > 0.99 ? 0 : 0); if (Math.abs(key - this.envKey) > 1) { this.envKey = key; const old = this.rt; const nT = this.u.uFlash.value; this.u.uFlash.value = 0; this.envDome.material.toneMapped = false; this.rt = this.pm.fromScene(this.envScene, 0.02, 0.1, 100); this.u.uFlash.value = nT; this.scene.environment = this.rt.texture; if (old) old.dispose(); } this.scene.environmentIntensity = lerp(0.9, 0.62, day);
    this.updateRain(cam, rain);
  }
  // luzes de poste: usa as mais próximas do jogador
  lamps(world, x, z, M) {
    const n = this.night, on = n > 0.35 || this.w.cloud > 0.97 ? Math.max(n, 0.22) : 0; M.lamp.emissiveIntensity = on * 9; M.lit.emissiveIntensity = ss(0.3, 0.9, n) * 1.15; M.sign.emissiveIntensity = ss(0.2, 0.8, n) * 0.75;
    if (!this.pool.length) return; if (on && (!this.lp || Math.hypot(this.lp.x - x, this.lp.z - z) > 4)) { this.lp = { x, z }; const a = []; for (const l of world.lamps) { const d = (l.x - x) ** 2 + (l.z - z) ** 2; if (d < 9000) a.push([d, l]); } a.sort((p, q) => p[0] - q[0]); const near = a.slice(0, this.pool.length).map((q) => q[1]); for (const L of this.pool) if (!near.includes(L.src)) L.src = null; for (const l of near) if (!this.pool.some((L) => L.src === l)) { const L = this.pool.find((q) => !q.src); if (L) { L.src = l; L.f = 0; const y = terrain(l.x, l.z); L.position.set(l.x, y + l.h, l.z); L.target.position.set(l.x, y, l.z); L.k = l.h > 9 ? 760 : 330; L.distance = l.h * 5; } } }
    for (const L of this.pool) { L.f = Math.min(1, (L.f || 0) + 0.06); L.intensity = L.src ? on * (L.k || 100) * L.f : 0; }
  }
  buildRain() {
    const n = 5200, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.ru = { uT: shared.uTime, uC: { value: new THREE.Vector3() }, uA: { value: 0 }, uV: { value: new THREE.Vector3() }, uCol: { value: C('#c8d6e4') } }; this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.ru, vertexShader: `attribute float e;uniform vec3 uC,uV;uniform float uT;varying float a;void main(){vec3 S=vec3(26.,14.,26.);vec3 v=vec3(1.4,-17.,.8);vec3 p=mod(position*S+v*uT-uC,S)-S*.5+uC+vec3(0.,3.,0.);p-=(v-uV)*.026*e;a=(1.-e)*.8+.1;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `varying float a;uniform float uA;uniform vec3 uCol;void main(){gl_FragColor=vec4(uCol,a*uA);}` })); this.rain.frustumCulled = false; this.scene.add(this.rain);
    const m = 700, q = new Float32Array(m * 3); for (let i = 0; i < m * 3; i++) q[i] = Math.random(); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(q, 3)); this.splash = new THREE.Points(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.ru, uY: { value: 0 } }, vertexShader: `uniform vec3 uC;uniform float uT,uY;varying float t;void main(){t=fract(uT*3.+position.y*7.);float id=floor(uT*3.+position.y*7.);vec2 r=fract(position.xz+vec2(.37,.71)*id);vec2 p=(r-.5)*16.+uC.xz;vec4 m=viewMatrix*vec4(p.x,uY+.03+t*.05,p.y,1.);gl_PointSize=(4.+t*22.)*4./-m.z;gl_Position=projectionMatrix*m;}`, fragmentShader: `varying float t;uniform float uA;uniform vec3 uCol;void main(){vec2 c=gl_PointCoord*2.-1.;c.y*=2.2;float d=length(c);float r=smoothstep(.75,.9,d)*smoothstep(1.,.92,d);gl_FragColor=vec4(uCol,r*(1.-t)*uA*1.4);}` })); this.splash.frustumCulled = false; this.scene.add(this.splash);
  }
  updateRain(cam, r) { this.rain.visible = this.splash.visible = r > 0.03; if (!this.rain.visible) return; this.ru.uC.value.copy(cam.position); this.ru.uA.value = 0.34 * r * lerp(1, 0.4, this.night); this.rain.geometry.setDrawRange(0, Math.floor(5200 * Math.min(1, r * (this.q.rain || 1))) * 2); if (this.vel) this.ru.uV.value.copy(this.vel); this.splash.material.uniforms.uY.value = this.gy || 0; }
}
export const QUALITY = {
  baixa: { trees: 25, shadow: 0, shadowDist: 30, R: 2, Rd: 0.35, far: 330, lamps: 0, tex: 512, post: false, traffic: 8, peds: 8, tufts: false, rain: 0.35, mirror: 0, aa: false },
  media: { trees: 45, shadow: 1024, shadowDist: 30, R: 3, Rd: 0.6, far: 520, lamps: 3, tex: 1024, post: false, traffic: 14, peds: 16, tufts: true, rain: 0.6, mirror: 0, aa: true },
  alta: { trees: 80, shadow: 2048, shadowDist: 44, R: 4, Rd: 1.1, far: 760, lamps: 6, tex: 1024, post: true, bloom: true, traffic: 22, peds: 26, tufts: true, rain: 1, mirror: 256, aa: true },
  ultra: { trees: 120, shadow: 4096, shadowDist: 62, R: 6, Rd: 2.6, far: 1200, lamps: 8, tex: 2048, post: true, bloom: true, ao: true, traffic: 32, peds: 40, tufts: true, rain: 1, mirror: 512, aa: true },
};
