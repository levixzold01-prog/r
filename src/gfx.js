// Utilitários de geometria: lotes de malha mesclada, superfícies loft e tubos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const cc = new Map(); export const lin = (c) => { let v = cc.get(c); if (!v) { const k = new THREE.Color(c); cc.set(c, (v = [k.r, k.g, k.b])); } return v; };

// Acumula triângulos por material, num referencial local (posição + rotação em y).
export class Batch {
  constructor() { this.m = new Map(); this.at(0, 0, 0, 0); }
  at(x, y, z, rot = 0) { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(rot); this.s = Math.sin(rot); return this; }
  g(k) { let g = this.m.get(k); if (!g) this.m.set(k, (g = { p: [], n: [], u: [], c: [], i: [], v: 0, a: 3 })); return g; }
  W(x, y, z) { return [this.ox + x * this.c + z * this.s, this.oy + y, this.oz - x * this.s + z * this.c]; }
  // quad local; normal automática (anti-horário visto de fora)
  quad(k, a, b, c, d, col = '#fff', uv = null) { return this.quadW(k, this.W(...a), this.W(...b), this.W(...c), this.W(...d), col, uv); }
  quadW(k, a, b, c, d, col = '#fff', uv = null, n = null) {
    const g = this.g(k), q = lin(col);
    if (!n) { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; }
    if (!uv) { const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]); uv = [0, 0, w, 0, w, h, 0, h]; }
    g.p.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) { g.n.push(n[0], n[1], n[2]); g.c.push(q[0], q[1], q[2]); } g.u.push(...uv); const v = g.v; g.i.push(v, v + 1, v + 2, v, v + 2, v + 3); g.v += 4;
  }
  box(k, x, y, z, w, h, d, col = '#fff', o = 0) { // y = base; o: bits p/ omitir: 1 base, 2 topo, 4 fundo
    const a = x - w / 2, b = x + w / 2, c = y, e = y + h, f = z - d / 2, g = z + d / 2, U = (u0, v0, u1, v1) => [u0, v0, u1, v0, u1, v1, u0, v1];
    this.quad(k, [a, c, g], [b, c, g], [b, e, g], [a, e, g], col, U(a, c, b, e)); if (!(o & 4)) this.quad(k, [b, c, f], [a, c, f], [a, e, f], [b, e, f], col, U(-b, c, -a, e));
    this.quad(k, [b, c, g], [b, c, f], [b, e, f], [b, e, g], col, U(-g, c, -f, e)); this.quad(k, [a, c, f], [a, c, g], [a, e, g], [a, e, f], col, U(f, c, g, e));
    if (!(o & 2)) this.quad(k, [a, e, g], [b, e, g], [b, e, f], [a, e, f], col, U(a, -g, b, -f)); if (o & 1) return; this.quad(k, [a, c, f], [b, c, f], [b, c, g], [a, c, g], col, U(a, f, b, g));
  }
  cyl(k, a, b, r0, r1 = r0, seg = 6, col = '#fff', cap = false) { this.cylW(k, this.W(...a), this.W(...b), r0, r1, seg, col, cap); }
  cylW(k, a, b, r0, r1 = r0, seg = 6, col = '#fff', cap = false) {
    const g = this.g(k), q = lin(col), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, D = d.map((v) => v / L), t = Math.abs(D[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let X = [D[1] * t[2] - D[2] * t[1], D[2] * t[0] - D[0] * t[2], D[0] * t[1] - D[1] * t[0]]; const l = Math.hypot(...X); X = X.map((v) => v / l); const Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]]; const v = g.v;
    for (let i = 0; i <= seg; i++) { const w = (i / seg) * Math.PI * 2, cs = Math.cos(w), sn = Math.sin(w), n = [X[0] * cs + Y[0] * sn, X[1] * cs + Y[1] * sn, X[2] * cs + Y[2] * sn]; for (let e = 0; e < 2; e++) { const P = e ? b : a, r = e ? r1 : r0; g.p.push(P[0] + n[0] * r, P[1] + n[1] * r, P[2] + n[2] * r); g.n.push(...n); g.c.push(...q); g.u.push((i / seg) * 6.28 * r0, e * L); } }
    for (let i = 0; i < seg; i++) { const o = v + i * 2; g.i.push(o, o + 2, o + 3, o, o + 3, o + 1); } g.v += (seg + 1) * 2;
    if (cap) { const c0 = g.v; g.p.push(...b); g.n.push(...D); g.c.push(...q); g.u.push(0, 0); for (let i = 0; i <= seg; i++) { const w = (i / seg) * Math.PI * 2, cs = Math.cos(w), sn = Math.sin(w); g.p.push(b[0] + (X[0] * cs + Y[0] * sn) * r1, b[1] + (X[1] * cs + Y[1] * sn) * r1, b[2] + (X[2] * cs + Y[2] * sn) * r1); g.n.push(...D); g.c.push(...q); g.u.push(cs * r1, sn * r1); } for (let i = 0; i < seg; i++) g.i.push(c0, c0 + 1 + i, c0 + 2 + i); g.v += seg + 2; }
  }
  build(mats, opt = {}) {
    const G = new THREE.Group();
    if (opt.alias) for (const [k, to] of Object.entries(opt.alias)) { const a = this.m.get(k); if (!a || !a.v || a.a !== 3) continue; const t = this.g(to), v = t.v; if (t.a !== 3) continue; for (const q of ['p', 'n', 'u', 'c']) for (const x of a[q]) t[q].push(x); for (const i of a.i) t.i.push(i + v); t.v += a.v; this.m.delete(k); }
    for (const [k, g] of this.m) { if (!g.v) continue; const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(g.c, g.a)); b.setIndex(g.i); b.computeBoundingSphere(); const M = mats[k]; if (!M) throw new Error('material ' + k); const m = new THREE.Mesh(b, M); m.castShadow = opt.cast !== false && !M.userData.noCast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = k; G.add(m); }
    return G;
  }
}

