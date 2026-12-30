// Malhas do mundo por célula de 90 m, geradas sob demanda (carregamento progressivo) em dois níveis:
// "base" (sempre) e "detail" (só perto). Longe: silhueta da cidade e relevo em baixa resolução.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, Kit, rod } from './gfx.js';
import { B, N, CITY, SW, ROADS, TRACK, FAV, terrain, hwX, hwZ, isAv, lotGeom, rng, noise, SHOPS } from './world.js';
import { signIndex, signUV } from './textures.js';

export const shared = { uTime: { value: 0 }, uWet: { value: 0 }, uPuddle: { value: 0 }, uNight: { value: 0 }, uWind: { value: 0.3 } };
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vno(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
// chão: UV de mundo, variação ampla (quebra repetição), molhado e poças
function groundShader(m, opt = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWet: shared.uWet, uPuddle: shared.uPuddle, uTime: shared.uTime, uMap2: { value: opt.map2 || null } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;${opt.map2 ? 'attribute float aMix;varying float vMix;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;${opt.map2 ? 'vMix=aMix;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform float uWet,uPuddle,uTime;${opt.map2 ? 'varying float vMix;uniform sampler2D uMap2;' : ''}float gPud;${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${opt.map2 ? 'diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uMap2,vMapUv*.83).rgb,smoothstep(.25,.75,vMix+(vno(vWp.xz*1.3)-.5)*.5));' : ''}
        float mac=vno(vWp.xz*.11)*.6+vno(vWp.xz*.37)*.4; diffuseColor.rgb*=.78+.44*mac;
        gPud=${opt.puddle ? 'smoothstep(.60,.72,vno(vWp.xz*.21+7.)*.7+vno(vWp.xz*.7)*.3+uPuddle*.16-.02)*uPuddle' : '0.'}; diffuseColor.rgb*=1.-uWet*.42; diffuseColor.rgb*=1.-gPud*.45;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,roughnessFactor*.42,uWet);roughnessFactor=mix(roughnessFactor,.03,gPud);`)
      .replace('#include <normal_fragment_maps>', `vec3 nFlat=normal;\n#include <normal_fragment_maps>\nvec2 rp=vWp.xz*9.;float rt=uTime*3.;vec3 rip=vec3(vno(rp+rt)-.5,0.,vno(rp.yx-rt)-.5)*.06*uWet;normal=normalize(mix(normal,nFlat+rip,max(gPud,uWet*.25)));`);
  }; return m;
}
export function makeMaterials(T, quality) {
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), hq = quality !== 'baixa';
  const tx = (t, ns = 1) => ({ map: t.map, ...(hq ? { normalMap: t.normalMap, roughnessMap: t.roughnessMap, normalScale: new THREE.Vector2(ns, ns) } : { roughness: 0.9 }) });
  const M = {
    road: groundShader(std(tx(T.road, 0.55)), { puddle: true }), track: groundShader(std({ ...tx(T.road, 0.6), color: '#8a8c92' }), { puddle: true }), walk: groundShader(std(tx(T.concrete)), { puddle: true }), stone: groundShader(std(tx(T.portuguese)), { puddle: true }),
    ground: groundShader(std(tx(T.grass)), { map2: T.dirt.map }), dirt: groundShader(std(tx(T.dirt)), { puddle: true }),
    plaster: std(tx(T.plaster, 0.35)), brick: std(tx(T.brick, 1.2)), conc: std({ ...tx(T.concrete, 0.6) }), tile: std(tx(T.tile, 1.3)), corr: std({ ...tx(T.corr), metalness: 0.35, side: THREE.DoubleSide }),
    solid: std({ roughness: 0.75 }), metal: std({ roughness: 0.42, metalness: 0.75 }), blue: std({ roughness: 0.5 }),
    glass: std({ roughness: 0.08, metalness: 0.6, color: '#33424c', envMapIntensity: 1.2 }), lit: std({ roughness: 0.2, metalness: 0.3, color: '#4a5358', emissive: '#ffc983', emissiveIntensity: 0 }),
    lamp: std({ emissive: '#ffd9a0', emissiveIntensity: 0, color: '#cfcfcf' }), sign: std({ map: T.signs, roughness: 0.55, emissiveMap: T.signs, emissive: '#ffffff', emissiveIntensity: 0 }), signDull: std({ map: T.signs, roughness: 0.8 }),
    grille: std({ map: T.grille, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.5 }),
    paint: std({ map: T.paint, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.6 }), pothole: std({ map: T.pothole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, roughness: 0.95 }),
    wire: new THREE.LineBasicMaterial({ color: '#14161a' }),
  };
  for (const k of ['road', 'track', 'walk', 'stone', 'ground', 'dirt', 'paint', 'pothole', 'glass', 'lit']) M[k].userData.noCast = true;
  return M;
}

