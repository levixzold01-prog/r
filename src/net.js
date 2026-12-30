// Cliente multiplayer: envia estado a 15 Hz e interpola os outros pilotos com 130 ms de atraso.
import { Moto, STYLES } from './moto.js';
import { lerp } from './physics.js';
const la = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };
export class Net {
  constructor(G) { this.G = G; this.peers = new Map(); this.ws = null; this.t = 0; this.state = 'off'; }
  connect(url, info) {
    this.close(); this.state = 'conectando'; return new Promise((ok, no) => { let ws; try { ws = new WebSocket(url); } catch (e) { this.state = 'off'; no(e); return; } this.ws = ws; const to = setTimeout(() => { ws.close(); no(new Error('tempo esgotado')); }, 6000); ws.onopen = () => ws.send(JSON.stringify({ t: 'entra', ...info })); ws.onerror = () => { clearTimeout(to); no(new Error('sem servidor')); }; ws.onclose = () => { clearTimeout(to); if (this.ws === ws) { this.clear(); this.state = 'off'; this.onState && this.onState('off'); } no(new Error('conexão encerrada')); };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'ola') { clearTimeout(to); this.id = m.id; this.sala = m.sala; this.state = 'on'; m.todos.forEach((p) => this.add(p)); ok(m); } else if (m.t === 'cheia') { no(new Error('sala cheia')); ws.close(); } else if (m.t === 'novo') { if (m.p.id === this.id) return; this.add(m.p); this.onMsg && this.onMsg(null, m.p.nome + ' entrou na sala'); } else if (m.t === 'sai') { const p = this.peers.get(m.id); if (p) { this.onMsg && this.onMsg(null, p.info.nome + ' saiu'); this.drop(m.id); } } else if (m.t === 'e') { const p = this.peers.get(m.id); if (p) { p.buf.push([performance.now(), m.s]); if (p.buf.length > 20) p.buf.shift(); } } else if (m.t === 'chat') this.onMsg && this.onMsg(m.nome, m.x); }; });
  }
  add(i) { this.drop(i.id); const o = new Moto(this.G.scene, this.G.world, i.moto, i.custom, i.pers); o.g.visible = false; o.light = true; this.peers.set(i.id, { info: i, m: o, buf: [], eng: null }); }
  drop(id) { const p = this.peers.get(id); if (!p) return; p.eng && p.eng.stop(); p.m.dispose(); this.peers.delete(id); }
  clear() { for (const id of [...this.peers.keys()]) this.drop(id); }
  close() { const w = this.ws; this.ws = null; if (w) w.close(); this.clear(); this.state = 'off'; }
  chat(x) { if (this.state === 'on') this.ws.send(JSON.stringify({ t: 'chat', x })); }
  refresh(info) { if (this.state === 'on') { this.clear(); this.ws.send(JSON.stringify({ t: 'entra', sala: this.sala, ...info })); } }
  update(dt, me) {
    if (this.state !== 'on') return; this.t -= dt; if (this.t <= 0 && this.ws.readyState === 1) { this.t = 1 / 15; const p = me.ph, r = (v) => Math.round((v || 0) * 1000) / 1000; this.ws.send(JSON.stringify({ t: 'e', s: [p.x, p.y, p.z, p.yaw, p.pitch, p.lean, p.steerAngle, p.v, p.compF, p.compR, p.rpm, p.gear, p.bodyX, p.stand, STYLES.findIndex((s) => s[0] === me.style), me.down ? 1 : 0, p.thrOut || 0, p.NF > 0 ? 1 : 0, p.slide].map(r) })); }
    const now = performance.now() - 130; for (const q of this.peers.values()) { const b = q.buf; if (!b.length) continue; let i = b.length - 1; while (i > 0 && b[i][0] > now) i--; const A = b[i], B = b[Math.min(i + 1, b.length - 1)], t = B === A ? 0 : Math.min(1.2, (now - A[0]) / (B[0] - A[0])), a = A[1], c = B[1], m = q.m, p = m.ph, L = (k) => lerp(a[k], c[k], t); m.g.visible = true; p.x = L(0); p.y = L(1); p.z = L(2); p.yaw = la(a[3], c[3], t); p.pitch = L(4); p.lean = c[15] ? 1.35 : L(5); p.steerAngle = L(6); p.v = L(7); p.compF = L(8); p.compR = L(9); p.pw = L(10) / 9.549; p.gear = c[11]; p.bodyX = L(12); p.stand = L(13); m.style = (STYLES[c[14]] || STYLES[0])[0]; p.NF = c[17] ? 500 : 0; p.NR = 900; p.gR = undefined; p.wheelieT = c[17] ? 0 : 1; p.slide = c[18] || 0; p.thrOut = c[16]; p.rotR += p.v / m.spec.Rr * dt; if (c[17]) p.rotF += p.v / m.spec.Rf * dt; m.sync(dt); const A2 = this.G.audio; if (A2.ctx) { q.eng ||= A2.engine(m.spec, m.custom.exhaust, true); q.eng.set(p.rpm, p.thrOut, true, m.wpos); } }
  }
}