const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// Loft ao longo de z. Seções: [z, y, meiaLargura, altTopo, altBase, expoente=2.4, x=0]
export function loft(S, seg = 20, K = 5, cap = true) {
  const st = []; for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < K; j++) { const a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], d = S[Math.min(S.length - 1, i + 2)], t = j / K; st.push([0, 1, 2, 3, 4, 5, 6].map((q) => { const D = q === 5 ? 2.4 : 0, v = cr(a[q] ?? D, b[q] ?? D, c[q] ?? D, d[q] ?? D, t); return q > 1 && q < 6 ? Math.max(0.0015, v) : v; })); }
  const e = S[S.length - 1]; st.push([e[0], e[1], e[2], e[3], e[4], e[5] ?? 2.4, e[6] ?? 0]);
  const P = [], U = [], I = [], n = seg + 1; const inv = S[0][0] > e[0];
  st.forEach((s, i) => { for (let j = 0; j <= seg; j++) { const a = -Math.PI / 2 + (j / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), p = 2 / s[5], x = Math.sign(ca) * Math.abs(ca) ** p * s[2], y = Math.sign(sa) * Math.abs(sa) ** p * (sa > 0 ? s[3] : s[4]); P.push(x + s[6], s[1] + y, s[0]); U.push(j / seg, i / (st.length - 1)); } });
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; inv ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); }
  if (cap) for (const [i, f] of [[0, !inv], [st.length - 1, inv]]) { const s = st[i], o = P.length / 3; P.push(s[6], s[1] + (s[3] - s[4]) * 0.3, s[0]); U.push(0.5, i ? 1 : 0); for (let j = 0; j <= seg; j++) { P.push(P[(i * n + j) * 3], P[(i * n + j) * 3 + 1], P[(i * n + j) * 3 + 2]); U.push(j / seg, i ? 1 : 0); } for (let j = 0; j < seg; j++) f ? I.push(o, o + 2 + j, o + 1 + j) : I.push(o, o + 1 + j, o + 2 + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < st.length; i++) { const a = i * n, b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
export const tube = (pts, r, seg = 24, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5), seg, r, rs, false);
export const rod = (a, b, r, r2 = r, rs = 10) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), rs); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; };
export const rbox = (w, h, d, r = 0.01, s = 2) => { const sh = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; r = Math.min(r, w / 2 * 0.98, h / 2 * 0.98, d / 2 * 0.98); const x = w / 2 - r, y = h / 2 - r; sh.moveTo(-x, -y); sh.lineTo(x, -y); sh.lineTo(x, y); sh.lineTo(-x, y); const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: s, curveSegments: 4 }); g.translate(0, 0, -(d / 2 - r)); return g; };
// Placa recortada no perfil (z,y) com espessura em x, centrada em x
export const plate = (pts, th, x = 0, bevel = 0.003, holes = []) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))); for (const h of holes) { const p = new THREE.Path(); p.absarc(h[0], h[1], h[2], 0, 7, true); s.holes.push(p); } const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 16 }); g.rotateY(-Math.PI / 2); g.translate(x + th / 2, 0, 0); return g; };

