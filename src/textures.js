// Texturas procedurais (albedo + normal + rugosidade) geradas em canvas na carga.
import * as THREE from 'three';
import { SHOPS } from './world.js';
const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 974634777); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y, p, s) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), m = (a) => ((a % p) + p) % p; const a = m(xi), b = m(xi + 1), c = m(yi), d = m(yi + 1); return (h2(a, c, s) * (1 - u) + h2(b, c, s) * u) * (1 - v) + (h2(a, d, s) * (1 - u) + h2(b, d, s) * u) * v; };
export const fbm = (u, v, p, o, s = 1) => { let a = 0.5, r = 0, n = 0; for (let i = 0; i < o; i++) { r += a * vn(u * p, v * p, p, s + i); n += a; a *= 0.5; p *= 2; } return r / n; };
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let ANISO = 8; export const setAniso = (n) => (ANISO = n);
function tex(c, srgb, tile) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; if (tile) t.repeat.set(1 / tile, 1 / tile); return t; }

// fn(u,v,out) -> out[0..2]=rgb 0..255, out[3]=altura, out[4]=rugosidade
function pbr(size, tile, strength, fn, after) {
  const A = canvas(size), a = A.getContext('2d', { willReadFrequently: true }), I = a.createImageData(size, size), H = new Float32Array(size * size), Rg = new Float32Array(size * size), o = [0, 0, 0, 0, 0.9];
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k++) { o[4] = 0.9; fn(x / size, y / size, o); I.data[k * 4] = o[0]; I.data[k * 4 + 1] = o[1]; I.data[k * 4 + 2] = o[2]; I.data[k * 4 + 3] = 255; H[k] = o[3]; Rg[k] = o[4]; }
  a.putImageData(I, 0, 0); if (after) after(a, size, H);
  const Nc = canvas(size), n = Nc.getContext('2d'), J = n.createImageData(size, size), Rc = canvas(size), r = Rc.getContext('2d'), K = r.createImageData(size, size), at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k++) {
    let nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength; const l = 1 / Math.hypot(nx, ny, 1);
    J.data[k * 4] = (nx * l * 0.5 + 0.5) * 255; J.data[k * 4 + 1] = (-ny * l * -0.5 + 0.5) * 255; J.data[k * 4 + 2] = (l * 0.5 + 0.5) * 255; J.data[k * 4 + 3] = 255; const g = Rg[k] * 255; K.data[k * 4] = g; K.data[k * 4 + 1] = g; K.data[k * 4 + 2] = 0; K.data[k * 4 + 3] = 255;
  }
  n.putImageData(J, 0, 0); r.putImageData(K, 0, 0);
  return { map: tex(A, true, tile), normalMap: tex(Nc, false, tile), roughnessMap: tex(Rc, false, tile) };
}
// rachaduras aleatórias que atravessam a borda (ladrilháveis)
function cracks(size, n, seed) {
  const D = new Float32Array(size * size); let s = seed; const R = () => h2(s++, 7, 3);
  const walk = (x, y, a, len, w) => { for (let i = 0; i < len; i++) { a += (R() - 0.5) * 0.7; x += Math.cos(a); y += Math.sin(a); const r = Math.ceil(w); for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) { const q = Math.max(0, 1 - Math.hypot(dx, dy) / (w + 0.4)); const k = ((Math.floor(y + dy) % size + size) % size) * size + ((Math.floor(x + dx) % size + size) % size); if (D[k] < q) D[k] = q; } if (R() < 0.012 && w > 0.6) walk(x, y, a + (R() < 0.5 ? 1 : -1) * (0.6 + R()), len * 0.35, w * 0.7); } };
  for (let i = 0; i < n; i++) walk(R() * size, R() * size, R() * 6.28, size * (0.3 + R() * 0.6), size / 1024 * (0.8 + R() * 1.3)); return D;
}
const mix = (a, b, t) => a + (b - a) * t;

