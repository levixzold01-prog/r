// Servidor do jogo: arquivos estáticos + salas multiplayer por WebSocket.
import http from 'node:http'; import { readFile, stat } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import os from 'node:os';
const ROOT = path.dirname(fileURLToPath(import.meta.url)), PORT = +(process.env.PORT || 8080);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const PUBLIC = /^\/(index\.html|css\/|src\/|vendor\/)/;
const server = http.createServer(async (q, r) => {
  let p; try { p = path.posix.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { r.writeHead(400).end(); return; } if (p === '/') p = '/index.html'; if (!PUBLIC.test(p)) { r.writeHead(404).end('404'); return; }
  try { const f = path.join(ROOT, p); if (!(await stat(f)).isFile()) throw 0; r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(await readFile(f)); } catch { r.writeHead(404).end('404'); }
});
let WebSocketServer; try { ({ WebSocketServer } = await import('ws')); } catch { console.warn('Pacote "ws" ausente: rode "npm install" para habilitar o multiplayer.'); }
if (WebSocketServer) {
  const rooms = new Map(), MAX = 16; let ids = 1; const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 }); const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
  const cast = (room, m, not) => { const s = JSON.stringify(m); for (const c of room.values()) if (c !== not && c.readyState === 1 && c.bufferedAmount < 65536) c.send(s); };
  wss.on('connection', (c) => {
    c.id = ids++; c.tok = 60; c.last = Date.now(); c.alive = true; c.on('pong', () => (c.alive = true)); c.on('error', () => {});
    const leave = () => { if (!c.room) return; const R = rooms.get(c.room); if (R) { R.delete(c.id); cast(R, { t: 'sai', id: c.id }); if (!R.size) rooms.delete(c.room); } c.room = null; };
    c.on('message', (d) => {
      const now = Date.now(); c.tok = Math.min(60, c.tok + (now - c.last) * 0.04); c.last = now; if (--c.tok < 0) return; let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return;
      if (m.t === 'entra') { leave(); const k = clean(m.sala, 20).toUpperCase() || 'GERAL', R = rooms.get(k) || new Map(); if (R.size >= MAX) { c.send(JSON.stringify({ t: 'cheia' })); return; } rooms.set(k, R); c.room = k; c.info = { id: c.id, nome: clean(m.nome, 16) || 'Piloto', moto: clean(m.moto, 20), pers: clean(m.pers, 16), custom: m.custom && typeof m.custom === 'object' && JSON.stringify(m.custom).length < 1500 ? m.custom : null }; R.set(c.id, c); c.send(JSON.stringify({ t: 'ola', id: c.id, sala: k, todos: [...R.values()].filter((o) => o !== c).map((o) => o.info) })); cast(R, { t: 'novo', p: c.info }, c); return; }
      const R = c.room && rooms.get(c.room); if (!R) return; if (m.t === 'e' && Array.isArray(m.s) && m.s.length <= 24 && m.s.every((v) => typeof v === 'number' && Number.isFinite(v))) cast(R, { t: 'e', id: c.id, s: m.s }, c); else if (m.t === 'chat') { const x = clean(m.x, 120).trim(); if (x) cast(R, { t: 'chat', id: c.id, nome: c.info.nome, x }); }
    }); c.on('close', leave);
  });
  setInterval(() => { for (const c of wss.clients) { if (!c.alive) { c.terminate(); continue; } c.alive = false; c.ping(); } }, 20000).unref();
}
server.listen(PORT, () => { console.log(`GRAU BRASIL rodando em http://localhost:${PORT}`); for (const a of Object.values(os.networkInterfaces()).flat()) if (a && a.family === 'IPv4' && !a.internal) console.log(`  na rede local (celular): http://${a.address}:${PORT}`); });
