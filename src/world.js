// Layout do mundo: relevo, malha viária, quadras, lotes, comunidade, rodovia, zona rural e pista.
// Puro (sem three.js): usado pela física, tráfego, minimapa e geração de malhas.
export const B = 90, N = 6, CITY = B * N; // quadra, meia-quantidade de quadras, meia-largura da cidade
export const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return (hash2(xi, yi) * (1 - u) + hash2(xi + 1, yi) * u) * (1 - v) + (hash2(xi, yi + 1) * (1 - u) + hash2(xi + 1, yi + 1) * u) * v; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const TRACK = { x0: 780, x1: 940, z0: -590, z1: -120, h: 3 };
export const FAV = { x: -790, z: -330, s: 125, h: 44 };

// ---------- relevo ----------
export function terrain(x, z) {
  let h = 2.4 * Math.sin(x * 0.0072 + 0.6) * Math.cos(z * 0.0066) + 1.7 * Math.sin((x + z) * 0.0048 + 2);
  const dx = x - FAV.x, dz = z - FAV.z; h += FAV.h * Math.exp(-(dx * dx + dz * dz) / (2 * FAV.s * FAV.s));
  const out = ss(CITY + 20, CITY + 260, Math.max(Math.abs(x), Math.abs(z)));
  if (out > 0) h += out * (7 * Math.sin(x * 0.0125 + 1) * Math.sin(z * 0.0117) + 4.5 * Math.sin(x * 0.006 - z * 0.009));
  const far = ss(1330, 1900, Math.hypot(x * 0.95, z * 1.25)); if (far > 0) h += far * (60 + 110 * noise(x * 0.0035, z * 0.0035));
  const td = Math.max(TRACK.x0 - x, x - TRACK.x1, TRACK.z0 - z, z - TRACK.z1); if (td < 90) { const k = ss(90, 12, td); h = h * (1 - k) + TRACK.h * k; }
  return h;
}

// ---------- vias ----------
export const AVX = new Set([0, -4]), AVZ = new Set([0, 4]), NARX = new Set([-5, 3]), NARZ = new Set([-3, 5]);
export const hwX = (i) => (AVX.has(i) ? 8.5 : NARX.has(i) ? 3.1 : 4.3); // meia-largura da rua x = i*90
export const hwZ = (j) => (AVZ.has(j) ? 8.5 : NARZ.has(j) ? 3.1 : 4.3);
export const isAv = (ax, i) => (ax === 'x' ? AVX : AVZ).has(i);
export const SW = 2.6; // calçada

function spline(pts, step = 9, closed = false) {
  const out = [], n = pts.length, P = (i) => (closed ? pts[(i + n) % n] : pts[Math.min(n - 1, Math.max(0, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) { const t = j / k, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); out.push([f(0), f(1)]); }
  }
  out.push(closed ? out[0].slice() : pts[n - 1].slice()); return out;
}
const line = (a, b) => spline([a, b]);
const ringPts = () => { const X = 1250, Z = 820, r = 210, p = []; const arc = (cx, cz, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI / 2; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } }; arc(X - r, Z - r, 0); p.push([500, Z], [0, Z], [-500, Z]); arc(-X + r, Z - r, Math.PI / 2); p.push([-X, 200], [-X, -200]); arc(-X + r, -Z + r, Math.PI); p.push([-500, -Z], [0, -Z], [500, -Z]); arc(X - r, -Z + r, Math.PI * 1.5); p.push([X, -200], [X, 200]); return p; };
export const ROADS = [
  { id: 'anel', name: 'Rodovia do Contorno', type: 'rodovia', hw: 11, pts: spline(ringPts(), 11, true), closed: true },
  { id: 'avN', type: 'avenida', hw: 8.5, pts: line([0, -CITY], [0, -809]) }, { id: 'avS', type: 'avenida', hw: 8.5, pts: line([0, CITY], [0, 809]) },
  { id: 'avL', type: 'avenida', hw: 8.5, pts: line([CITY, 0], [1239, 0]) }, { id: 'avO', type: 'avenida', hw: 8.5, pts: line([-CITY, 0], [-1239, 0]) },
  { id: 'pista', type: 'rua', hw: 5, pts: line([860, -8.5], [860, -120]) },
  { id: 'favA', name: 'Ladeira do Cruzeiro', type: 'favela', hw: 3.4, pts: spline([[-CITY - 4, -270], [-610, -262], [-680, -292], [-745, -245], [-815, -262], [-865, -315], [-845, -385], [-770, -405], [-725, -362], [-660, -378], [-600, -362], [-CITY - 4, -360]]) },
  { id: 'favB', name: 'Beco da Laje', type: 'beco', hw: 1.9, pts: spline([[-745, -245], [-768, -300], [-800, -335], [-845, -385]], 6) },
  { id: 'favC', name: 'Rua da Quadra', type: 'favela', hw: 3, pts: spline([[-815, -262], [-850, -200], [-880, -110], [-880, -8.5]]) },
  { id: 'favD', name: 'Viela do Campo', type: 'beco', hw: 1.9, pts: spline([[-770, -405], [-790, -455], [-730, -490], [-660, -450], [-660, -378]], 6) },
  { id: 'terraA', name: 'Estrada do Sítio', type: 'terra', hw: 3.6, pts: spline([[270, CITY + 4], [300, 600], [420, 645], [560, 600], [700, 660], [850, 620], [1000, 560], [1120, 500], [1239, 430]]) },
  { id: 'terraB', name: 'Estrada da Represa', type: 'terra', hw: 3.6, pts: spline([[CITY + 4, 270], [640, 300], [720, 400], [850, 440], [960, 380], [1080, 300], [1110, 150], [1060, 8]]) },
  { id: 'terraC', name: 'Estrada Velha', type: 'terra', hw: 3.6, pts: spline([[-270, CITY + 4], [-330, 640], [-480, 660], [-640, 600], [-800, 660], [-980, 600], [-1100, 480], [-1239, 420]]) },
  { id: 'terraD', type: 'terra', hw: 3, pts: spline([[850, 440], [830, 530], [850, 620]]) },
  { id: 'terraE', name: 'Trilha do Eucalipto', type: 'terra', hw: 2.6, pts: spline([[-640, 600], [-690, 460], [-620, 340], [-760, 240], [-940, 260], [-1050, 380], [-980, 600]]) },
];