// Painel de carenagem com vinco: estações [z, yTopo, yBase, xTopo, xMeio, xBase, (vinco 0..1)], casca com borda dobrada para dentro
export function panel(S, o = {}) {
  const K = o.k ?? 5, rim = o.rim ?? 0.012, off = o.off || 0, st = []; for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < K; j++) { const a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], d = S[Math.min(S.length - 1, i + 2)], t = j / K; st.push([0, 1, 2, 3, 4, 5, 6].map((q) => { const D = q === 6 ? 0.5 : 0; const l = (b[q] ?? D) + ((c[q] ?? D) - (b[q] ?? D)) * t, s = cr(a[q] ?? D, b[q] ?? D, c[q] ?? D, d[q] ?? D, t); return o.sharp ? l : l * 0.35 + s * 0.65; })); } const e = S[S.length - 1]; st.push([...e.slice(0, 6), e[6] ?? 0.5]);
  const P = [], U = [], I = [], strip = (f, uv) => { const b0 = P.length / 3, rows = f(st[0]).length; st.forEach((s, i) => f(s).forEach((p, r) => { P.push(...p); U.push(uv ? (s[0] - S[0][0]) / (e[0] - S[0][0]) : 0, uv ? uv[r] : 0); void i; })); for (let i = 0; i < st.length - 1; i++) for (let r = 0; r < rows - 1; r++) { const a = b0 + i * rows + r, c = a + rows; I.push(a, a + 1, c, a + 1, c + 1, c); } };
  const pt = (s, v) => { const [z, y1, y0, x1, xm, x0, m] = s; const y = y1 + (y0 - y1) * v, bow = 0.004; return [(v < m ? x1 + (xm - x1) * (v / m) + bow * Math.sin(v / m * Math.PI) : xm + (x0 - xm) * ((v - m) / (1 - m)) + bow * Math.sin((v - m) / (1 - m) * Math.PI)) + off, y, z]; };
  const up = [0, 0.33, 0.66, 1], lo = [0, 0.33, 0.66, 1]; strip((s) => up.map((q) => pt(s, q * s[6])), up.map((q) => 1 - q * 0.5)); strip((s) => lo.map((q) => pt(s, s[6] + q * (1 - s[6]))), lo.map((q) => 0.5 - q * 0.5));
  if (rim) { strip((s) => { const p = pt(s, 0); return [[p[0] - rim, p[1] - rim * 0.4, p[2]], p]; }); strip((s) => { const p = pt(s, 1); return [p, [p[0] - rim, p[1] + rim * 0.4, p[2]]]; }); for (const [s, f] of [[st[0], 1], [st[st.length - 1], 0]]) { const b0 = P.length / 3; for (const v of [0, 0.25, 0.5, 0.75, 1]) { const p = pt(s, v); P.push(...p, p[0] - rim, p[1], p[2]); U.push(0, 0, 0, 0); } for (let r = 0; r < 4; r++) { const a = b0 + r * 2; f ? I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); for (let q = 0; q < I.length; q += 3) { const t = I[q + 1]; I[q + 1] = I[q + 2]; I[q + 2] = t; } g.setIndex(I); g.computeVertexNormals(); return g;
}

// Junta geometrias por material e devolve um Group
export class Kit {
  constructor() { this.m = new Map(); }
  add(mat, geo, t = null) { if (t) { const m = new THREE.Matrix4().compose(new THREE.Vector3(...(t.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(t.r || [0, 0, 0]))), new THREE.Vector3(...(t.s || [1, 1, 1]))); geo = geo.clone().applyMatrix4(m); if (m.determinant() < 0) flip(geo); } if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(geo); return this; }
  both(mat, geo) { this.add(mat, geo); const g = geo.clone(); g.scale(-1, 1, 1); flip(g); return this.add(mat, g); }
  build(name = '') { const G = new THREE.Group(); G.name = name; for (const [mat, a] of this.m) { const L = a.map((g) => { const n = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); n.morphAttributes = {}; n.clearGroups(); return n; }); const m = new THREE.Mesh(mergeGeometries(L), mat); m.geometry.computeBoundingSphere(); m.castShadow = !mat.userData.noCast && m.geometry.boundingSphere.radius > 0.09; m.receiveShadow = true; G.add(m); } return G; }
}
export function flip(g) { if (g.index) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } } else for (const n of Object.keys(g.attributes)) { const a = g.attributes[n], s = a.itemSize; for (let k = 0; k < a.count; k += 3) for (let q = 0; q < s; q++) { const t = a.array[k * s + q]; a.array[k * s + q] = a.array[(k + 1) * s + q]; a.array[(k + 1) * s + q] = t; } } return g; }