export function makeTextures(q = 1024) {
  const T = {}, S = q, S2 = Math.max(256, q / 2);
  const cr = cracks(S, 4, 91);
  T.road = pbr(S, 9, 2.2, (u, v, o) => {
    const g = h2(Math.floor(u * S), Math.floor(v * S), 5), g2 = fbm(u, v, 256, 2, 9), m = fbm(u, v, 4, 4, 2), pt = fbm(u, v, 3, 3, 21), c = cr[Math.floor(v * S) * S + Math.floor(u * S)];
    let b = 62 + (m - 0.5) * 34 + (g - 0.5) * 34 + (g2 - 0.5) * 38; const patch = pt > 0.6 ? 1 : 0; if (patch) b = b * 0.72 + 4; b *= 1 - c * 0.72; o[0] = b * 1.02; o[1] = b; o[2] = b * 0.98; o[3] = g2 * 0.8 + g * 0.5 - c * 2.5 - patch * 0.35; o[4] = 0.84 + (g - 0.5) * 0.12 - patch * 0.08;
  });
  T.concrete = pbr(S2, 4, 1.6, (u, v, o) => { const m = fbm(u, v, 4, 5, 33), g = h2(Math.floor(u * S2), Math.floor(v * S2), 8), jx = Math.min((u * 3) % 1, 1 - (u * 3) % 1), jy = Math.min((v * 3) % 1, 1 - (v * 3) % 1), j = Math.min(jx, jy) < 0.012 ? 1 : 0; let b = 146 + (m - 0.5) * 70 + (g - 0.5) * 18; b *= 1 - j * 0.45; o[0] = b; o[1] = b * 0.975; o[2] = b * 0.93; o[3] = m * 1.5 + g * 0.3 - j * 2; o[4] = 0.92; });
  // calçada em ondas de pedra portuguesa
  T.portuguese = pbr(S, 3.2, 1.8, (u, v, o) => { const n = 40, ju = u * n + (h2(Math.floor(v * n), 1, 4) * 0.6), jv = v * n, fx = ju % 1, fy = jv % 1, e = Math.min(fx, 1 - fx, fy, 1 - fy), id = h2(Math.floor(ju) % n, Math.floor(jv), 6); const wv = Math.sin(((Math.floor(ju) / n) + 0.16 * Math.sin((Math.floor(jv) / n) * Math.PI * 4)) * Math.PI * 4) > 0; let b = wv ? 196 : 52; b += (id - 0.5) * 34; if (e < 0.09) b = 88; o[0] = b; o[1] = b * 0.98; o[2] = b * 0.94; o[3] = e < 0.09 ? -1 : id * 0.5; o[4] = 0.8; });
  T.plaster = pbr(S2, 5, 1.2, (u, v, o) => { const m = fbm(u, v, 4, 5, 44), st = fbm(u * 1, v * 0.12, 16, 3, 12), g = h2(Math.floor(u * S2), Math.floor(v * S2), 2), low = Math.max(0, st - 0.55) * 1.2; let b = 226 + (m - 0.5) * 50 - low * 120 + (g - 0.5) * 12; o[0] = b; o[1] = b * 0.99; o[2] = b * 0.965; o[3] = m * 1.2 + g * 0.5; o[4] = 0.94; });
  T.brick = pbr(S2, 1.6, 2.6, (u, v, o) => { const ny = 8, nx = 4, row = Math.floor(v * ny), uu = u * nx + (row % 2) * 0.5, fx = uu % 1, fy = (v * ny) % 1, e = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy), id = h2(Math.floor(uu) % nx, row, 3), m = fbm(u, v, 16, 3, 5), groove = Math.sin(fy * Math.PI * 10) * 0.25; const mo = e < 0.08; if (mo) { const b = 150 + m * 40; o[0] = b; o[1] = b * 0.96; o[2] = b * 0.9; } else { const b = 0.74 + id * 0.28 + (m - 0.5) * 0.3; o[0] = 196 * b; o[1] = 102 * b; o[2] = 62 * b; } o[3] = mo ? m * 0.6 - 1 : groove + m * 0.4; o[4] = 0.95; });
  T.tile = pbr(S2, 2, 3, (u, v, o) => { const nx = 8, ny = 5, fx = (u * nx) % 1, fy = (v * ny) % 1, id = h2(Math.floor(u * nx), Math.floor(v * ny), 9), m = fbm(u, v, 8, 4, 6), c = Math.sin(fx * Math.PI); const b = (0.62 + c * 0.38) * (0.75 + id * 0.35) * (0.8 + m * 0.4) * (fy < 0.07 ? 0.55 : 1); o[0] = 178 * b; o[1] = 86 * b; o[2] = 55 * b; o[3] = c * 2.2 - fy * 1.2; o[4] = 0.9; });
  T.corr = pbr(S2, 1.2, 2.5, (u, v, o) => { const c = Math.sin(u * Math.PI * 2 * 10), m = fbm(u, v, 6, 4, 61), rust = Math.max(0, fbm(u, v, 5, 4, 70) - 0.62) * 3; const b = 190 + c * 26 + (m - 0.5) * 40; o[0] = mix(b, 140, rust); o[1] = mix(b, 78, rust); o[2] = mix(b, 45, rust); o[3] = c * 1.4; o[4] = 0.55 + rust * 0.4; });
  T.grass = pbr(S2, 5, 2.2, (u, v, o) => { const m = fbm(u, v, 5, 4, 81), g = fbm(u, v, 96, 2, 82), b = 0.55 + g * 0.7, dry = Math.max(0, m - 0.5) * 1.7; o[0] = mix(74, 140, dry) * b; o[1] = mix(98, 122, dry) * b; o[2] = mix(40, 66, dry) * b; o[3] = g * 3; o[4] = 0.98; });
  T.dirt = pbr(S2, 6, 2, (u, v, o) => { const m = fbm(u, v, 5, 5, 95), g = fbm(u, v, 80, 2, 96), st = h2(Math.floor(u * S2 / 3), Math.floor(v * S2 / 3), 97) > 0.985; const b = 0.66 + m * 0.42 + (g - 0.5) * 0.35; o[0] = 176 * b; o[1] = 104 * b; o[2] = 66 * b; if (st) { o[0] = 150; o[1] = 136; o[2] = 118; } o[3] = g * 1.6 + m * 2 + (st ? 2 : 0); o[4] = 0.97; });
  T.fabric = pbr(256, 0, 1.6, (u, v, o) => { const w = Math.sin(u * Math.PI * 128) * Math.sin(v * Math.PI * 128), m = fbm(u, v, 5, 4, 12); const b = 214 + w * 14 + (m - 0.5) * 70; o[0] = o[1] = o[2] = b; o[3] = w * 0.12 + m * 10; o[4] = 0.95; });
  T.tread = pbr(256, 0, 3, (u, v, o) => { const a = Math.abs(v - 0.5) * 2, z = ((u * 1 + a * 0.55) * 8) % 1, gr = (z < 0.16 && a > 0.14 && a < 0.8) || Math.abs(a) < 0.035 ? 1 : 0, g = h2(Math.floor(u * 256), Math.floor(v * 256), 3); const b = 30 + g * 8 - gr * 14; o[0] = o[1] = o[2] = b; o[3] = -gr * 3; o[4] = 0.88; });
  T.rubberSeat = pbr(256, 0, 1.5, (u, v, o) => { const g = fbm(u, v, 64, 2, 7), b = 34 + g * 10; o[0] = o[1] = o[2] = b; o[3] = g * 2; o[4] = 0.78; });
  T.leaf = leafTex(false); T.frond = leafTex(true); T.grille = grilleTex(); T.paint = paintTex(); T.signs = signAtlas(q); T.pothole = potholeTex(); T.skid = skidTex(); T.soft = softTex(); T.grassBlade = bladeTex(); T.graf = null;
  return T;
}
function leafTex(frond) {
  const c = canvas(256), g = c.getContext('2d'); let s = 1; const R = () => h2(s++, 3, 8);
  if (frond) { g.translate(0, 128); g.strokeStyle = '#6b7a35'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(250, 0); g.stroke(); for (let i = 4; i < 250; i += 5) for (const d of [-1, 1]) { g.strokeStyle = `hsl(${84 + R() * 18},${38 + R() * 16}%,${22 + R() * 16}%)`; g.lineWidth = 4; const l = 118 * Math.sin(Math.min(1, (i + 25) / 110) * Math.PI / 2) * Math.min(1, (262 - i) / 90); g.beginPath(); g.moveTo(i, 0); g.quadraticCurveTo(i + 18, d * l * 0.6, i + 34, d * l); g.stroke(); } }
  else for (let i = 0; i < 230; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r; g.save(); g.translate(x, y); g.rotate(R() * 6.28); g.fillStyle = `hsl(${82 + R() * 34},${34 + R() * 22}%,${17 + R() * 20}%)`; g.beginPath(); g.ellipse(0, 0, 15, 6.5, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(200,220,140,.25)'; g.beginPath(); g.moveTo(-14, 0); g.lineTo(14, 0); g.stroke(); g.restore(); }
  const t = tex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function bladeTex() { const c = canvas(128), g = c.getContext('2d'); let s = 50; const R = () => h2(s++, 3, 8); for (let i = 0; i < 46; i++) { const x = 10 + R() * 108, h = 45 + R() * 78, b = (R() - 0.5) * 34; g.fillStyle = `hsl(${68 + R() * 34},${34 + R() * 18}%,${26 + R() * 20}%)`; g.beginPath(); g.moveTo(x - 2.4, 128); g.quadraticCurveTo(x + b * 0.3, 128 - h * 0.6, x + b, 128 - h); g.quadraticCurveTo(x + b * 0.3 + 3, 128 - h * 0.5, x + 2.4, 128); g.fill(); } const t = tex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }
function grilleTex() { const c = canvas(128), g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 7; for (let x = 8; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } g.lineWidth = 9; for (const y of [6, 64, 122]) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } return tex(c, true, 1); }
function paintTex() { const c = canvas(256), g = c.getContext('2d'), I = g.createImageData(256, 256); for (let k = 0; k < 65536; k++) { const u = (k % 256) / 256, v = Math.floor(k / 256) / 256, m = fbm(u, v, 8, 4, 31), n = h2(k, 1, 1); I.data[k * 4] = I.data[k * 4 + 1] = I.data[k * 4 + 2] = 235 - n * 25; I.data[k * 4 + 3] = m > 0.6 ? 40 : m > 0.54 ? 150 : 225; } g.putImageData(I, 0, 0); return tex(c, true, 2); }
function potholeTex() { const c = canvas(128), g = c.getContext('2d'), I = g.createImageData(128, 128); for (let k = 0; k < 16384; k++) { const x = (k % 128) / 64 - 1, y = Math.floor(k / 128) / 64 - 1, a = Math.atan2(y, x), r = Math.hypot(x, y) / (0.72 + 0.2 * vn(a * 1.6 + 6, 0, 20, 4)), n = h2(k, 9, 1); const b = r < 0.85 ? 34 + n * 38 : 62 + n * 30; I.data[k * 4] = b * 1.12; I.data[k * 4 + 1] = b; I.data[k * 4 + 2] = b * 0.86; I.data[k * 4 + 3] = r < 0.86 ? 245 : Math.max(0, 245 * (1.2 - r) / 0.34); } g.putImageData(I, 0, 0); return tex(c, true); }
function skidTex() { const c = canvas(32, 64), g = c.getContext('2d'); for (let y = 0; y < 64; y++) for (let x = 0; x < 32; x++) { const e = Math.min(x, 31 - x) / 8; g.fillStyle = `rgba(12,12,13,${Math.min(1, e) * (0.6 + 0.3 * h2(x, y, 3))})`; g.fillRect(x, y, 1, 1); } return tex(c, true); }
function softTex() { const c = canvas(64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return tex(c, true); }

// ---------- atlas de placas: 4 colunas × 12 linhas ----------
export const SIGN = { cols: 4, rows: 12 };
export const EXTRA = ['POSTO ESTRELA', 'OFICINA DO ZÉ', 'MOTO CENTER', 'GARAGEM', 'ARENA DO GRAU', 'PARE', 'RETORNO 2 km', 'SERRA 80 km/h', 'CENTRO →', 'USE CAPACETE', 'CONVENIÊNCIA', 'GRAF1', 'GRAF2', 'GRAF3', 'GRAF4', 'PLACA', 'GASOLINA 5,89', 'ESCOLA', 'VENDE-SE', 'GRAU BRASIL'];
export const signIndex = (n) => (typeof n === 'number' ? n : SHOPS.length + EXTRA.indexOf(n));
export const signUV = (i) => { const c = i % 4, r = Math.floor(i / 4), e = 0.002; return [c / 4 + e, 1 - (r + 1) / 12 + e, (c + 1) / 4 - e, 1 - r / 12 - e]; };
function signAtlas(q) {
  const W = q >= 1024 ? 2048 : 1024, cw = W / 4, ch = cw * 0.25, c = canvas(W, ch * 12), g = c.getContext('2d'); let s = 9; const R = () => h2(s++, 5, 2);
  const P = [['#d81f26', '#fff'], ['#f7c600', '#1a1a1a'], ['#0a7d3b', '#fff'], ['#5b1a8b', '#ffe14d'], ['#fff', '#c1121f'], ['#123c8c', '#fff'], ['#ff7a00', '#fff'], ['#111', '#ffd23f'], ['#e9f1f7', '#0b4f8a'], ['#0aa5a0', '#fff']];
  const fit = (t, w, h, f = '900') => { let z = h; do { g.font = `${f} ${z}px "Arial Narrow", Impact, Arial, sans-serif`; z -= 2; } while (g.measureText(t).width > w && z > 8); };
  [...SHOPS, ...EXTRA].forEach((t, i) => {
    const x = (i % 4) * cw, y = Math.floor(i / 4) * ch; g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip(); g.translate(x, y); g.textAlign = 'center'; g.textBaseline = 'middle'; let [bg, fg] = P[i % P.length];
    if (t === 'POSTO ESTRELA' || t === 'CONVENIÊNCIA') [bg, fg] = ['#0b7a35', '#ffe000']; if (t === 'PARE') [bg, fg] = ['#c4161c', '#fff']; if (/RETORNO|SERRA|CENTRO|CAPACETE/.test(t)) [bg, fg] = ['#0a5c36', '#fff']; if (t === 'PLACA') [bg, fg] = ['#f4f4f2', '#111'];
    if (t.startsWith('GRAF')) { // grafite abstrato
      g.fillStyle = ['#2b1b4d', '#0c4a5b', '#5c1530', '#1c4d22'][+t[4] - 1]; g.fillRect(0, 0, cw, ch); for (let k = 0; k < 26; k++) { g.strokeStyle = `hsl(${R() * 360},85%,${50 + R() * 20}%)`; g.lineWidth = 3 + R() * ch * 0.12; g.lineCap = 'round'; g.beginPath(); const x0 = R() * cw, y0 = R() * ch; g.moveTo(x0, y0); g.bezierCurveTo(x0 + (R() - 0.5) * cw * 0.5, R() * ch, x0 + (R() - 0.5) * cw * 0.5, R() * ch, x0 + (R() - 0.5) * cw * 0.4, R() * ch); g.stroke(); } const w = ['PAZ', 'GRAU', 'FÉ', 'QUEBRADA'][+t[4] - 1]; fit(w, cw * 0.8, ch * 0.9); g.lineWidth = ch * 0.1; g.strokeStyle = '#0b0b0b'; g.strokeText(w, cw / 2, ch / 2); g.fillStyle = '#ffe94a'; g.fillText(w, cw / 2, ch / 2);
    } else {
      g.fillStyle = bg; g.fillRect(0, 0, cw, ch); const gr = g.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gr; g.fillRect(0, 0, cw, ch); g.strokeStyle = fg; g.globalAlpha = 0.55; g.lineWidth = 3; g.strokeRect(7, 7, cw - 14, ch - 14); g.globalAlpha = 1; g.fillStyle = fg; const sub = i < SHOPS.length && R() < 0.55; fit(t === 'PLACA' ? 'GRA 1U25' : t, cw * 0.86, ch * (sub ? 0.5 : 0.62)); g.fillText(t === 'PLACA' ? 'GRA 1U25' : t, cw / 2, ch * (sub ? 0.42 : 0.53)); if (sub) { g.font = `600 ${ch * 0.17}px Arial`; g.fillText(['Aceitamos Pix e cartão', 'Entregamos na sua casa', 'Desde 1998', 'Fone 4002-0000'][Math.floor(R() * 4)], cw / 2, ch * 0.78); }
      for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(60,45,30,${R() * 0.1})`; g.fillRect(R() * cw, R() * ch, 1 + R() * 3, R() * ch * 0.6); }
    } g.restore();
  });
  const t = tex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