// ---------- hash espacial ----------
class Hash {
  constructor(s) { this.s = s; this.m = new Map(); this.stamp = 0; }
  key(i, j) { return (i + 500) * 1000 + j + 500; }
  add(o, x0, z0, x1, z1) { const s = this.s; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) { const k = this.key(i, j); let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(o); } }
  at(x, z) { return this.m.get(this.key(Math.floor(x / this.s), Math.floor(z / this.s))); }
  near(x, z, r, cb) { const s = this.s, st = ++this.stamp; for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) for (let j = Math.floor((z - r) / s); j <= Math.floor((z + r) / s); j++) { const a = this.m.get(this.key(i, j)); if (a) for (const o of a) if (o._st !== st) { o._st = st; cb(o); } } }
}

const WALLC = ['#e8dcc0', '#d9c7a0', '#f0ece0', '#c9d8dc', '#e3b98f', '#d98f6c', '#a9c7a2', '#e7d36e', '#c7b1cf', '#8fb7c9', '#cfcfc8', '#d6a5a0', '#7fa6a0', '#f3e6c8'];
export const SHOPS = ['PADARIA PÃO DE OURO', 'MERCADINHO DA VILA', 'FARMÁCIA POPULAR', 'AÇAÍ DO NORTE', 'BAR DO TONHÃO', 'BARBEARIA NA RÉGUA', 'LANCHONETE X-TUDO', 'AÇOUGUE BOI BOM', 'LAN HOUSE CONECTA', 'PET SHOP BICHINHO', 'MATERIAL DE CONSTRUÇÃO', 'SALÃO DA NEIDE', 'PIZZARIA FORNO A LENHA', 'ASSISTÊNCIA CELULAR', 'IGREJA', 'BORRACHARIA 24H', 'LOTÉRICA SORTE GRANDE', 'PASTELARIA DA FEIRA', 'MODA & CIA', 'DEPÓSITO DE GÁS', 'AUTOESCOLA DIREÇÃO', 'ÓTICA VISÃO', 'CHAVEIRO RÁPIDO', 'SORVETERIA GELADÃO'];