const GND = new Set(['road', 'track', 'walk', 'stone', 'dirt']);
export class Chunks {
  constructor(world, scene, T, quality) {
    this.w = world; this.scene = scene; this.T = T; this.M = makeMaterials(T, quality); this.live = new Map(); this.queue = []; this.job = null; this.R = 4; this.Rd = 1.6; this.root = new THREE.Group(); scene.add(this.root);
    this.bySegs = new Map(); const put = (m, x, z, o) => { const k = Math.floor(x / B) + ',' + Math.floor(z / B); if (!m.has(k)) m.set(k, []); m.get(k).push(o); };
    for (const r of ROADS) for (let i = 0; i < r.pts.length - 1; i++) put(this.bySegs, (r.pts[i][0] + r.pts[i + 1][0]) / 2, (r.pts[i][1] + r.pts[i + 1][1]) / 2, { r, i });
    const idx = (a) => { const m = new Map(); for (const o of a) put(m, o.x, o.z, o); return m; };
    this.fav = idx(world.favHouses); this.dec = idx(world.decor); this.prop = idx(world.props); this.feats = idx(world.features); this.fen = new Map(); for (const f of world.fences) for (let i = 0; i < f.length - 1; i++) put(this.fen, f[i][0], f[i][1], [f[i], f[i + 1]]);
    this.poleIdx = new Map(); for (const p of world.poles) put(this.poleIdx, p.pts[1].x, p.pts[1].z, p);
    this.buildFar(); this.buildTrees();
  }
  // ---------- carregamento progressivo ----------
  update(x, z, budget = 4) {
    const ci = Math.floor(x / B), cj = Math.floor(z / B);
    if (ci !== this.ci || cj !== this.cj) {
      this.ci = ci; this.cj = cj; const want = []; const R = this.R;
      for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) { const d = Math.hypot((i + 0.5) * B - x, (j + 0.5) * B - z) / B; if (d < R + 0.4 && Math.abs(i) < 19 && Math.abs(j) < 15) want.push([d, i, j]); }
      want.sort((a, b) => a[0] - b[0]); this.queue = want.filter((q) => !this.live.has(q[1] + ',' + q[2]));
      for (const [k, c] of this.live) { const d = Math.hypot((c.i + 0.5) * B - x, (c.j + 0.5) * B - z) / B; if (d > R + 1.2) { this.root.remove(c.g); c.g.traverse((o) => o.geometry && o.geometry.dispose()); this.live.delete(k); } }
      this.px = null;
    }
    const t0 = performance.now();
    while (performance.now() - t0 < budget) {
      if (!this.job) { const q = this.queue.shift(); if (!q) break; const k = q[1] + ',' + q[2]; if (this.live.has(k)) continue; this.job = this.build(q[1], q[2]); }
      if (this.job.next().done) this.job = null;
    }
    for (const c of this.live.values()) { const dx = Math.max(c.i * B - x, x - (c.i + 1) * B, 0), dz = Math.max(c.j * B - z, z - (c.j + 1) * B, 0); const d = Math.hypot(dx, dz), near = d < (this.sd || 40) + 6, far = d > 190; c.det.visible = d < this.Rd * B; if (c.near !== near) { c.near = near; for (const G of [c.bg, c.det]) for (const m of G.children) if (m.isMesh) m.castShadow = near && !m.material.userData.noCast; } if (c.far !== far) { c.far = far; for (const m of c.bg.children) if (m.name === 'pothole' || m.name === 'stone' || m.name === 'paint') m.visible = !far; } }
    if (Math.hypot(x - (this.px ?? 1e9), z - (this.pz ?? 1e9)) > 14) { this.px = x; this.pz = z; this.placeTrees(x, z); }
  }
  get pending() { return this.queue.length + (this.job ? 1 : 0); }
  // superfície retangular seguindo o relevo
  sheet(b, k, x0, z0, x1, z1, off, step = 9, col = '#fff') {
    const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil((z1 - z0) / step)), g = b.g(k), v = g.v;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz; this.vert(g, x, z, terrain(x, z) + off, col); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = v + j * (nx + 1) + i, c = a + nx + 1; g.i.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  vert(g, x, z, y, col = '#fff') { const e = 1, hx = terrain(x + e, z) - terrain(x - e, z), hz = terrain(x, z + e) - terrain(x, z - e), l = 1 / Math.hypot(hx / 2, 1, hz / 2); g.p.push(x, y, z); g.n.push((-hx / 2) * l, l, (-hz / 2) * l); g.u.push(x, z); const c = col === '#fff' ? 1 : col; g.c.push(c, c, c); g.v++; }
  strip(b, k, x0, z0, x1, z1, w, off, col, step = 8) { // faixa pintada
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / step)), dx = (x1 - x0) / L, dz = (z1 - z0) / L, px = -dz * w / 2, pz = dx * w / 2;
    for (let i = 0; i < n; i++) { const a = i / n, c = (i + 1) / n, P = (t, s) => { const x = x0 + (x1 - x0) * t + px * s, z = z0 + (z1 - z0) * t + pz * s; return [x, terrain(x, z) + off, z]; }; const l = L / n; b.quadW(k, P(a, -1), P(a, 1), P(c, 1), P(c, -1), col, [0, a * L, w, a * L, w, a * L + l, 0, a * L + l], [0, 1, 0]); }
  }

  *build(i, j) {
    const b = new Batch(), d = new Batch(), W = this.w, key = i + ',' + j, wires = [];
    if (i >= -N && i <= N && j >= -N && j <= N) { yield* this.city(i, j, b, d, wires); }
    if (!(i >= -N && i < N && j >= -N && j < N)) { this.wild(i, j, b); yield; }
    for (const s of this.bySegs.get(key) || []) this.ribbon(b, s.r, s.i); yield;
    let n = 0; for (const h of this.fav.get(key) || []) { this.favHouse(b, d, h); if (++n % 5 === 0) yield; }
    for (const o of this.feats.get(key) || []) this.feature(b, d, o);
    for (const o of this.dec.get(key) || []) this.deco(b, d, o, wires); yield;
    for (const [p, q] of this.fen.get(key) || []) { for (const e of [p]) { const h = terrain(...e); d.at(0, 0, 0); d.cylW('solid', [e[0], h - 0.2, e[1]], [e[0], h + 1.25, e[1]], 0.05, 0.045, 5, '#6b5a45'); } for (const y of [0.45, 0.8, 1.15]) wires.push([p[0], terrain(...p) + y, p[1]], [q[0], terrain(...q) + y, q[1]]); }
    this.arena(i, j, b, d); yield;
    const g = new THREE.Group(), A = { alias: { metal: 'solid', blue: 'solid' } }, bg = b.build(this.M, A); g.add(bg); yield; const det = d.build(this.M, A);
    if (wires.length) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(wires.flat(), 3)); const l = new THREE.LineSegments(lg, this.M.wire); l.matrixAutoUpdate = false; det.add(l); }
    g.add(det); this.root.add(g); this.live.set(key, { i, j, g, det, bg });
  }

  // ---------- terreno fora da cidade ----------
  wild(i, j, b) {
    const n = 18, s = B / n, x0 = i * B, z0 = j * B, g = b.g('ground'); g.mix = []; const W = this.w, v = g.v;
    for (let q = 0; q <= n; q++) for (let p = 0; p <= n; p++) {
      const x = x0 + p * s, z = z0 + q * s; let off = 0, mix = noise(x * 0.02 + 9, z * 0.02) * 0.55; const r = W.roadAt(x, z, 2.2); if (r) { off = -0.3; mix = 0.9; } else if (W.roadAt(x, z, 5.5)) mix = Math.max(mix, 0.62);
      if (x > TRACK.x0 - 1 && x < TRACK.x1 + 1 && z > TRACK.z0 - 1 && z < TRACK.z1 + 1) off = -0.3; if (Math.abs(x) < CITY + 9 && Math.abs(z) < CITY + 9) off = -0.35;
      const f = Math.hypot(x - FAV.x, z - FAV.z); if (f < 215) mix = Math.max(mix, 0.95 - Math.max(0, f - 150) / 80);
      this.vert(g, x, z, terrain(x, z) + off); g.mix.push(mix);
    }
    for (let q = 0; q < n; q++) for (let p = 0; p < n; p++) { const a = v + q * (n + 1) + p, c = a + n + 1; g.i.push(a, c, a + 1, a + 1, c, c + 1); }
    const build = b.build.bind(b); b.build = (M) => { const G = build(M); const m = G.children.find((o) => o.name === 'ground'); m.geometry.setAttribute('aMix', new THREE.Float32BufferAttribute(g.mix, 1)); return G; };
  }
  // ---------- vias poligonais ----------
  ribbon(b, r, i) {
    const P = r.pts, n = P.length - 1, at = (k) => (r.closed ? P[((k % n) + n) % n] : P[Math.max(0, Math.min(n, k))]);
    const nor = (k) => { const a = at(k - 1), c = at(k + 1), x = c[0] - a[0], z = c[1] - a[1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; };
    const A = at(i), C = at(i + 1), na = nor(i), nc = nor(i + 1), k = r.type === 'terra' ? 'dirt' : r.type === 'beco' ? 'walk' : 'road', col = r.type === 'favela' ? 0.92 : 1, g = b.g(k), v = g.v, nw = Math.max(2, Math.ceil(r.hw * 2 / 3)), off = r.type === 'terra' ? 0.035 : 0.05;
    for (let e = 0; e < 3; e++) for (let s = 0; s <= nw; s++) { const t = e / 2, o = (s / nw * 2 - 1) * r.hw, x = A[0] + (C[0] - A[0]) * t + (na[0] + (nc[0] - na[0]) * t) * o, z = A[1] + (C[1] - A[1]) * t + (na[1] + (nc[1] - na[1]) * t) * o; this.vert(g, x, z, terrain(x, z) + off, col); }
    for (let e = 0; e < 2; e++) for (let s = 0; s < nw; s++) { const a = v + e * (nw + 1) + s, c = a + nw + 1; g.i.push(a, a + 1, c, a + 1, c + 1, c); }
    const ln = (o, w, colr, f0 = 0, f1 = 1) => { const q = (n2, p, t) => [p[0] + n2[0] * o, p[1] + n2[1] * o]; const a = q(na, A), c = q(nc, C); this.strip(b, 'paint', a[0] + (c[0] - a[0]) * f0, a[1] + (c[1] - a[1]) * f0, a[0] + (c[0] - a[0]) * f1, a[1] + (c[1] - a[1]) * f1, w, off + 0.015, colr); };
    if (r.type === 'rodovia') { for (const s of [-1, 1]) { ln(s * 10.2, 0.14, '#f2f2ee'); ln(s * 1.6, 0.14, '#f2b705'); ln(s * 5.9, 0.12, '#f2f2ee', 0, 0.42); } const m = [A, C].map((p, e) => { const q = e ? nc : na; return [p[0] - q[0] * 0.3, p[1] - q[1] * 0.3, p[0] + q[0] * 0.3, p[1] + q[1] * 0.3]; }); const y = (x, z, h) => [x, terrain(x, z) + h, z]; const a = m[0], c = m[1]; b.quadW('conc', y(a[0], a[1], 0), y(c[0], c[1], 0), y(c[0], c[1], 0.8), y(a[0], a[1], 0.8), '#c9c9c2'); b.quadW('conc', y(c[2], c[3], 0), y(a[2], a[3], 0), y(a[2], a[3], 0.8), y(c[2], c[3], 0.8), '#c9c9c2'); b.quadW('conc', y(a[2], a[3], 0.8), y(a[0], a[1], 0.8), y(c[0], c[1], 0.8), y(c[2], c[3], 0.8), '#d9d9d2'); }
    else if (r.type === 'avenida') { ln(0.12, 0.12, '#f2b705'); ln(-0.12, 0.12, '#f2b705'); for (const s of [-1, 1]) { ln(s * 8, 0.12, '#f2f2ee'); ln(s * 4.2, 0.12, '#f2f2ee', 0, 0.4); } } else if (r.type === 'rua') ln(0, 0.12, '#f2b705', 0, 0.45);
  }

  // ---------- cidade ----------
  *city(i, j, b, d, wires) {
    const x = i * B, z = j * B, hx = hwX(i), hz = hwZ(j), W = this.w;
    // cruzamento, rua vertical e rua horizontal
    this.sheet(b, 'road', x - hx, z - hz, x + hx, z + hz, 0);
    if (j < N) this.street(b, d, 'x', i, j); if (i < N) this.street(b, d, 'z', j, i);
    for (const p of this.poleIdx.get(i + ',' + j) || []) this.poleLine(b, d, p, wires);
    for (const p of this.prop.get(i + ',' + j) || []) this.propMesh(b, d, p); yield;
    const bl = W.blocks.get(i + ',' + j); if (!bl) return;
    const { x0, x1, z0, z1 } = bl, centro = Math.max(Math.abs(i + 0.5), Math.abs(j + 0.5)) < 2.1, wk = centro || bl.kind === 'praca' ? 'stone' : 'walk';
    this.sheet(b, wk, x0, z0, x1, z1, 0.14); // laje da quadra com meio-fio
    for (const [a, c, e, f] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) { const L = Math.hypot(e - a, f - c), n = Math.ceil(L / 9); for (let q = 0; q < n; q++) { const X = (t) => [a + (e - a) * t, c + (f - c) * t], p = X(q / n), r = X((q + 1) / n), h = (v, o) => [v[0], terrain(v[0], v[1]) + o, v[1]]; b.quadW('conc', h(r, -0.05), h(p, -0.05), h(p, 0.145), h(r, 0.145), '#e2e0d8'); } }
    if (bl.kind === 'praca') this.square(b, d, bl); else if (bl.kind === 'campo') this.pitch(b, d, bl); else if (bl.kind !== 'quadra' && bl.kind !== 'galpoes') this.special(b, d, bl);
    let n = 0; for (const o of bl.lots) { this.lot(b, d, o); if (++n % 4 === 0) yield; }
  }
  street(b, d, ax, k, j) {
    const V = ax === 'x', hw = V ? hwX(k) : hwZ(k), c = k * B, a0 = j * B + (V ? hwZ(j) : hwX(j)), a1 = (j + 1) * B - (V ? hwZ(j + 1) : hwX(j + 1)), av = isAv(ax, k), R = rng(k * 71 + j * 131 + (V ? 9 : 0));
    V ? this.sheet(b, 'road', c - hw, a0, c + hw, a1, 0) : this.sheet(b, 'road', a0, c - hw, a1, c + hw, 0);
    const S = (o, t0, t1, w, col) => (V ? this.strip(b, 'paint', c + o, t0, c + o, t1, w, 0.014, col) : this.strip(b, 'paint', t0, c + o, t1, c + o, w, 0.014, col));
    const cross = av || isAv(V ? 'z' : 'x', j) || isAv(V ? 'z' : 'x', j + 1);
    if (av) { for (const s of [-1, 1]) { S(s * (hw - 0.35), a0 + 5, a1 - 5, 0.12, '#f2f2ee'); for (let t = a0 + 7; t < a1 - 9; t += 7) S(s * 4.7, t, t + 3, 0.12, '#f2f2ee'); } const m0 = a0 + 5, m1 = a1 - 5; V ? this.sheet(b, 'walk', c - 0.9, m0, c + 0.9, m1, 0.14) : this.sheet(b, 'walk', m0, c - 0.9, m1, c + 0.9, 0.14); for (const s of [-1, 1]) for (let q = 0; q < 8; q++) { const p = m0 + (m1 - m0) * q / 8, r = m0 + (m1 - m0) * (q + 1) / 8, P = (t, h) => (V ? [c + s * 0.9, terrain(c + s * 0.9, t) + h, t] : [t, terrain(t, c + s * 0.9) + h, c + s * 0.9]); const A = [P(p, 0), P(r, 0), P(r, 0.145), P(p, 0.145)]; (s > 0) === V ? b.quadW('conc', A[1], A[0], A[3], A[2], '#e8c93a') : b.quadW('conc', ...A, '#e8c93a'); } }
    else if (hw > 4) for (let t = a0 + 6; t < a1 - 6; t += 5.2) S(0, t, t + 2.2, 0.1, '#e9b21a');
    if (cross) for (const [t, s] of [[a0 + 1.2, 1], [a1 - 4.2, -1]]) for (let o = -hw + 0.5; o < hw - 0.3; o += 0.9) S(o + 0.2, t, t + 3, 0.45, '#f4f4f0'); // faixa de pedestres
    for (const e of [0, 1]) { const t = e ? a1 - 5.2 : a0 + 5.2, sd = (e ? 1 : -1) * (V ? -1 : 1), o = sd * hw / 2; V ? this.strip(b, 'paint', c + o - hw / 2 + 0.15, t, c + o + hw / 2 - 0.15, t, 0.35, 0.014, '#f4f4f0') : this.strip(b, 'paint', t, c + o - hw / 2 + 0.15, t, c + o + hw / 2 - 0.15, 0.35, 0.014, '#f4f4f0');
      if (!av) { const px = c + sd * (hw + 0.45), h = V ? [px, t] : [t, px], y = terrain(...h) + 0.14; const rot = V ? (e ? Math.PI : 0) : (e ? -Math.PI / 2 : Math.PI / 2); d.at(h[0], y, h[1], rot); d.cyl('metal', [0, 0, 0], [0, 2.5, 0], 0.03, 0.03, 6, '#9aa0a3'); this.octagon(d, 0, 2.25, 0.04, 0.32); } }
  }
  octagon(d, x, y, z, r) { const u = signUV(signIndex('PARE')), g = d.g('signDull'), v = g.v; const cx = (u[0] + u[2]) / 2, cy = (u[1] + u[3]) / 2, su = (u[2] - u[0]) / 2 * 0.72, sv = (u[3] - u[1]) / 2 * 0.98; const n = d.W(0, 0, 1), o = d.W(0, 0, 0), N3 = [n[0] - o[0], 0, n[2] - o[2]]; const add = (a, b2, tu, tv) => { g.p.push(...d.W(x + a, y + b2, z)); g.n.push(...N3); g.c.push(1, 1, 1); g.u.push(tu, tv); g.v++; }; add(0, 0, cx, cy); for (let i = 0; i <= 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4, c = Math.cos(a) * r, s = Math.sin(a) * r; add(c, s, cx + c / r * su, cy + s / r * sv); } for (let i = 0; i < 8; i++) g.i.push(v, v + 1 + i, v + 2 + i); }
  sign(b, i, x, y, z, w, h, k = 'sign') { const u = signUV(signIndex(i)); b.quad(k, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], '#fff', [u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]]); }

  // janela com caixilho, vidro e peitoril (vidro às vezes aceso à noite)
  window(b, d, x, y, z, w, h, lit, frame = '#e9e9e6', grade = false) {
    b.quad(lit ? 'lit' : 'glass', [x - w / 2, y, z + 0.02], [x + w / 2, y, z + 0.02], [x + w / 2, y + h, z + 0.02], [x - w / 2, y + h, z + 0.02]);
    d.box('solid', x, y - 0.06, z + 0.06, w + 0.2, 0.06, 0.16, '#cfcac0', 4); d.box('solid', x, y + h, z + 0.03, w + 0.1, 0.06, 0.08, frame, 4); for (const s of [-1, 0, 1]) d.box('solid', x + s * w / 2, y, z + 0.03, 0.05, h, 0.06, frame, 7);
    if (grade) d.quad('grille', [x - w / 2, y, z + 0.1], [x + w / 2, y, z + 0.1], [x + w / 2, y + h, z + 0.1], [x - w / 2, y + h, z + 0.1], '#2a2c2e');
  }
  lot(b, d, o) {
    const g = lotGeom(o), R = rng(o.R), y0 = terrain(g.bx, g.bz) + 0.1, rot = Math.atan2(g.nx, g.nz), W = g.hw * 2, D = g.hd * 2, F = g.hd, t = o.t, lit = () => R() < 0.42, H = t === 'galpao' ? 7 : o.fl * 3 + (t === 'comercio' ? 0.6 : 0);
    const mat = t === 'tijolo' ? 'brick' : 'plaster', col = t === 'tijolo' ? '#fff' : o.col;
    b.at(g.bx, y0, g.bz, rot); b.box(mat, 0, -1, 0, W, H + 1, D, col, 1); d.at(g.bx, y0, g.bz, rot);
    if (t !== 'tijolo' && t !== 'galpao') d.box('plaster', 0, 0, F + 0.01, W, 0.9, 0.04, o.col2, 5); // barrado
    if (t === 'casa') {
      const h = 1.5 + R() * 0.7, e = 0.5, x = W / 2 + e, z = F + e; // telhado de duas águas
      b.quad('tile', [-x, H, z], [x, H, z], [x, H + h, 0], [-x, H + h, 0]); b.quad('tile', [x, H, -z], [-x, H, -z], [-x, H + h, 0], [x, H + h, 0]);
      for (const s of [-1, 1]) { const q = b.g(mat); b.quad(mat, s > 0 ? [W / 2, H, F] : [-W / 2, H, -F], s > 0 ? [W / 2, H, -F] : [-W / 2, H, F], [s * W / 2, H + h * 0.95, 0], [s * W / 2, H + h * 0.95, 0], col); }
      this.door(b, d, -W * 0.22, F, 1, 2.1, R); this.window(b, d, W * 0.2, 0.95, F, 1.5, 1.15, lit(), '#e9e9e6', R() < 0.6);
      d.box('tile', 0, 2.55, F + 0.9, W * 0.96, 0.08, 1.8, '#d8d8d8'); for (const s of [-1, 1]) d.box('plaster', s * W * 0.45, 0, F + 1.65, 0.2, 2.6, 0.2, col, 3);
    } else if (t === 'sobrado' || t === 'tijolo' || t === 'comercio') {
      b.box(mat, 0, H, F - 0.1, W, 0.75, 0.2, col, 1); b.box(mat, 0, H, -F + 0.1, W, 0.75, 0.2, col, 1); for (const s of [-1, 1]) b.box(mat, s * (W / 2 - 0.1), H, 0, 0.2, 0.75, D - 0.4, col, 1);
      this.waterTank(d, -W * 0.22, H, -F * 0.3, R); if (t !== 'comercio' && R() < 0.5) { b.quad('corr', [-W / 2, H + 2.3, F], [W / 2, H + 2.3, F], [W / 2, H + 2.8, -F], [-W / 2, H + 2.8, -F]); for (const [p, q] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) d.box('metal', p * (W / 2 - 0.15), H + 0.7, q * (F - 0.15), 0.08, 1.8, 0.08, '#777', 3); }
      let y = 0;
      if (t === 'comercio') {
        const n = W > 9 ? 2 : 1; for (let q = 0; q < n; q++) { const w = W / n - 0.9, x = (q - (n - 1) / 2) * (W / n), open = R() < 0.6; if (open) { b.quad('lit', [x - w / 2, 0.05, F + 0.02], [x + w / 2, 0.05, F + 0.02], [x + w / 2, 2.7, F + 0.02], [x - w / 2, 2.7, F + 0.02]); d.box('corr', x, 2.45, F + 0.12, w, 0.35, 0.22, '#d0d4d6'); d.box('solid', x - w * 0.25, 0.05, F + 0.06, 0.06, 2.4, 0.06, '#333', 5); d.box('solid', x + w * 0.25, 0.05, F + 0.06, 0.06, 2.4, 0.06, '#333', 5); } else { b.quad('corr', [x - w / 2, 0, F + 0.03], [x + w / 2, 0, F + 0.03], [x + w / 2, 2.7, F + 0.03], [x - w / 2, 2.7, F + 0.03], ['#b9bec2', '#7f96a8', '#a88f7a'][Math.floor(R() * 3)], [0, 0, 0, w, 2.7, w, 2.7, 0]); if (R() < 0.4) this.sign(d, 'GRAF' + (1 + Math.floor(R() * 4)), x, 0.4, F + 0.05, w * 0.92, w * 0.23, 'signDull'); } }
        b.box('solid', 0, 2.95, F + 0.12, W * 0.97, 1, 0.2, '#222', 4); this.sign(b, o.shop, 0, 2.97, F + 0.235, W * 0.95, 0.96);
        if (R() < 0.55) { const c = ['#c4242b', '#0c6b46', '#e2a012', '#224c8f'][Math.floor(R() * 4)], w = W * 0.95, m = Math.floor(w / 0.6); for (let q = 0; q < m; q++) { const a = -w / 2 + q * w / m, e = a + w / m; d.quad('solid', [a, 2.35, F + 1.5], [e, 2.35, F + 1.5], [e, 2.9, F + 0.1], [a, 2.9, F + 0.1], q % 2 ? '#f3f0e6' : c); d.quad('solid', [e, 2.34, F + 1.5], [a, 2.34, F + 1.5], [a, 2.89, F + 0.1], [e, 2.89, F + 0.1], q % 2 ? '#bbb' : c); d.quad('solid', [a, 2.12, F + 1.5], [e, 2.12, F + 1.5], [e, 2.35, F + 1.5], [a, 2.35, F + 1.5], q % 2 ? '#f3f0e6' : c); } }
        if (/BAR|LANCH|AÇAÍ|PASTEL|SORV/.test(SHOPS[o.shop])) for (let q = -1; q < 2; q += 2) { const x = q * W * 0.24, z = F + 1.5; d.box('solid', x, 0.68, z, 0.7, 0.04, 0.7, '#f3c313'); for (const [u, v] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) d.box('solid', x + u, 0, z + v, 0.04, 0.68, 0.04, '#e0b010', 3); for (const s of [-1, 1]) { d.box('solid', x + s * 0.62, 0.4, z, 0.42, 0.04, 0.42, '#f3c313'); d.box('solid', x + s * 0.82, 0.4, z, 0.04, 0.45, 0.42, '#f3c313'); for (const [u, v] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) d.box('solid', x + s * 0.62 + u, 0, z + v, 0.03, 0.4, 0.03, '#e0b010', 3); } }
        y = 1.1;
      } else { this.door(b, d, W * 0.28, F, 1, 2.1, R); if (W > 7) this.garage(b, d, -W * 0.18, F, Math.min(3, W * 0.42), 2.3, R); }
      for (let f = 1; f < o.fl; f++) {
        const yy = f * 3 + (t === 'comercio' ? 0.75 : 0), n = W > 8 ? 3 : 2; const bal = R() < 0.45;
        for (let q = 0; q < n; q++) this.window(b, d, (q - (n - 1) / 2) * (W / n), yy + (bal && q === 0 ? 0.1 : 0.9), F, 1.25, bal && q === 0 ? 2.1 : 1.15, lit());
        if (bal) { d.box('conc', 0, yy - 0.12, F + 0.55, W * 0.95, 0.12, 1.1, '#ddd'); this.rail(d, -W * 0.475, W * 0.475, yy, F + 1.07); }
        if (R() < 0.5) d.box('solid', W * 0.36, yy + 0.3, F + 0.18, 0.75, 0.5, 0.35, '#e4e4e0');
      }
      if (t === 'tijolo') for (const s of [-1, 1]) for (const v of [-1, 1]) for (let q = 0; q < 3; q++) d.cyl('metal', [s * (W / 2 - 0.2) + q * 0.06, H + 0.7, v * (F - 0.2)], [s * (W / 2 - 0.2) + q * 0.07, H + 1.6, v * (F - 0.2)], 0.012, 0.012, 4, '#7a4a2c');
    } else if (t === 'predio') {
      const n = Math.max(2, Math.floor(W / 2.7)), st = o.R % 3; b.box('plaster', 0, H, 0, W + 0.3, 0.9, D + 0.3, o.col2); b.box('plaster', 0, H + 0.9, -F * 0.2, W * 0.4, 2.6, D * 0.35, col, 1); this.waterTank(d, W * 0.25, H + 0.9, 0, R);
      for (let f = 0; f < o.fl; f++) { const y = f * 3; if (f === 0) { this.garage(b, d, -W * 0.25, F, 3, 2.4, R); this.door(b, d, W * 0.2, F, 1.6, 2.3, R, true); continue; }
        if (st === 0) b.box('conc', 0, y - 0.12, 0, W + 0.12, 0.2, D + 0.12, '#d5d2ca', 3);
        for (const [sd, zz] of [[1, F], [-1, F]]) { if (sd < 0) { b.at(g.bx, y0, g.bz, rot + Math.PI); } for (let q = 0; q < n; q++) { const x = (q - (n - 1) / 2) * (W / n); if (sd > 0) { this.window(b, d, x, y + 0.75, zz, W / n * 0.62, 1.5, lit(), st === 2 ? '#30343a' : '#e9e9e6'); if (st === 1 && q % 2 === 0) { d.box('conc', x, y - 0.1, F + 0.5, W / n * 0.95, 0.12, 1, '#dcd9d0'); this.rail(d, x - W / n * 0.47, x + W / n * 0.47, y, F + 0.97); } else if (R() < 0.25) d.box('solid', x, y + 0.15, F + 0.17, 0.7, 0.45, 0.34, '#e4e4e0'); } else b.quad(lit() ? 'lit' : 'glass', [x - 0.6, y + 0.8, F + 0.02], [x + 0.6, y + 0.8, F + 0.02], [x + 0.6, y + 2, F + 0.02], [x - 0.6, y + 2, F + 0.02]); } } b.at(g.bx, y0, g.bz, rot); }
    } else if (t === 'galpao') {
      b.quad('corr', [-W / 2 - 0.3, H, F + 0.3], [W / 2 + 0.3, H, F + 0.3], [W / 2 + 0.3, H + 2, 0], [-W / 2 - 0.3, H + 2, 0]); b.quad('corr', [W / 2 + 0.3, H, -F - 0.3], [-W / 2 - 0.3, H, -F - 0.3], [-W / 2 - 0.3, H + 2, 0], [W / 2 + 0.3, H + 2, 0]);
      b.box(mat, 0, H, F - 0.1, W, 1.3, 0.2, col, 1); this.garage(b, d, -W * 0.18, F, 5, 4.6, R); this.door(b, d, W * 0.28, F, 1.1, 2.2, R); this.sign(b, ['VENDE-SE', 6, 10, 19][o.R % 4], 0, H - 1.6, F + 0.03, Math.min(W * 0.6, 9), 1.7, 'signDull'); for (let q = -2; q < 3; q++) this.window(b, d, q * W * 0.18, 5.2, F, 1.6, 0.6, false, '#555');
    }
    if (o.corner && t !== 'galpao') { // lateral voltada para a rua: janelas, grafite ou propaganda pintada
      const s = o.corner, F2 = W / 2; b.at(g.bx, y0, g.bz, rot + s * Math.PI / 2); d.at(g.bx, y0, g.bz, rot + s * Math.PI / 2); const n = Math.max(2, Math.floor(D / 3.4)); if (t !== 'tijolo') d.box('plaster', 0, 0, F2 + 0.01, D, 0.9, 0.04, o.col2, 5);
      for (let f = 0; f < o.fl; f++) for (let q = 0; q < n; q++) { if (f === 0 && (t === 'comercio' || t === 'predio')) continue; this.window(b, d, (q - (n - 1) / 2) * (D / n), f * 3 + 0.95 + (t === 'comercio' ? 0.6 : 0), F2, 1.15, 1.1, lit(), '#e9e9e6', f === 0); }
      if (t === 'comercio' || t === 'predio') this.sign(d, R() < 0.6 ? 'GRAF' + (1 + Math.floor(R() * 4)) : o.shop, 0, 0.4, F2 + 0.04, Math.min(D * 0.8, 9), Math.min(D * 0.2, 2.25), 'signDull'); b.at(g.bx, y0, g.bz, rot); d.at(g.bx, y0, g.bz, rot);
    } else if (t === 'predio') for (const s of [-1, 1]) { b.at(g.bx, y0, g.bz, rot + s * Math.PI / 2); for (let f = 2; f < o.fl; f++) for (const x of [-D * 0.25, D * 0.25]) b.quad(lit() ? 'lit' : 'glass', [x - 0.55, f * 3 + 0.9, W / 2 + 0.02], [x + 0.55, f * 3 + 0.9, W / 2 + 0.02], [x + 0.55, f * 3 + 1.95, W / 2 + 0.02], [x - 0.55, f * 3 + 1.95, W / 2 + 0.02]); b.at(g.bx, y0, g.bz, rot); }
    if (g.wall) { // muro, portão social e de garagem
      const zw = o.d / 2 - 0.1, base = g.hd + (4.2 - 0); b.at(g.wallSeg[0], terrain(g.wallSeg[0], g.wallSeg[1]) + 0.1, g.wallSeg[1], rot); d.at(b.ox, b.oy, b.oz, rot); const w = o.w, pg = 2.9, ps = 1, c = R() < 0.25 ? '#fff' : o.col2, mw = c === '#fff' ? 'brick' : 'plaster', sx = -w / 2 + 0.5 + pg / 2, px = sx + pg / 2 + 0.5 + ps / 2, rest = w / 2 - (px + ps / 2);
      b.box(mw, -w / 2 + 0.25, -0.6, 0, 0.5, 2.8, 0.18, c, 1); b.box(mw, sx + pg / 2 + 0.25, -0.6, 0, 0.5, 2.8, 0.18, c, 1); if (rest > 0.2) b.box(mw, w / 2 - rest / 2, -0.6, 0, rest, 2.8, 0.18, c, 1); const gc = ['#e8e8e4', '#2c3136', '#6b4a33', '#8f979c'][o.R % 4];
      for (const [x, ww] of [[sx, pg], [px, ps]]) { if (o.R % 2) { d.quad('grille', [x - ww / 2, 0, 0], [x + ww / 2, 0, 0], [x + ww / 2, 2.1, 0], [x - ww / 2, 2.1, 0], gc); d.box('metal', x, 2.08, 0, ww, 0.06, 0.06, gc); } else { b.box('metal', x, 0.02, 0, ww, 2.1, 0.05, gc, 1); for (let q = 1; q < ww / 0.3; q++) d.box('metal', x - ww / 2 + q * 0.3, 0.05, 0.035, 0.03, 2, 0.02, gc, 5); } }
      if (rest > 2.6 && R() < 0.35) this.sign(d, 'GRAF' + (1 + Math.floor(R() * 4)), w / 2 - rest / 2, 0.45, 0.1, rest * 0.9, rest * 0.24, 'signDull'); if (R() < 0.3) for (let q = 0; q < w; q += 0.24) d.cyl('metal', [-w / 2 + q, 2.2, 0], [-w / 2 + q, 2.42, 0], 0.012, 0.004, 3, '#888');
      for (const s of [-1, 1]) { const q = b.W(s * (w / 2 - 0.05), 0, 0); } b.box(mw, -w / 2 + 0.06, -0.6, -2.1, 0.1, 2.5, 4.1, c, 1);
    }
  }
  door(b, d, x, z, w, h, R, glass) { if (glass) { b.quad('lit', [x - w / 2, 0, z + 0.03], [x + w / 2, 0, z + 0.03], [x + w / 2, h, z + 0.03], [x - w / 2, h, z + 0.03]); } else b.box('solid', x, 0, z + 0.02, w, h, 0.06, ['#5b3a22', '#7c5232', '#dfe3e4', '#36495c'][Math.floor(R() * 4)], 5); d.box('solid', x, h, z + 0.05, w + 0.16, 0.08, 0.12, '#ddd'); d.box('conc', x, -0.05, z + 0.25, w + 0.3, 0.12, 0.5, '#ccc', 1); }
  garage(b, d, x, z, w, h, R) { const c = ['#e6e6e2', '#5d646a', '#8a6a4c', '#b9c0c4'][Math.floor(R() * 4)]; b.quad('corr', [x - w / 2, 0, z + 0.04], [x + w / 2, 0, z + 0.04], [x + w / 2, h, z + 0.04], [x - w / 2, h, z + 0.04], c, [0, 0, 0, w, h, w, h, 0]); d.box('solid', x, h, z + 0.05, w + 0.2, 0.12, 0.14, '#cfcfca'); }
  rail(d, x0, x1, y, z, col = '#2e3236') { d.box('metal', (x0 + x1) / 2, y + 0.98, z, x1 - x0, 0.05, 0.05, col); d.quad('grille', [x0, y, z], [x1, y, z], [x1, y + 1, z], [x0, y + 1, z], col); }
  waterTank(d, x, y, z, R) { if (R() < 0.75) { const s = 0.75 + R() * 0.3; d.box('conc', x, y, z, 1.7, 0.5, 1.7, '#bbb'); d.cyl('blue', [x, y + 0.5, z], [x, y + 0.5 + s, z], 0.66, 0.8, 14, '#1767b5', true); d.cyl('blue', [x, y + 0.5 + s, z], [x, y + 0.72 + s, z], 0.84, 0.3, 14, '#1d74c8', true); } if (R() < 0.55) { const a = x + 1.6; d.cyl('metal', [a, y, z], [a, y + 1.5, z], 0.025, 0.025, 5, '#999'); d.cyl('metal', [a, y + 1.4, z + 0.05], [a + 0.05, y + 1.5, z + 0.22], 0.05, 0.36, 12, '#c9ccce'); } }

  // ---------- comunidade ----------
  favHouse(b, d, o) {
    const R = rng(o.seed), y0 = terrain(o.x, o.z), slope = 3.2; b.at(o.x, y0, o.z, o.rot); d.at(o.x, y0, o.z, o.rot); let y = 0; const F = o.d / 2; b.box('conc', 0, -slope, 0, o.w, slope + 0.25, o.d, '#b9b2a6', 1); y = 0.25;
    for (let f = 0; f < o.fl; f++) {
      const raw = o.raw ? R() < 0.85 : R() < 0.25, m = raw ? 'brick' : 'plaster', c = raw ? '#fff' : f ? WALL(R) : o.col, ex = f ? (R() < 0.35 ? 0.5 : 0) : 0; b.box(m, 0, y, ex / 2, o.w, 2.65, o.d + ex, c, 3); b.box('conc', 0, y + 2.65, ex / 2, o.w + 0.16, 0.15, o.d + ex + 0.16, '#b3ada2');
      const z = F + ex; if (f === 0 && o.shop >= 0) { b.at(o.x, y0 + y, o.z, o.rot); d.at(o.x, y0 + y, o.z, o.rot); this.garage(b, d, 0, z, o.w * 0.7, 2.1, R); this.sign(b, o.shop, 0, 2.15, z + 0.06, o.w * 0.9, o.w * 0.2); } else { b.at(o.x, y0 + y, o.z, o.rot); d.at(o.x, y0 + y, o.z, o.rot); if (f === 0) this.door(b, d, -o.w * 0.25, z, 0.85, 2.05, R); this.window(b, d, o.w * (f ? -0.22 : 0.2), 0.95, z, 1.1, 1, R() < 0.55, '#c9c9c4', R() < 0.4); if (f) this.window(b, d, o.w * 0.24, 0.95, z, 1.1, 1, R() < 0.55); }
      for (const s of [1, 2, 3]) if (R() < 0.6) { b.at(o.x, y0 + y, o.z, o.rot + s * Math.PI / 2); b.quad(R() < 0.45 ? 'lit' : 'glass', [-0.5, 1, (s === 2 ? F : o.w / 2) + 0.02], [0.5, 1, (s === 2 ? F : o.w / 2) + 0.02], [0.5, 1.95, (s === 2 ? F : o.w / 2) + 0.02], [-0.5, 1.95, (s === 2 ? F : o.w / 2) + 0.02]); }
      b.at(o.x, y0, o.z, o.rot); d.at(o.x, y0, o.z, o.rot); y += 2.8;
    }
    const top = R(); if (top < 0.4) { b.quad('corr', [-o.w / 2 - 0.2, y + 1.9, F + 0.3], [o.w / 2 + 0.2, y + 1.9, F + 0.3], [o.w / 2 + 0.2, y + 2.4, -F - 0.3], [-o.w / 2 - 0.2, y + 2.4, -F - 0.3]); for (const [p, q] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) d.box('solid', p * (o.w / 2 - 0.12), y, q * (F - 0.12), 0.12, q > 0 ? 1.95 : 2.35, 0.12, '#7d6a52', 3); } else if (top < 0.75) for (const [p, q] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { d.box('conc', p * (o.w / 2 - 0.15), y, q * (F - 0.15), 0.2, 0.5, 0.2, '#aaa', 1); for (let k = 0; k < 3; k++) d.cyl('metal', [p * (o.w / 2 - 0.2 + k * 0.05), y + 0.5, q * (F - 0.15)], [p * (o.w / 2 - 0.2 + k * 0.05), y + 1.2, q * (F - 0.15)], 0.01, 0.01, 3, '#7a4a2c'); }
    this.waterTank(d, -o.w * 0.1, y, -F * 0.3, R); if (R() < 0.35) { const h = y + 0.9; for (let k = 0; k < 5; k++) d.quad('solid', [-o.w * 0.4 + k * 0.7, h - 0.3, F * 0.7], [-o.w * 0.4 + k * 0.7 + 0.5, h - 0.3, F * 0.7], [-o.w * 0.4 + k * 0.7 + 0.5, h + 0.35, F * 0.7], [-o.w * 0.4 + k * 0.7, h + 0.35, F * 0.7], ['#d33', '#eee', '#26a', '#f6c22b', '#2a9d5c'][Math.floor(R() * 5)]); }
  }

  // ---------- praça, campinho, equipamentos ----------
  square(b, d, bl) {
    const { cx, cz, x0, x1, z0, z1 } = bl, y = (x, z) => terrain(x, z) + 0.14; const G = (a, c, e, f) => { this.sheet(b, 'groundFlat', a, c, e, f, 0.19); }; this.M.groundFlat ||= Object.assign(groundShader(new THREE.MeshStandardMaterial({ ...{ map: this.T.grass.map, normalMap: this.T.grass.normalMap, roughness: 0.95 }, vertexColors: true })), { userData: { noCast: true } });
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const X = cx + a * 20, Z = cz + c * 19; if (bl.church && c < 0) { if (Math.abs(a) > 0) G(X - (a > 0 ? 5 : 13), Z - 13, X + (a > 0 ? 13 : 5), Z + 11); } else G(X - 13, Z - 12, X + 13, Z + (c > 0 ? 4 : 11)); }
    b.at(cx, y(cx, cz + 6), cz + 6, 0); b.cyl('conc', [0, -0.5, 0], [0, 0.6, 0], 3.3, 3.3, 8, '#e4ddce', true); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39; b.cyl('solid', [Math.cos(a) * 2.9, 0.6, Math.sin(a) * 2.9], [Math.cos(a) * 2.9, 3.4, Math.sin(a) * 2.9], 0.07, 0.07, 6, '#f5f2e8'); } b.cyl('tile', [0, 3.4, 0], [0, 5, 0], 3.7, 0.1, 8, '#fff');
    d.at(0, 0, 0); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + 0.3, x = cx + Math.cos(a) * 17, z = cz + 4 + Math.sin(a) * 15; if (bl.church && z < z0 + 33 && Math.abs(x - cx) < 9) continue; d.at(x, y(x, z), z, -a + Math.PI / 2 + Math.PI); for (const s of [-0.7, 0.7]) d.box('conc', s, 0, 0, 0.12, 0.42, 0.45, '#cfcabd', 1); for (let q = 0; q < 3; q++) d.box('solid', 0, 0.42, -0.16 + q * 0.16, 1.8, 0.04, 0.13, '#7a4c2a'); for (let q = 0; q < 2; q++) d.box('solid', 0, 0.62 + q * 0.18, -0.27, 1.8, 0.13, 0.04, '#7a4c2a'); }
    if (bl.church) { const c = bl.church; b.at(c.x, y(c.x, c.z), c.z, 0); d.at(c.x, y(c.x, c.z), c.z, 0); b.box('plaster', 0, -1, 0, 14, 10, 24, '#f4efdf', 1); b.quad('tile', [-7.5, 8.6, 12.2], [-7.5, 8.6, -12.2].map((v) => v), [0, 12.5, -12.2], [0, 12.5, 12.2]); b.quad('tile', [7.5, 8.6, -12.2], [7.5, 8.6, 12.2], [0, 12.5, 12.2], [0, 12.5, -12.2]); b.quad('plaster', [-7, 9, 12], [7, 9, 12], [0, 12.4, 12], [0, 12.4, 12], '#f4efdf'); for (const s of [-1, 1]) { b.box('plaster', s * 5.5, 9, 10.2, 3, 5, 3.4, '#f4efdf', 1); b.cyl('plaster', [s * 5.5, 14, 10.2], [s * 5.5, 17.4, 10.2], 1.9, 0.05, 4, '#2f5d8c'); b.quad('glass', [s * 5.5 - 0.5, 10.5, 11.92], [s * 5.5 + 0.5, 10.5, 11.92], [s * 5.5 + 0.5, 12.6, 11.92], [s * 5.5 - 0.5, 12.6, 11.92]); d.box('plaster', s * 6.8, 0, 12.05, 0.5, 9, 0.2, '#2f5d8c'); this.window(b, d, s * 3.8, 5, 12, 1.2, 2, true, '#2f5d8c'); } b.box('solid', 0, 0, 12.05, 2.6, 3.8, 0.1, '#4b2c18'); d.box('solid', 0, 12.6, 12, 0.12, 1.6, 0.12, '#222'); d.box('solid', 0, 13.4, 12, 0.8, 0.12, 0.12, '#222'); for (let q = 0; q < 3; q++) b.box('conc', 0, -0.3, 12.6 + q * 0.4, 6 + q, 0.6 - q * 0.15, 0.5, '#ddd', 1); }
  }
  pitch(b, d, bl) {
    const { cx, cz } = bl, X = 22, Z = 31; this.sheet(b, 'dirt', cx - X, cz - Z, cx + X, cz + Z, 0.17); const L = (a, c, e, f) => this.strip(b, 'paint', cx + a, cz + c, cx + e, cz + f, 0.1, 0.19, '#f4f4f0'); L(-18, -30, 18, -30); L(-18, 30, 18, 30); L(-18, -30, -18, 30); L(18, -30, 18, 30); L(-18, 0, 18, 0);
    for (const s of [-1, 1]) { const y = terrain(cx, cz + s * 30) + 0.17; d.at(cx, y, cz + s * 30, 0); for (const p of [-3, 3]) b.at(cx, y, cz + s * 30, 0).cyl('solid', [p, 0, 0], [p, 2.3, 0], 0.05, 0.05, 6, '#fff'); b.cyl('solid', [-3, 2.3, 0], [3, 2.3, 0], 0.05, 0.05, 6, '#fff'); }
    for (const s of [-1, 1]) { d.at(cx + s * 24, terrain(cx + s * 24, cz) + 0.14, cz, Math.PI / 2); for (let q = -4; q < 4; q++) { d.quad('grille', [q * 8, 0, 0], [q * 8 + 8, 0, 0], [q * 8 + 8, 3, 0], [q * 8, 3, 0], '#7f8a80'); d.cyl('metal', [q * 8, 0, 0], [q * 8, 3.1, 0], 0.04, 0.04, 6, '#7f8a80'); } }
  }
  special(b, d, bl) {
    const k = bl.kind, cx = bl.cx, z = bl.fz, y = terrain(cx, z + 14) + 0.14;
    this.sheet(b, 'road', bl.x0 + SW, z, bl.x1 - SW, z + (k === 'posto' ? 40 : 13), 0.165);
    if (k === 'posto') {
      const c = bl.canopy; b.at(c.x, y, c.z, Math.PI); d.at(c.x, y, c.z, Math.PI); b.box('solid', 0, 5, 0, 26, 1, 12, '#f4f4f0'); b.box('solid', 0, 5.15, 0, 26.1, 0.7, 12.1, '#0b7a35'); b.box('solid', 0, 5.4, 0, 26.2, 0.2, 12.2, '#ffd800'); this.sign(b, 'POSTO ESTRELA', 0, 5.05, 6.15, 7, 0.95); for (let q = -1; q < 2; q++) for (const s of [-1, 1]) b.quad('lamp', [q * 8 - 0.5, 4.98, s * 3 - 0.5], [q * 8 + 0.5, 4.98, s * 3 - 0.5], [q * 8 + 0.5, 4.98, s * 3 + 0.5], [q * 8 - 0.5, 4.98, s * 3 + 0.5]);
      for (const q of [-8, 0, 8]) { b.cyl('solid', [q, 0, 3.4], [q, 5, 3.4], 0.2, 0.2, 10, '#e8e8e4'); b.cyl('solid', [q, 0, -3.4], [q, 5, -3.4], 0.2, 0.2, 10, '#e8e8e4'); b.box('conc', q, 0, 0, 1.3, 0.16, 4.6, '#d8d5cc', 1); b.box('solid', q, 0.16, 0, 0.62, 1.75, 1.1, '#0b7a35'); b.box('solid', q, 1.05, 0, 0.66, 0.62, 0.8, '#101418'); b.box('solid', q, 1.72, 0, 0.66, 0.2, 1.12, '#ffd800'); for (const s of [-1, 1]) { d.cyl('solid', [q + s * 0.36, 1.2, 0.3], [q + s * 0.42, 0.5, 0.45], 0.02, 0.02, 5, '#111'); d.cyl('solid', [q + s * 0.42, 0.5, 0.45], [q + s * 0.36, 1.1, -0.3], 0.02, 0.02, 5, '#111'); } }
      b.at(cx + 22, y, z + 26, Math.PI); d.at(cx + 22, y, z + 26, Math.PI); b.box('plaster', 0, -0.5, 0, 18, 4.6, 12, '#f4f4f0', 1); b.quad('lit', [-7.5, 0.1, 6.03], [7.5, 0.1, 6.03], [7.5, 2.7, 6.03], [-7.5, 2.7, 6.03]); for (let q = -5; q < 6; q++) d.box('solid', q * 1.5, 0.1, 6.06, 0.06, 2.6, 0.06, '#333', 5); b.box('solid', 0, 3, 6.1, 18.1, 1.1, 0.3, '#0b7a35'); this.sign(b, 'CONVENIÊNCIA', 0, 3.05, 6.27, 6, 1);
      b.at(bl.x0 + 6, y, z + 2.5, Math.PI); b.box('solid', 0, 0, 0, 1.6, 7, 0.4, '#0b7a35'); this.sign(b, 'POSTO ESTRELA', 0, 5.8, 0.22, 1.6, 0.6); this.sign(b, 'GASOLINA 5,89', 0, 4.9, 0.22, 1.6, 0.6);
    } else {
      const s = bl.shop, W = s.w * 2, D = s.d * 2, H = k === 'garagem' ? 4.4 : 6.5, F = s.d, wall = { oficina: '#e6b422', loja: '#f2f2f0', garagem: '#5a6670' }[k]; b.at(s.x, y, s.z, Math.PI); d.at(s.x, y, s.z, Math.PI);
      b.box('plaster', 0, 0, -F + 0.15, W, H, 0.3, wall, 1); for (const e of [-1, 1]) b.box('plaster', e * (W / 2 - 0.15), 0, 0, 0.3, H, D, wall, 1); b.box('conc', 0, H, 0, W + 0.2, 0.3, D + 0.4, '#d8d8d4'); b.box('plaster', 0, 3.3, F - 0.1, W, H - 3.3, 0.35, wall); b.box('conc', 0, -0.4, 0, W, 0.43, D, '#c9c5bc', 1);
      this.sign(b, { oficina: 'OFICINA DO ZÉ', loja: 'MOTO CENTER', garagem: 'GARAGEM' }[k], 0, 3.4, F + 0.09, Math.min(W * 0.75, 8), k === 'garagem' ? 0.9 : 2); for (let q = -1; q < 2; q++) b.quad('lamp', [q * W * 0.3 - 0.8, H - 0.05, 0.2 - 0.12], [q * W * 0.3 + 0.8, H - 0.05, 0.08], [q * W * 0.3 + 0.8, H - 0.05, 0.36], [q * W * 0.3 - 0.8, H - 0.05, 0.36]);
      if (k === 'loja') { b.quad('glass', [-W / 2 + 0.3, 0.05, F - 0.05], [-1.6, 0.05, F - 0.05], [-1.6, 3.3, F - 0.05], [-W / 2 + 0.3, 3.3, F - 0.05]); b.quad('glass', [1.6, 0.05, F - 0.05], [W / 2 - 0.3, 0.05, F - 0.05], [W / 2 - 0.3, 3.3, F - 0.05], [1.6, 3.3, F - 0.05]); for (let q = -5; q <= 5; q++) if (Math.abs(q) > 0) d.box('metal', q * W / 10.6, 0, F, 0.07, 3.3, 0.07, '#333'); }
      else { d.box('corr', 0, 2.95, F, W * 0.94, 0.4, 0.5, '#aeb4b8'); // bancada, ferramentas, pneus e elevador
        d.box('solid', -W * 0.3, 0, -F + 0.9, W * 0.3, 0.9, 0.8, '#7a4b2a'); d.box('metal', -W * 0.3, 0.9, -F + 0.9, W * 0.32, 0.05, 0.9, '#8a8f93'); d.box('solid', -W * 0.3, 1.3, -F + 0.34, W * 0.3, 1.3, 0.06, '#1c2a38'); for (let q = 0; q < 14; q++) d.box('metal', -W * 0.43 + q * W * 0.02, 1.5 + (q % 3) * 0.25, -F + 0.4, 0.04, 0.35, 0.03, q % 4 ? '#c2c6c9' : '#c22'); d.box('solid', W * 0.32, 0, -F + 0.8, 0.9, 1.1, 0.6, '#c2121c'); for (let q = 0; q < 4; q++) d.cyl('solid', [W * 0.18, 0.05 + q * 0.14, -F + 0.9], [W * 0.18, 0.18 + q * 0.14, -F + 0.9], 0.31, 0.31, 14, '#17181a', true); d.box('metal', 0, 0.05, 0, 0.8, 0.4, 2.2, '#c9241c'); }
    }
  }

  // ---------- postes, mobiliário e decoração ----------
  poleLine(b, d, p, wires) {
    const top = []; for (const q of p.pts) { const y = terrain(q.x, q.z) + 0.1; b.at(q.x, y, q.z, Math.atan2(q.dx, q.dz)); d.at(q.x, y, q.z, b.rot = Math.atan2(q.dx, q.dz)); b.cyl('conc', [0, -0.3, 0], [0, 9, 0], 0.16, 0.11, 7, '#c4c0b6'); d.box('solid', 0, 8.6, 0, 2, 0.12, 0.1, '#7d7a72'); for (const s of [-0.9, -0.3, 0.9]) d.cyl('solid', [s, 8.72, 0], [s, 8.92, 0], 0.05, 0.03, 6, '#5a2d1c'); b.cyl('metal', [0, 7.2, 0], [0, 7.8, 2.1], 0.03, 0.03, 5, '#8b9094'); b.box('metal', 0, 7.72, 2.3, 0.22, 0.12, 0.62, '#9aa0a4'); b.quad('lamp', [-0.09, 7.71, 2.02], [0.09, 7.71, 2.02], [0.09, 7.71, 2.58], [-0.09, 7.71, 2.58]); if (q.tr) { d.cyl('metal', [0.42, 6.4, 0], [0.42, 7.4, 0], 0.3, 0.3, 12, '#8f979b', true); d.cyl('solid', [0.42, 7.4, 0], [0.42, 7.65, 0], 0.04, 0.03, 5, '#5a2d1c'); } d.box('solid', 0, 5.6, 0.16, 0.3, 0.35, 0.14, '#3c4043'); top.push([-0.9, -0.3, 0.9].map((s) => b.W(s, 8.92, 0)).concat([0, 0.12, -0.1].map((s, i) => b.W(s, 6.1 + i * 0.28, 0.12)))); }
    // liga ao vizinho seguinte (29 m) com catenária
    const a = p.pts, last = a[2], nx = { x: last.x + (a[1].x - a[0].x) * 1.105, z: last.z + (a[1].z - a[0].z) * 1.105 }; if (Math.max(Math.abs(nx.x), Math.abs(nx.z)) < CITY) { const y = terrain(nx.x, nx.z) + 0.1; b.at(nx.x, y, nx.z, Math.atan2(last.dx, last.dz)); top.push([-0.9, -0.3, 0.9].map((s) => b.W(s, 8.92, 0)).concat([0, 0.12, -0.1].map((s, i) => b.W(s, 6.1 + i * 0.28, 0.12)))); }
    for (let i = 0; i < top.length - 1; i++) top[i].forEach((A, w) => { const C = top[i + 1][w], sag = w < 3 ? 0.55 : 0.8 + w * 0.07; let pr = A; for (let q = 1; q <= 6; q++) { const t = q / 6, P = [A[0] + (C[0] - A[0]) * t, A[1] + (C[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (C[2] - A[2]) * t]; wires.push(pr, P); pr = P; } });
  }
  propMesh(b, d, p) {
    if (p.k === 'carro') return; const y = this.w.ground(p.x, p.z); d.at(p.x, y, p.z, p.rot);
    if (p.k === 'orelhao') { d.cyl('metal', [0, 0, 0], [0, 1.5, 0], 0.05, 0.05, 6, '#888'); d.cyl('solid', [0, 1.35, 0], [0, 1.9, 0], 0.42, 0.44, 12, '#0f5fae'); d.cyl('solid', [0, 1.9, 0], [0, 2.1, 0], 0.44, 0.15, 12, '#1467bd', true); d.box('solid', 0, 1.25, 0.05, 0.24, 0.36, 0.14, '#222'); } else if (p.k === 'lixeira') { d.cyl('solid', [0, 0, 0], [0, 0.95, 0], 0.26, 0.3, 10, '#e06a10', true); } else if (p.k === 'hidrante') { d.cyl('solid', [0, 0, 0], [0, 0.6, 0], 0.11, 0.1, 8, '#c4161c', true); d.cyl('solid', [-0.2, 0.42, 0], [0.2, 0.42, 0], 0.06, 0.06, 8, '#c4161c', true); }
    else { for (const s of [-1.5, 1.5]) d.box('metal', s, 0, 0, 0.08, 2.5, 0.08, '#50575c', 1); d.box('metal', 0, 2.5, 0.2, 3.4, 0.08, 1.5, '#2a6f97'); d.quad('glass', [-1.5, 0.4, -0.02], [1.5, 0.4, -0.02], [1.5, 2.2, -0.02], [-1.5, 2.2, -0.02]); d.box('solid', 0, 0.42, 0.25, 2.2, 0.06, 0.4, '#8a5a34'); }
  }
  feature(b, d, o) {
    if (o.k === 'buraco') { const r = o.r * 1.35, y = (x, z) => terrain(x, z) + (this.w.inCity(x, z) ? 0.008 : 0.058), a = o.seed * 6.28, P = (u, v) => { const x = o.x + (u * Math.cos(a) - v * Math.sin(a)) * r, z = o.z + (u * Math.sin(a) + v * Math.cos(a)) * r; return [x, y(x, z), z]; }; b.quadW('pothole', P(-1, -1), P(-1, 1), P(1, 1), P(1, -1), o.dirt ? '#c78a5c' : '#fff', [0, 0, 0, 1, 1, 1, 1, 0], [0, 1, 0]); }
    else { const L = o.l, n = 10, sg = o.k === 'rampa'; const pr = (t) => (sg ? o.h * (t < 0.72 ? (t / 0.72) ** 1.5 : 1) : o.h * Math.cos((t * 2 - 1) * Math.PI / 2) ** 2), base = (u, v) => { const x = o.x + u * o.c - v * o.s, z = o.z + u * o.s + v * o.c; return [x, terrain(x, z) + (this.w.inCity(x, z) ? 0.004 : 0.054), z]; };
      const P = (t, v) => { const q = base((t * 2 - 1) * L, v); q[1] += pr(t); return q; }; const seg = sg ? 1 : Math.round(o.w * 2 / 0.7);
      for (let i = 0; i < n; i++) for (let s = 0; s < seg; s++) { const v0 = -o.w + s * 2 * o.w / seg, v1 = v0 + 2 * o.w / seg, col = sg ? (i % 2 ? '#d43a1c' : '#f1efe8') : s % 2 ? '#e9b817' : '#2a2a2b'; b.quadW(sg ? 'solid' : 'conc', P(i / n, v0), P(i / n, v1), P((i + 1) / n, v1), P((i + 1) / n, v0), col); if (sg) for (const v of [-o.w, o.w]) { const A = P(i / n, v), C = P((i + 1) / n, v), A0 = base((i / n * 2 - 1) * L, v), C0 = base(((i + 1) / n * 2 - 1) * L, v); v < 0 ? b.quadW('metal', A0, A, C, C0, '#777') : b.quadW('metal', C0, C, A, A0, '#777'); } }
      if (sg) { const A = P(1, -o.w), C = P(1, o.w), a = base(L, -o.w), c = base(L, o.w); b.quadW('metal', a, A, C, c, '#777'); } }
  }
  deco(b, d, o, wires) {
    const y = terrain(o.x, o.z), rot = o.rot ?? Math.atan2(o.dx, o.dz); b.at(o.x, y, o.z, rot); d.at(o.x, y, o.z, rot);
    if (o.k === 'posteSimples') { b.cyl('conc', [0, -0.3, 0], [0, 7, 0], 0.13, 0.09, 6, '#c4c0b6'); b.cyl('metal', [0, 6.2, 0], [0, 6.6, 1.5], 0.03, 0.03, 5, '#8b9094'); b.box('metal', 0, 6.5, 1.65, 0.2, 0.1, 0.5, '#9aa0a4'); b.quad('lamp', [-0.08, 6.49, 1.42], [0.08, 6.49, 1.42], [0.08, 6.49, 1.88], [-0.08, 6.49, 1.88]); }
    else if (o.k === 'posteDuplo') { b.cyl('metal', [0, 0, 0], [0, 9.6, 0], 0.12, 0.07, 8, '#a5abae'); for (const s of [-1, 1]) { b.cyl('metal', [0, 9.4, 0], [0, 9.8, s * 2.2], 0.04, 0.03, 5, '#a5abae'); b.box('metal', 0, 9.74, s * 2.4, 0.24, 0.1, 0.6, '#9aa0a4'); b.quad('lamp', [-0.1, 9.73, s * 2.4 - 0.27], [0.1, 9.73, s * 2.4 - 0.27], [0.1, 9.73, s * 2.4 + 0.27], [-0.1, 9.73, s * 2.4 + 0.27]); } }
    else if (o.k === 'refletor') { b.cyl('metal', [0, 0, 0], [0, 13, 0], 0.18, 0.1, 8, '#8f979b'); b.box('metal', 0, 12.6, 0.3, 2.4, 1, 0.2, '#444'); b.quad('lamp', [-1.1, 12.7, 0.42], [1.1, 12.7, 0.42], [1.1, 13.5, 0.42], [-1.1, 13.5, 0.42]); }
    else if (o.k === 'placaRod') { b.at(o.x, y, o.z, rot + Math.PI); for (const s of [-1.6, 1.6]) b.cyl('metal', [s, -0.3, 0], [s, 4.2, 0], 0.07, 0.07, 6, '#8f979b'); b.box('metal', 0, 2.5, 0.02, 4.6, 1.7, 0.06, '#7a8084'); this.sign(b, ['RETORNO 2 km', 'SERRA 80 km/h', 'CENTRO →', 'USE CAPACETE'][o.n], 0, 2.55, 0.1, 4.5, 1.6, 'signDull'); }
    else if (o.k === 'sitio') { b.box('plaster', 0, -1.5, 0, 12, 4.6, 9, '#f1ead6', 1); b.quad('tile', [-6.8, 3, 6.6], [6.8, 3, 6.6], [6.8, 5.6, 0], [-6.8, 5.6, 0]); b.quad('tile', [6.8, 3, -5.2], [-6.8, 3, -5.2], [-6.8, 5.6, 0], [6.8, 5.6, 0]); for (const s of [-1, 1]) b.quad('plaster', s > 0 ? [6, 3, 4.5] : [-6, 3, -4.5], s > 0 ? [6, 3, -4.5] : [-6, 3, 4.5], [s * 6, 5.5, 0], [s * 6, 5.5, 0], '#f1ead6'); const R = rng(o.x | 0); this.door(b, d, 0, 4.5, 1, 2.1, R); this.window(b, d, -3.4, 0.9, 4.5, 1.3, 1.2, true, '#1f5fa6'); this.window(b, d, 3.4, 0.9, 4.5, 1.3, 1.2, false, '#1f5fa6'); for (const s of [-6, -2, 2, 6]) b.box('solid', s, -1, 6.3, 0.16, 4, 0.16, '#6b4a30', 3); this.waterTank(d, 8.5, 0, -2, () => 0.1); }
    else if (o.k === 'vaca') { const c = ['#f0ece2', '#6e3f22', '#d9cdb8'][o.v]; d.box('solid', 0, 0.62, 0, 0.55, 0.62, 1.45, c); d.box('solid', 0, 1.12, -0.35, 0.4, 0.2, 0.5, c); for (const [p, q] of [[-0.2, -0.6], [0.2, -0.6], [-0.2, 0.6], [0.2, 0.6]]) d.cyl('solid', [p, 0, q], [p, 0.65, q], 0.05, 0.08, 6, c); const h = o.v ? 0.95 : 0.35; d.box('solid', 0, h, 0.98, 0.28, 0.3, 0.5, c); d.box('solid', 0, h, 1.25, 0.2, 0.18, 0.12, '#3a2a22'); for (const s of [-1, 1]) d.cyl('solid', [s * 0.12, h + 0.28, 0.85], [s * 0.28, h + 0.45, 0.85], 0.03, 0.01, 5, '#ddd5c0'); d.cyl('solid', [0, 1.1, -0.72], [0, 0.45, -0.78], 0.025, 0.03, 4, c); }
  }
  arena(i, j, b, d) {
    const X0 = i * B, Z0 = j * B, { x0, x1, z0, z1 } = TRACK, a = Math.max(X0, x0), c = Math.min(X0 + B, x1), e = Math.max(Z0, z0), f = Math.min(Z0 + B, z1), y = TRACK.h, cx = (x0 + x1) / 2;
    if (a < c && e < f) {
      this.sheet(b, 'track', a, e, c, f, 0.05, 15); const L = (xa, za, xb, zb, w, col) => { za = Math.max(za, e); zb = Math.min(zb, f); if (za < zb && xa >= a && xa < c) this.strip(b, 'paint', xa, za, xb, zb, w, 0.066, col, 20); };
      for (const o of [-28, -14, 0]) L(cx - 20 + o, z0 + 20, cx - 20 + o, z1 - 34, 0.2, '#f4f4f0'); for (let m = 0; m <= 400; m += 50) { const z = z1 - 40 - m; if (z > e && z <= f && z > z0 + 12) for (let o = -48; o < -20; o += 6) if (cx + o >= a && cx + o < c) this.strip(b, 'paint', cx + o, z, Math.min(cx + o + 5.6, c), z, 0.3, 0.067, m ? '#ffd21a' : '#e2231a'); }
      d.at(0, y + 0.05, 0); for (const q of this.w.cones) if (q.x >= a && q.x < c && q.z >= e && q.z < f) { /* cones são dinâmicos */ }
      for (let z = Math.ceil(e / 0.62) * 0.62; z < f; z += 0.62) for (const x of [x0, x1]) if (x >= X0 && x < X0 + B) for (let h = 0; h < 4; h++) b.at(x, y, z).cyl('solid', [0, h * 0.24, 0], [0, h * 0.24 + 0.2, 0], 0.3, 0.3, 8, Math.floor(z / 6) % 2 ? '#d9201c' : '#ecece8', h === 3);
    }
    for (const zz of [z0, z1]) if (zz >= Z0 && zz < Z0 + B) for (let x = Math.ceil(a / 0.62) * 0.62; x < c; x += 0.62) if (zz === z0 || Math.abs(x - cx) > 9) for (let h = 0; h < 4; h++) b.at(x, y, zz).cyl('solid', [0, h * 0.24, 0], [0, h * 0.24 + 0.2, 0], 0.3, 0.3, 8, Math.floor(x / 6) % 2 ? '#d9201c' : '#ecece8', h === 3);
    if (cx >= X0 && cx < X0 + B && z1 >= Z0 && z1 < Z0 + B) { b.at(cx, y, z1 + 1, 0); for (const s of [-1, 1]) b.box('metal', s * 9.6, 0, 0, 0.5, 7, 0.5, '#2c3136'); b.box('metal', 0, 6, 0, 19.7, 2.2, 0.5, '#2c3136'); this.sign(b, 'ARENA DO GRAU', 0, 6.1, 0.27, 8, 2); b.at(cx, y, z1 + 1, Math.PI); this.sign(b, 'GRAU BRASIL', 0, 6.1, 0.27, 8, 2); }
    for (const s of this.w.stands) if (s.x >= X0 && s.x < X0 + B && s.z >= Z0 && s.z < Z0 + B) { b.at(s.x, y, s.z, s.rot); for (let q = 0; q < 6; q++) { b.box('conc', 0, 0, 4 - q * 1.6, 44, 0.55 + q * 0.6, 1.6, '#c9c5bc', 1); for (let k = -20; k < 21; k += 1) d.at(s.x, y, s.z, s.rot).box('solid', k, 0.55 + q * 0.6, 3.9 - q * 1.6, 0.6, 0.08, 0.5, ['#0b7a35', '#ffd800', '#123c8c'][(q + Math.floor((k + 20) / 7)) % 3]); } for (const p of [-21, -7, 7, 21]) b.box('metal', p, 0, -5.4, 0.25, 8, 0.25, '#555'); b.quad('corr', [-22.5, 7.2, 5.2], [22.5, 7.2, 5.2], [22.5, 8.3, -5.8], [-22.5, 8.3, -5.8]); }
  }

  // ---------- horizonte ----------
  buildFar() {
    const b = new Batch(), W = this.w, mk = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const bl of W.blocks.values()) for (const o of bl.lots) { const g = lotGeom(o), H = o.t === 'galpao' ? 6.6 : o.fl * 3 - 0.4; b.at(g.bx, terrain(g.bx, g.bz), g.bz, 0); b.box('f', 0, -1, 0, g.hx * 2 - 0.8, H + 1, g.hz * 2 - 0.8, o.t === 'tijolo' ? '#a5623f' : o.t === 'casa' ? '#a0573d' : o.col, 1); }
    for (const o of W.favHouses) { b.at(o.x, terrain(o.x, o.z), o.z, o.rot); b.box('f', 0, -2, 0, o.w - 0.6, o.fl * 2.8 + 1.4, o.d - 0.6, o.raw ? '#a5623f' : o.col, 1); }
    this.far = b.build({ f: mk }, { cast: false }); this.scene.add(this.far); this.farMat = mk;
    const n = 110, S = 2300, g = new THREE.PlaneGeometry(S * 2, S * 2, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), city = Math.abs(x) < CITY + 10 && Math.abs(z) < CITY + 10, h = terrain(x, z); p.setY(i, h - (Math.max(Math.abs(x), Math.abs(z)) < 1500 ? 2.6 : 0)); const m = noise(x * 0.008, z * 0.008), d = Math.hypot(x - FAV.x, z - FAV.z) < 190; const col = city ? [0.16, 0.155, 0.15] : d ? [0.24, 0.15, 0.09] : [0.075 + m * 0.07, 0.12 + m * 0.05, 0.035 + m * 0.02]; c.set(col, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const t = new THREE.Mesh(g, mk); t.receiveShadow = false; this.scene.add(t); this.farTerrain = t;
  }
  // ---------- vegetação instanciada ----------
  buildTrees() {
    const T = this.T, bark = new THREE.MeshStandardMaterial({ color: '#6d5a46', roughness: 0.95, normalMap: T.plaster.normalMap });
    const leafM = (map) => { const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 }); m.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.uniforms.uWind = shared.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 ip=instanceMatrix[3].xyz;float w=sin(uTime*1.6+ip.x*.3+position.y)*.5+sin(uTime*3.7+ip.z+position.x*2.)*.25;transformed.x+=w*uWind*position.y*.03;transformed.z+=w*uWind*position.y*.02;\n#endif`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; return m; };
    const LM = leafM(T.leaf), PM = leafM(T.frond), R = rng(5), G = {};
    const cards = (blobs, n, size) => { const a = []; for (let i = 0; i < n; i++) { const b = blobs[i % blobs.length], th = R() * 6.283, ph = Math.acos(1 - R() * 1.75), r = 0.62 + R() * 0.42, dx = Math.sin(ph) * Math.cos(th), dy = Math.cos(ph), dz = Math.sin(ph) * Math.sin(th), g = new THREE.PlaneGeometry(size, size); g.rotateX(R() * 6.28); g.rotateY(R() * 6.28); g.translate(b[0] + dx * b[3] * r, b[1] + dy * b[4] * r, b[2] + dz * b[3] * r); const N3 = g.attributes.normal; for (let q = 0; q < 4; q++) N3.setXYZ(q, dx, dy * 0.9 + 0.25, dz); a.push(g); } return mergeGeometries(a); };
    const trunk = (L) => { const k = new Kit(); for (const [a, b, r, r2] of L) k.add(bark, rod(a, b, r, r2, 7)); return k.build().children[0].geometry; };
    const bl = [[0, 4.6, 0, 2, 1.5], [1.3, 4, 0.5, 1.5, 1.1], [-1.2, 4.1, -0.6, 1.5, 1.2], [0.2, 4, 1.4, 1.4, 1.1], [-0.3, 3.9, -1.4, 1.4, 1]];
    G.broad = { trunk: trunk([[[0, -0.4, 0], [0, 2.4, 0], 0.17, 0.13], [[0, 2.3, 0], [1.1, 4, 0.4], 0.1, 0.05], [[0, 2.3, 0], [-1, 4, -0.5], 0.1, 0.05], [[0, 2.3, 0], [0.2, 4.4, 1], 0.09, 0.04], [[0, 2.3, 0], [0, 4.6, -0.6], 0.1, 0.04]]), leaf: cards(bl, 120, 1.25), low: cards(bl, 22, 2.5), mat: LM };
    G.euc = { trunk: trunk([[[0, -0.4, 0], [0.1, 6, 0], 0.15, 0.11], [[0.1, 6, 0], [0, 12, 0.1], 0.11, 0.03]]), leaf: cards([[0, 8, 0, 1.2, 1.8], [0.3, 10, 0.2, 1.2, 1.6], [-0.2, 11.6, 0, 0.9, 1.3]], 90, 1.2), low: cards([[0, 9.4, 0, 1.3, 2.8]], 16, 2.2), mat: LM };
    G.bush = { trunk: trunk([[[0, -0.3, 0], [0, 0.5, 0], 0.05, 0.03]]), leaf: cards([[0, 0.6, 0, 0.8, 0.6]], 26, 0.85), low: cards([[0, 0.6, 0, 0.8, 0.6]], 8, 1.4), mat: LM };
    const fr = (n, seg) => { const a = []; for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(2.9, 1.1, seg, 1), p = g.attributes.position, up = 0.5 + (i % 3) * 0.28; for (let q = 0; q < p.count; q++) { const x = p.getX(q) + 1.45, z = p.getY(q); p.setXYZ(q, x * 0.93, x * up - x * x * (0.28 + up * 0.05) - Math.abs(z) * 0.25, z); } g.computeVertexNormals(); g.rotateY(i / n * 6.283 + (i % 2) * 0.2); g.translate(0.25, 6.1, 0); a.push(g); } return mergeGeometries(a); };
    G.palm = { trunk: trunk([[[0, -0.4, 0], [0.12, 3, 0], 0.17, 0.12], [[0.12, 3, 0], [0.25, 6.1, 0], 0.12, 0.1]]), leaf: fr(16, 5), low: fr(8, 2), mat: PM };
    this.treeI = {}; for (const t in G) { const g = G[t], mk = (geo, m, n, c) => { const q = new THREE.InstancedMesh(geo, m, n); q.count = 0; q.frustumCulled = false; q.castShadow = c; q.receiveShadow = c; this.scene.add(q); return q; }; this.treeI[t] = { trunk: mk(g.trunk, bark, 1400, false), trunkN: mk(g.trunk, bark, 500, true), leaf: mk(g.leaf, g.mat, 500, true), low: mk(g.low, g.mat, 1400, false) }; if (t === 'bush') this.treeI[t].trunk.visible = this.treeI[t].trunkN.visible = false; }
    // tufos de capim ao redor do jogador
    const bm = leafM(T.grassBlade), q1 = new THREE.PlaneGeometry(0.75, 0.42); q1.translate(0, 0.19, 0); const q2 = q1.clone().rotateY(1.57); const gg = mergeGeometries([q1, q2]); const n = gg.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); this.tufts = new THREE.InstancedMesh(gg, bm, 3200); this.tufts.count = 0; this.tufts.frustumCulled = false; this.tufts.receiveShadow = true; this.scene.add(this.tufts); this.leafMats = [LM, PM, bm];
  }
  placeTrees(x, z) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), C = {}; for (const t in this.treeI) C[t] = [0, 0, 0]; const far = this.R * B * 1.25, near = this.treeNear || 52;
    for (const o of this.w.trees) { const d = Math.hypot(o.x - x, o.z - z); if (d > far) continue; const I = this.treeI[o.t], c = C[o.t]; m.compose(p.set(o.x, (o.ty ??= terrain(o.x, o.z)) + 0.05, o.z), q.setFromAxisAngle(Y, o.r), s.setScalar(o.s)); if (d < near && c[1] < 500) { I.trunkN.setMatrixAt(c[1], m); I.leaf.setMatrixAt(c[1]++, m); } else if (c[2] < 1400) { I.trunk.setMatrixAt(c[2], m); I.low.setMatrixAt(c[2]++, m); } }
    for (const t in this.treeI) { const I = this.treeI[t], c = C[t]; I.trunk.count = c[2]; I.leaf.count = I.trunkN.count = c[1]; I.low.count = c[2]; for (const k of ['trunk', 'trunkN', 'leaf', 'low']) I[k].instanceMatrix.needsUpdate = true; }
  }
  updateTufts(x, z, on) {
    if (!on) { this.tufts.count = 0; this.tx = null; return; } const s = 1.15, ci = Math.round(x / 8), cj = Math.round(z / 8); if (this.tx === ci && this.tz === cj) return; this.tx = ci; this.tz = cj; const R = 30, m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(); let n = 0;
    for (let i = Math.floor((x - R) / s); i < (x + R) / s && n < 3200; i++) for (let j = Math.floor((z - R) / s); j < (z + R) / s && n < 3200; j++) { const a = noise(i * 1.7 + 0.5, j * 1.3 + 0.5), b = noise(i * 2.3 + 9.5, j * 1.9 + 3.5), X = (i + a) * s, Z = (j + b) * s; if (Math.hypot(X - x, Z - z) > R || this.w.inCity(X, Z) || this.w.surface(X, Z).type !== 'grama' || this.w.roadAt(X, Z, 0.6)) continue; m.compose(p.set(X, this.w.ground(X, Z) - 0.02, Z), q.setFromAxisAngle(Y, a * 6.28), sc.setScalar(0.6 + b * 0.9)); this.tufts.setMatrixAt(n++, m); }
    this.tufts.count = n; this.tufts.instanceMatrix.needsUpdate = true;
  }
}
const WC = ['#e8dcc0', '#d98f6c', '#a9c7a2', '#8fb7c9', '#e7d36e', '#d6a5a0', '#7fa6a0', '#f0ece0']; const WALL = (R) => WC[Math.floor(R() * WC.length)];