export class World {
  constructor() {
    this.rain = 0; this.cols = new Hash(24); this.feat = new Hash(12); this.segs = new Hash(30);
    this.blocks = new Map(); this.favHouses = []; this.props = []; this.poles = []; this.trees = []; this.lamps = []; this.pois = []; this.decor = []; this.fences = [];
    for (const r of ROADS) {
      r.len = 0; r.cum = [0];
      for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); r.len += l; r.cum.push(r.len); const w = r.hw + 1; this.segs.add({ r, a, b, l, i }, Math.min(a[0], b[0]) - w, Math.min(a[1], b[1]) - w, Math.max(a[0], b[0]) + w, Math.max(a[1], b[1]) + w); }
    }
    this.buildCity(); this.buildFavela(); this.buildTrack(); this.buildRural(); this.buildFeatures();
  }
  // ---- consultas ----
  roadAt(x, z, pad = 0) { // via poligonal mais próxima cobrindo o ponto
    const a = this.segs.at(x, z); if (!a) return null; let best = null, bd = 1e9;
    for (const s of a) { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], t = Math.min(1, Math.max(0, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (s.l * s.l))), d = Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t); if (d < s.r.hw + pad && d - s.r.hw < bd) { bd = d - s.r.hw; best = { r: s.r, d, s: s.r.cum[s.i] + t * s.l, dx: dx / s.l, dz: dz / s.l }; } }
    return best;
  }
  inCity(x, z) { return Math.abs(x) < CITY + 9 && Math.abs(z) < CITY + 9; }
  // distância até o meio-fio: >0 dentro da quadra
  curb(x, z) { const i = Math.round(x / B), j = Math.round(z / B); return Math.min(Math.abs(x - i * B) - hwX(i), Math.abs(z - j * B) - hwZ(j)); }
  ground(x, z) {
    let h = terrain(x, z);
    if (this.inCity(x, z)) { const c = this.curb(x, z); if (c > 0) h += 0.14 * Math.min(1, c / 0.22); const i = Math.round(x / B), j = Math.round(z / B); if (this.median(x, z, i, j)) h += 0.14; }
    else { const r = this.roadAt(x, z); if (r) h += r.r.type === 'terra' ? 0.03 + 0.03 * noise(x * 0.9, z * 0.9) : 0.05; else if (!(x > TRACK.x0 && x < TRACK.x1 && z > TRACK.z0 && z < TRACK.z1)) h += 0.05 * noise(x * 0.5, z * 0.5) - 0.03; else h += 0.05; }
    const f = this.feat.at(x, z);
    if (f) for (const o of f) {
      if (o.k === 'buraco') { const d = Math.hypot(x - o.x, z - o.z) / o.r; if (d < 1) h -= o.d * (1 - d * d) ** 1.5; }
      else { const u = (x - o.x) * o.c + (z - o.z) * o.s, w = -(x - o.x) * o.s + (z - o.z) * o.c; if (Math.abs(w) < o.w) { if (o.k === 'lombada') { const t = Math.abs(u) / o.l; if (t < 1) h += o.h * Math.cos(t * Math.PI / 2) ** 2; } else if (o.k === 'rampa') { const t = (u + o.l) / (2 * o.l); if (t > 0 && t < 1) h += o.h * (t < 0.72 ? (t / 0.72) ** 1.5 : 1); } } }
    }
    return h;
  }
  median(x, z, i, j) { // canteiro central das avenidas
    const dx = Math.abs(x - i * B), dz = Math.abs(z - j * B);
    return (AVX.has(i) && dx < 0.9 && dz > hwZ(j) + 5 && Math.abs(z) < CITY) || (AVZ.has(j) && dz < 0.9 && dx > hwX(i) + 5 && Math.abs(x) < CITY);
  }
  surface(x, z) {
    let type = 'grama', mu = 0.62;
    if (this.inCity(x, z)) { const c = this.curb(x, z); type = c > 0 ? 'calçada' : 'asfalto'; mu = c > 0 ? 0.92 : 1; if (c > SW + 1) { const b = this.blockAt(x, z); if (b && (b.kind === 'praca' || b.kind === 'campo')) { type = 'grama'; mu = 0.66; } } }
    else if (x > TRACK.x0 && x < TRACK.x1 && z > TRACK.z0 && z < TRACK.z1) { type = 'pista'; mu = 1.06; }
    else { const r = this.roadAt(x, z); if (r) { if (r.r.type === 'terra') { type = 'terra'; mu = 0.72; } else { type = 'asfalto'; mu = 1; } } }
    const w = this.rain; if (w > 0) mu *= 1 - w * (type === 'asfalto' || type === 'pista' ? 0.3 : 0.38);
    return { type, mu };
  }
  blockAt(x, z) { return this.blocks.get(Math.floor(x / B) + ',' + Math.floor(z / B)); }
  placeName(x, z) {
    if (x > TRACK.x0 - 10 && x < TRACK.x1 + 10 && z > TRACK.z0 - 10 && z < TRACK.z1 + 10) return 'Arena do Grau';
    if (this.inCity(x, z)) { const c = Math.max(Math.abs(x), Math.abs(z)); return c < 200 ? 'Centro' : x < 0 ? (z < 0 ? 'Vila Esperança' : 'Jardim das Flores') : z < 0 ? 'Bairro Industrial' : 'Parque São José'; }
    const r = this.roadAt(x, z, 4); if (r && r.r.name) return r.r.name;
    if (Math.hypot(x - FAV.x, z - FAV.z) < 260) return 'Morro do Cruzeiro'; return Math.abs(x) > 1300 || Math.abs(z) > 870 ? 'Serra' : 'Zona Rural';
  }
  addBox(x, z, hx, hz, rot = 0, h = 4, tag = '') { const o = { x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), h, tag, rot }; const r = rot ? Math.hypot(hx, hz) : 0; this.cols.add(o, x - (r || hx), z - (r || hz), x + (r || hx), z + (r || hz)); return o; }
  // colisão círculo × caixas: devolve {nx,nz,pen,o}
  collide(x, z, r, y = -1e9) {
    let hit = null; this.cols.near(x, z, r, (o) => {
      if (o.off) return; const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; // rotação em torno de y (three)
      const qx = Math.max(-o.hx, Math.min(o.hx, lx)), qz = Math.max(-o.hz, Math.min(o.hz, lz)); let nx = lx - qx, nz = lz - qz, d = Math.hypot(nx, nz), pen;
      if (d > r) return; if (d > 1e-5) { pen = r - d; nx /= d; nz /= d; } else { const ex = o.hx - Math.abs(lx), ez = o.hz - Math.abs(lz); if (ex < ez) { nx = Math.sign(lx) || 1; nz = 0; pen = ex + r; } else { nx = 0; nz = Math.sign(lz) || 1; pen = ez + r; } }
      if (y > -1e8 && y > terrain(o.x, o.z) + o.h) return;
      if (!hit || pen > hit.pen) hit = { nx: nx * o.c + nz * o.s, nz: -nx * o.s + nz * o.c, pen, o };
    }); return hit;
  }
  poi(id, kind, name, x, z, r = 5, extra = {}) { const p = { id, kind, name, x, z, r, ...extra }; this.pois.push(p); return p; }

  // ---- cidade ----
  buildCity() {
    const special = { '-1,-1': 'praca', '0,1': 'posto', '-5,0': 'posto', '3,-3': 'posto', '1,0': 'oficina', '-4,3': 'oficina', '-1,0': 'loja', '1,1': 'garagem', '2,2': 'campo', '-3,3': 'praca', '-3,-5': 'campo', '4,4': 'praca', '4,-1': 'galpoes', '4,-2': 'galpoes', '3,-5': 'galpoes', '4,-4': 'galpoes', '2,-5': 'galpoes' };
    for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
      const R = rng((i + 50) * 977 + (j + 50) * 7919), x0 = i * B + hwX(i), x1 = (i + 1) * B - hwX(i + 1), z0 = j * B + hwZ(j), z1 = (j + 1) * B - hwZ(j + 1);
      const b = { i, j, x0, x1, z0, z1, kind: special[i + ',' + j] || 'quadra', lots: [] }; this.blocks.set(i + ',' + j, b);
      const cen = Math.max(Math.abs(i + 0.5), Math.abs(j + 0.5)), X0 = x0 + SW, X1 = x1 - SW, Z0 = z0 + SW, Z1 = z1 - SW;
      const avS = [isAv('z', j), isAv('x', i + 1), isAv('z', j + 1), isAv('x', i)]; // frentes: 0=-z 1=+x 2=+z 3=-x
      const lot = (f, a, w, dep) => { // f: frente; a: início ao longo da face
        const o = { f, w, d: dep, R: Math.floor(R() * 1e9) };
        if (f === 0) { o.x = a + w / 2; o.z = Z0 + dep / 2; } else if (f === 2) { o.x = a + w / 2; o.z = Z1 - dep / 2; } else if (f === 1) { o.x = X1 - dep / 2; o.z = a + w / 2; } else { o.x = X0 + dep / 2; o.z = a + w / 2; }
        const r = R(), com = avS[f] || cen < 1.6; let t;
        if (b.kind === 'galpoes') t = 'galpao'; else if (cen < 2.1) t = r < 0.38 ? 'predio' : r < 0.9 ? 'comercio' : 'sobrado'; else if (com) t = r < 0.62 ? 'comercio' : r < 0.74 ? 'predio' : 'sobrado'; else t = r < 0.47 ? 'casa' : r < 0.8 ? 'sobrado' : r < 0.9 ? 'comercio' : r < 0.95 ? 'tijolo' : 'predio';
        o.t = t; o.fl = t === 'predio' ? 4 + Math.floor(R() * (cen < 2.1 ? 9 : 4)) : t === 'sobrado' ? 2 : t === 'comercio' ? (R() < 0.6 ? 2 : 1) : t === 'tijolo' ? 1 + Math.floor(R() * 2) : 1;
        o.col = WALLC[Math.floor(R() * WALLC.length)]; o.col2 = WALLC[Math.floor(R() * WALLC.length)]; o.shop = Math.floor(R() * SHOPS.length);
        b.lots.push(o); this.lotColl(o); return o;
      };
      const fill = (f, a, end, dep) => { while (end - a > 6.5) { let w = 7 + R() * 6; if (b.kind === 'galpoes') w = 18 + R() * 10; if (end - a - w < 6.5) w = end - a; const o = lot(f, a, w, dep); if (f % 2 === 0) { const e = a <= X0 + 0.01 ? -1 : a + w >= X1 - 0.01 ? 1 : 0; o.corner = f === 0 ? -e : e; } a += w; } };
      const k = b.kind;
      if (k === 'quadra' || k === 'galpoes') { const dep = k === 'galpoes' ? 32 : 22; fill(0, X0, X1, dep); fill(2, X0, X1, dep); if (k === 'quadra') { fill(3, Z0 + dep, Z1 - dep, 20); fill(1, Z0 + dep, Z1 - dep, 20); } }
      else if (k === 'praca') {
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; b.cx = cx; b.cz = cz; this.poi('praca' + i + j, 'encontro', i === -1 ? 'Praça da Matriz — Encontro' : 'Praça', cx, z1 - 9, 9);
        if (i === -1) { b.church = { x: cx, z: z0 + 18 }; this.addBox(cx, z0 + 18, 7, 12, 0, 12, 'igreja'); }
        this.addBox(cx, cz + 6, 3.4, 3.4, 0, 1.2, 'coreto');
        for (let q = 0; q < 16; q++) { const a = q / 16 * Math.PI * 2, rr = 26 + R() * 6; const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr * 0.95; if (b.church && z < z0 + 34 && Math.abs(x - cx) < 12) continue; if (z > z1 - 16 && Math.abs(x - cx) < 14) continue; this.tree(x, z, R() < 0.35 ? 'palm' : 'broad', 0.8 + R() * 0.5); }
      } else if (k === 'campo') { b.cx = (x0 + x1) / 2; b.cz = (z0 + z1) / 2; for (const s of [-1, 1]) this.addBox(b.cx, b.cz + s * 30, 3.2, 0.15, 0, 2.4, 'gol'); }
      else { // equipamentos: ocupam a frente norte (−z); fundos com lotes comuns
        fill(2, X0, X1, 22);
        const cx = (x0 + x1) / 2; b.cx = cx; b.fz = Z0;
        if (k === 'posto') { b.canopy = { x: cx - 6, z: Z0 + 17 }; this.addBox(cx + 22, Z0 + 26, 9, 6, 0, 4, 'conveniencia'); for (const px of [-14, -6, 2]) this.addBox(cx + px, Z0 + 17, 0.6, 1.6, 0, 2, 'bomba'); this.poi('posto' + i + j, 'posto', 'Posto Estrela', cx - 10, Z0 + 17, 9); }
        else { const nm = { oficina: 'Oficina do Zé', loja: 'Moto Center — Concessionária', garagem: 'Sua Garagem' }[k]; const w = k === 'garagem' ? 9 : 17, d = 10; b.shop = { x: cx, z: Z0 + 12 + d, w, d }; this.addBox(cx, Z0 + 12 + d + 1.2, w, d - 1.2, 0, 7, k); this.poi(k + i + j, k, nm, cx, Z0 + 6, 6); }
      }
    }
    // postes, árvores, carros estacionados
    const R = rng(4242);
    for (let ax = 0; ax < 2; ax++) for (let i = -N; i <= N; i++) for (let j = -N; j < N; j++) {
      const hw = ax ? hwZ(i) : hwX(i), av = isAv(ax ? 'z' : 'x', i), line = [], P = (off, t) => (ax ? [t, i * B + off] : [i * B + off, t]); const side = i % 2 ? 1 : -1;
      for (let q = 0; q < 3; q++) { const t = j * B + 16 + q * 29, [x, z] = P(side * (hw + 0.55), t); line.push({ x, z, dx: ax ? 0 : -side, dz: ax ? -side : 0, tr: R() < 0.18 }); }
      this.poles.push({ pts: line, ax, side }); for (const p of line) { this.addBox(p.x, p.z, 0.14, 0.14, 0, 8, 'poste'); this.lamps.push({ x: p.x + p.dx * 2.2, z: p.z + p.dz * 2.2, h: 7.6 }); }
      for (let q = 0; q < 4; q++) { if (R() < (av ? 0.25 : 0.42)) continue; const t = j * B + 24 + q * 14.5, [x, z] = P(-side * (hw + 0.8), t); this.tree(x, z, av && R() < 0.5 ? 'palm' : R() < 0.75 ? 'broad' : 'bush', 0.55 + R() * 0.35, true); }
      if (av) for (let q = 0; q < 5; q++) { const [x, z] = P(0, j * B + 20 + q * 12.5); this.tree(x, z, 'palm', 0.8 + R() * 0.3, true); }
      if (!av && hw > 4) for (let q = 0; q < 3; q++) if (R() < 0.4) { const t = j * B + 20 + q * 20 + R() * 6, [x, z] = P(side * (hw - 1.05), t); const rot = ax ? Math.PI / 2 : 0; this.props.push({ k: 'carro', x, z, rot: rot + (R() < 0.5 ? Math.PI : 0), v: Math.floor(R() * 4), c: Math.floor(R() * 9) }); this.addBox(x, z, 0.85, 2.05, rot, 1.5, 'carro'); }
      if (R() < 0.5) { const [x, z] = P(side * (hw + 1.7), j * B + 30 + R() * 30); this.props.push({ k: ['orelhao', 'lixeira', 'ponto', 'hidrante'][Math.floor(R() * 4)], x, z, rot: ax ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2) }); }
    }
    this.poi('spawn', 'spawn', 'Início', B + hwX(1) + 38, B + 0, 3);
  }
  lotColl(o) { const g = lotGeom(o); this.addBox(g.bx, g.bz, g.hx, g.hz, 0, o.fl * 3 + 1, 'predio'); if (g.wall) { const h = g.wallSeg; this.addBox(h[0], h[1], h[2], h[3], 0, 2.2, 'muro'); } }
  tree(x, z, t, s, col = true) { this.trees.push({ x, z, t, s, r: (x * 7.3 + z * 3.1) % 6.28 }); if (col && t !== 'bush') this.addBox(x, z, 0.18 * s + 0.05, 0.18 * s + 0.05, 0, 5, 'arvore'); }

  // ---- comunidade ----
  buildFavela() {
    const R = rng(777), put = [];
    const ok = (x, z, r) => { for (const p of put) if (Math.hypot(p.x - x, p.z - z) < (p.r + r) * 0.86) return false; return true; };
    const add = (x, z, rot, w, d) => { const r = Math.hypot(w, d) / 2; if (!ok(x, z, r)) return; const near = this.roadClear(x, z, rot, w, d); if (!near) return; const o = { x, z, rot, w, d, r, fl: 1 + Math.floor(R() * R() * 4.4), seed: Math.floor(R() * 1e9), raw: R() < 0.58, col: WALLC[Math.floor(R() * WALLC.length)], shop: R() < 0.12 ? Math.floor(R() * SHOPS.length) : -1 }; put.push(o); this.favHouses.push(o); this.addBox(x, z, w / 2, d / 2, rot, o.fl * 2.8 + 4, 'casa'); };
    for (const r of ROADS) if (r.type === 'favela' || r.type === 'beco') for (let s = 4; s < r.len - 4; s += 6.6) for (const side of [-1, 1]) { const p = this.along(r, s), w = 5.4 + R() * 2.4, d = 6 + R() * 3, off = r.hw + 0.7 + d / 2; add(p.x - p.dz * side * off, p.z + p.dx * side * off, Math.atan2(p.dz * side, -p.dx * side), w, d); }
    for (let q = 0; q < 1500; q++) { const a = R() * 6.283, d = Math.sqrt(R()) * 185, x = FAV.x + Math.cos(a) * d * 1.05, z = FAV.z + Math.sin(a) * d; if (x > -CITY - 14 || z > -20) continue; add(x, z, Math.floor(R() * 4) * Math.PI / 2 + (R() - 0.5) * 0.3, 5 + R() * 3, 5.5 + R() * 3); }
    for (const r of ROADS) if (r.type === 'favela') for (let s = 12; s < r.len; s += 30) { const p = this.along(r, s), x = p.x - p.dz * (r.hw + 0.35), z = p.z + p.dx * (r.hw + 0.35); this.decor.push({ k: 'posteSimples', x, z, dx: p.dz, dz: -p.dx }); this.addBox(x, z, 0.12, 0.12, 0, 7, 'poste'); this.lamps.push({ x: x + p.dz * 1.6, z: z - p.dx * 1.6, h: 6.4 }); }
    this.poi('mirante', 'encontro', 'Mirante do Cruzeiro', -845, -385, 7);
  }
  roadClear(x, z, rot, w, d) { const c = Math.cos(rot), s = Math.sin(rot); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [1, 0], [-1, 0], [0, 0]]) { const lx = u * w / 2, lz = v * d / 2; if (this.roadAt(x + lx * c + lz * s, z - lx * s + lz * c, 0.35)) return false; } return true; }
  along(r, s) { s = r.closed ? ((s % r.len) + r.len) % r.len : Math.max(0, Math.min(r.len - 0.01, s)); let lo = 0, hi = r.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.cum[m] <= s) lo = m; else hi = m; } const a = r.pts[lo], b = r.pts[lo + 1], l = r.cum[lo + 1] - r.cum[lo], t = (s - r.cum[lo]) / l; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; }

  // ---- pista fechada ----
  buildTrack() {
    const { x0, x1, z0, z1 } = TRACK, cx = (x0 + x1) / 2, w = 0.45;
    this.addBox(x0, (z0 + z1) / 2, w, (z1 - z0) / 2, 0, 1.2, 'pneus'); this.addBox(x1, (z0 + z1) / 2, w, (z1 - z0) / 2, 0, 1.2, 'pneus'); this.addBox(cx, z0, (x1 - x0) / 2, w, 0, 1.2, 'pneus');
    this.addBox((x0 + cx - 9) / 2, z1, (cx - 9 - x0) / 2, w, 0, 1.2, 'pneus'); this.addBox((x1 + cx + 9) / 2, z1, (x1 - cx - 9) / 2, w, 0, 1.2, 'pneus');
    this.poi('arena', 'arena', 'Arena do Grau', cx, z1 - 16, 9); this.stands = [{ x: x0 - 9, z: -300, rot: Math.PI / 2 }, { x: x0 - 9, z: -400, rot: Math.PI / 2 }];
    for (const s of this.stands) this.addBox(s.x, s.z, 5, 22, 0, 5, 'arquibancada');
    for (let z = z1 - 30; z > z0; z -= 70) for (const x of [x0 - 2, x1 + 2]) { this.lamps.push({ x: x + (x < cx ? 6 : -6), z, h: 13 }); this.decor.push({ k: 'refletor', x, z, dx: x < cx ? 1 : -1, dz: 0 }); }
    this.ramps = [{ x: 905, z: -230, h: 0.9, l: 3.2, w: 2 }, { x: 905, z: -330, h: 1.35, l: 4, w: 2.2 }, { x: 905, z: -450, h: 1.8, l: 5, w: 2.4 }];
    this.cones = []; for (let i = 0; i < 12; i++) this.cones.push({ x: 878 + (i % 2 ? 1.6 : -1.6), z: -200 - i * 14 });
  }
  // ---- zona rural ----
  buildRural() {
    const R = rng(99);
    for (let q = 0; q < 6800; q++) {
      const x = (R() * 2 - 1) * 1480, z = (R() * 2 - 1) * 1080; if (Math.abs(x) < CITY + 16 && Math.abs(z) < CITY + 16) continue; if (x > TRACK.x0 - 22 && x < TRACK.x1 + 8 && z > TRACK.z0 - 8 && z < TRACK.z1 + 8) continue;
      if (Math.hypot(x - FAV.x, z - FAV.z) < 200 && R() < 0.85) continue; const n = noise(x * 0.009 + 5, z * 0.009); if (n < 0.45 && R() < 0.82) continue; if (this.roadAt(x, z, 3.2)) continue; if (this.collide(x, z, 1.5)) continue;
      const euc = x < -560 && z > 150 && z < 520; this.tree(x, z, euc ? 'euc' : R() < 0.22 ? 'bush' : R() < 0.12 ? 'palm' : 'broad', 0.8 + R() * 0.8, true);
    }
    for (const [x, z, rot] of [[470, 575, 0.3], [760, 560, -0.4], [980, 460, 2.2], [650, 420, 1], [-420, 590, 0.4], [-720, 690, 3], [-900, 520, 1.4], [1010, 230, -1.2], [600, -300, 0], [400, -690, 0.2], [-420, -680, 0.1]]) { if (this.roadAt(x, z, 9)) continue; this.decor.push({ k: 'sitio', x, z, rot }); this.addBox(x, z, 6, 4.5, rot, 4, 'casa'); }
    for (let q = 0; q < 46; q++) { const h = [[560, 520], [900, 520], [1000, 200], [-500, 580], [-850, 450]][q % 5], x = h[0] + (R() - 0.5) * 110, z = h[1] + (R() - 0.5) * 90; if (this.inCity(x - 6, z) || this.inCity(x, z - 6) || this.inCity(x + 6, z) || this.roadAt(x, z, 4) || this.collide(x, z, 2)) continue; this.decor.push({ k: 'vaca', x, z, rot: R() * 6.28, v: q % 3 }); this.addBox(x, z, 0.5, 0.9, 0, 1.4, 'vaca'); }
    for (const r of ROADS) if (r.type === 'terra') for (const side of [-1, 1]) { let run = []; for (let s = 6; s < r.len - 6; s += 5) { const p = this.along(r, s), x = p.x - p.dz * side * (r.hw + 3), z = p.z + p.dx * side * (r.hw + 3); if (this.roadAt(x, z, 1.5) || noise(s * 0.01, side * 9 + r.len) < 0.3) { if (run.length > 1) this.fences.push(run); run = []; } else run.push([x, z]); } if (run.length > 1) this.fences.push(run); }
    const anel = ROADS[0]; for (let s = 0; s < anel.len; s += 46) { const p = this.along(anel, s); this.lamps.push({ x: p.x, z: p.z, h: 9.5 }); this.decor.push({ k: 'posteDuplo', x: p.x, z: p.z, dx: -p.dz, dz: p.dx }); this.addBox(p.x, p.z, 0.15, 0.15, 0, 9, 'poste'); }
    for (let s = 200; s < anel.len; s += 620) { const p = this.along(anel, s); this.decor.push({ k: 'placaRod', x: p.x - p.dz * 13.4, z: p.z + p.dx * 13.4, dx: p.dx, dz: p.dz, n: Math.floor(s / 620) % 4 }); }
    for (const r of ROADS) if (r.type === 'avenida') for (let s = 20; s < r.len - 10; s += 34) { const p = this.along(r, s); for (const e of [1]) { const x = p.x - p.dz * (r.hw + 0.8) * e, z = p.z + p.dx * (r.hw + 0.8) * e; this.decor.push({ k: 'posteSimples', x, z, dx: p.dz, dz: -p.dx }); this.addBox(x, z, 0.12, 0.12, 0, 7, 'poste'); this.lamps.push({ x: x + p.dz * 1.6, z: z - p.dx * 1.6, h: 6.4 }); } }
  }
  // ---- buracos, lombadas e rampas ----
  buildFeatures() {
    const R = rng(31337); this.features = []; const add = (o, r) => { this.features.push(o); this.feat.add(o, o.x - r, o.z - r, o.x + r, o.z + r); };
    for (let ax = 0; ax < 2; ax++) for (let i = -N; i <= N; i++) { const av = isAv(ax ? 'z' : 'x', i), hw = ax ? hwZ(i) : hwX(i); for (let j = -N; j < N; j++) {
      const n = av ? (R() < 0.35 ? 1 : 0) : Math.floor(R() * 2.7); for (let q = 0; q < n; q++) { const t = j * B + 14 + R() * 62, o = (R() * 2 - 1) * (hw - 0.9); if (av && Math.abs(o) < 1.6) continue; const r = 0.32 + R() * 0.4; add({ k: 'buraco', x: ax ? t : i * B + o, z: ax ? i * B + o : t, r, d: 0.03 + R() * 0.045, seed: R() }, r); }
      if (!av && R() < 0.3) add({ k: 'lombada', x: ax ? j * B + 45 : i * B, z: ax ? i * B : j * B + 45, c: ax ? 1 : 0, s: ax ? 0 : 1, l: 1.1, w: hw - 0.1, h: 0.085 }, hw + 1);
    } }
    for (const r of ROADS) if (r.type === 'favela') { for (let s = 40; s < r.len - 20; s += 85) { const p = this.along(r, s); add({ k: 'lombada', x: p.x, z: p.z, c: p.dx, s: p.dz, l: 1, w: r.hw - 0.1, h: 0.08 }, r.hw + 1); } }
    for (const r of ROADS) if (r.type === 'terra' || r.type === 'favela') for (let s = 10; s < r.len; s += 11) if (R() < 0.6) { const p = this.along(r, s), o = (R() * 2 - 1) * (r.hw - 0.8), rr = 0.35 + R() * 0.5; add({ k: 'buraco', x: p.x - p.dz * o, z: p.z + p.dx * o, r: rr, d: 0.03 + R() * 0.05, seed: R(), dirt: r.type === 'terra' }, rr); }
    for (const p of this.ramps) add({ k: 'rampa', x: p.x, z: p.z, c: 0, s: -1, l: p.l, w: p.w, h: p.h }, Math.max(p.l, p.w) + 0.5);
  }
}
// geometria do lote: recuo do muro e caixa do prédio (compartilhada por colisão e malha)
export function lotGeom(o) {
  const wall = o.t === 'casa' || (o.t === 'sobrado' && o.R % 3), set = wall ? 4.2 : o.t === 'predio' ? 1.5 : 0, side = o.t === 'predio' ? 1.2 : 0.15, back = o.t === 'galpao' ? 1 : 5;
  const hw = o.w / 2 - side, hd = (o.d - set - back) / 2, off = (set - back) / 2; // desloc. para o fundo
  const [nx, nz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][o.f]; // normal da frente
  const bx = o.x - nx * off, bz = o.z - nz * off, v = o.f % 2;
  const wx = o.x + nx * (o.d / 2 - 0.1), wz = o.z + nz * (o.d / 2 - 0.1);
  return { bx, bz, hx: v ? hd : hw, hz: v ? hw : hd, nx, nz, wall, hw, hd, wallSeg: [wx, wz, v ? 0.1 : o.w / 2 - 0.05, v ? o.w / 2 - 0.05 : 0.1] };
}
