// Entrada: teclado, toque (layout editável) e controle Bluetooth/USB, todos remapeáveis.
export const ACTIONS = [
  ['acelerar', 'Acelerar', 'KeyW', 7], ['freioD', 'Freio dianteiro', 'KeyS', 6], ['freioT', 'Freio traseiro', 'Space', 0], ['embreagem', 'Embreagem', 'KeyC', 1], ['esquerda', 'Virar à esquerda', 'KeyA', -1], ['direita', 'Virar à direita', 'KeyD', -1],
  ['grau', 'GRAU (segurar)', 'ShiftLeft', 2], ['corpoTras', 'Corpo para trás', 'ArrowDown', -1], ['corpoFrente', 'Corpo para frente', 'ArrowUp', -1], ['molejo', 'Molejo', 'KeyX', 10], ['marchaMais', 'Subir marcha', 'KeyE', 5], ['marchaMenos', 'Reduzir marcha', 'KeyQ', 4],
  ['estilo', 'Trocar estilo do grau', 'KeyG', 13], ['giro', 'Cortar giro (parado/embreado)', 'KeyB', -1], ['buzina', 'Buzina', 'KeyH', 11], ['farol', 'Farol', 'KeyL', 14], ['partida', 'Ligar motor', 'KeyI', -1], ['camera', 'Trocar câmera', 'KeyV', 3], ['interagir', 'Interagir / montar', 'KeyF', 15], ['resgatar', 'Resgatar moto', 'KeyR', 12], ['mapa', 'Mapa', 'KeyM', 8], ['foto', 'Modo fotografia', 'KeyP', -1], ['pausa', 'Pausar', 'Escape', 9],
];
const PULSE = new Set(['marchaMais', 'marchaMenos', 'estilo', 'farol', 'partida', 'camera', 'interagir', 'resgatar', 'mapa', 'foto', 'pausa']);
export const PADNAMES = ['A / ✕', 'B / ○', 'X / □', 'Y / △', 'LB / L1', 'RB / R1', 'LT / L2', 'RT / R2', 'Voltar', 'Start', 'L3', 'R3', '↑', '↓', '←', '→'];
export const TOUCH = { // posição em % da tela (centro) e tamanho em px
  volante: [12, 82, 146], acelerar: [93, 80, 68], freioD: [84, 87, 56], freioT: [76, 90, 50], grau: [86, 63, 62], molejo: [77, 71, 44], marchaMais: [95, 45, 42], marchaMenos: [95, 59, 42], embreagem: [5, 57, 44], buzina: [5, 42, 42], camera: [77, 8, 40], estilo: [86, 44, 42], interagir: [68, 90, 44], farol: [83, 8, 40], corpoTras: [26, 90, 42], corpoFrente: [26, 75, 42], resgatar: [71, 8, 40], pausa: [95, 8, 40],
};
export const TICON = { acelerar: 'GÁS', freioD: 'FREIO D', freioT: 'FREIO T', grau: 'GRAU', molejo: 'MOLA', marchaMais: '▲', marchaMenos: '▼', embreagem: 'EMB', buzina: 'BI BI', camera: 'CÂM', estilo: 'ESTILO', interagir: 'USAR', farol: 'FAROL', corpoTras: 'TRÁS', corpoFrente: 'FRENTE', resgatar: 'VOLTAR', pausa: 'II' };
export class Input {
  constructor(settings) {
    this.s = settings; this.keys = new Set(); this.pulse = new Set(); this.t = {}; this.steerT = 0; this.steerK = 0; this.look = { x: 0, y: 0 }; this.capture = null; this.pad = null; this.prev = []; this.touch = false; this.enabled = true; this.wheel = 0;
    addEventListener('keydown', (e) => { if (this.capture) { e.preventDefault(); if (this.capture.kind === 'key') { const c = this.capture; this.capture = null; c.cb(e.code === 'Escape' && c.id !== 'pausa' ? null : e.code); } return; } if (e.target.closest && e.target.closest('input,select,textarea')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && this.enabled) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); for (const [id] of ACTIONS) if (PULSE.has(id) && this.key(id) === e.code) this.pulse.add(id); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.t = {}; this.steerT = 0; });
    addEventListener('gamepadconnected', (e) => this.onPad && this.onPad(e.gamepad.id)); this.touchUI();
  }
  key(id) { return this.s.keys[id] || ACTIONS.find((a) => a[0] === id)[2]; }
  btn(id) { return this.s.pad[id] ?? ACTIONS.find((a) => a[0] === id)[3]; }
  hit(id) { const h = this.pulse.has(id); this.pulse.delete(id); return h; }
  poll(dt) {
    const p = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find((g) => g && g.connected); this.pad = p; if (p) { p.buttons.forEach((b, i) => { const on = b.pressed; if (on && !this.prev[i]) { if (this.capture && this.capture.kind === 'pad') { const c = this.capture; this.capture = null; c.cb(i); } else for (const [id] of ACTIONS) if (PULSE.has(id) && this.btn(id) === i) this.pulse.add(id); } this.prev[i] = on; }); }
    const dz = (v) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88); const a = (this.ax = { lx: 0, ly: 0, rx: 0, ry: 0 }); if (p) { a.lx = dz(p.axes[0] || 0); a.ly = dz(p.axes[1] || 0); a.rx = dz(p.axes[2] || 0); a.ry = dz(p.axes[3] || 0); this.look.x += a.rx * dt * 2.6; this.look.y += a.ry * dt * 1.8; }
    const st = (this.keys.has(this.key('direita')) ? 1 : 0) - (this.keys.has(this.key('esquerda')) ? 1 : 0); this.steerK += (st - this.steerK) * Math.min(1, dt * (st ? 7 : 11));
  }
  val(id) { const b = this.btn(id), g = this.pad && b >= 0 && this.pad.buttons[b] ? this.pad.buttons[b].value || (this.pad.buttons[b].pressed ? 1 : 0) : 0; return Math.max(this.keys.has(this.key(id)) ? 1 : 0, g, this.t[id] || 0); }
  steer() { const k = this.steerK, g = this.ax?.lx || 0, t = this.steerT; const m = Math.abs(g) > Math.abs(k) ? g : k; const v = Math.abs(t) > Math.abs(m) ? t : m; return Math.sign(v) * Math.abs(v) ** 1.25; }
  body() { return this.val('corpoTras') - this.val('corpoFrente') + (Math.abs(this.ax?.ly || 0) > 0.25 ? this.ax.ly : 0); }
  // ---------- toque ----------
  touchUI() {
    const root = (this.root = document.getElementById('touch')); if (!root) return; root.textContent = ''; this.el = {}; for (const id in TOUCH) { const b = document.createElement('div'); b.className = 'tb ' + (id === 'volante' ? 'vol' : '') + (id === 'grau' ? ' gr' : '') + (id === 'acelerar' ? ' ac' : ''); b.dataset.id = id; if (id === 'volante') b.innerHTML = '<i></i><span>direção</span>'; else b.textContent = TICON[id]; root.append(b); this.el[id] = b; this.bindTouch(b, id); } this.layout();
    const on = () => { if (!this.touch) { this.touch = true; document.body.classList.add('touch'); } }; addEventListener('touchstart', on, { passive: true }); addEventListener('resize', () => this.layout()); if (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches) on();
  }
  layout() { for (const id in this.el) { const [x, y, s] = this.s.touch[id] || TOUCH[id], b = this.el[id], k = (this.s.touchScale || 1) * Math.min(1, Math.max(0.8, Math.max(innerWidth, innerHeight) / 700)); b.style.left = x + '%'; b.style.top = y + '%'; b.style.width = s * k + 'px'; b.style.height = (id === 'volante' ? s * 0.5 : s) * k + 'px'; } this.root.style.opacity = this.s.touchAlpha ?? 0.75; }
  bindTouch(b, id) {
    let pid = null, sx, sy; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); pid = e.pointerId; try { b.setPointerCapture(pid); } catch { /* ponteiro já solto */ } sx = e.clientX; sy = e.clientY; if (this.edit) { this.sel = id; b.classList.add('sel'); return; } b.classList.add('on'); if (id === 'volante') mv(e); else { this.t[id] = 1; if (PULSE.has(id)) this.pulse.add(id); } });
    const mv = (e) => { if (e.pointerId !== pid) return; if (this.edit) { const p = (this.s.touch[id] = (this.s.touch[id] || TOUCH[id]).slice()); p[0] = Math.min(97, Math.max(3, (e.clientX / innerWidth) * 100)); p[1] = Math.min(95, Math.max(5, (e.clientY / innerHeight) * 100)); this.layout(); return; } if (id === 'volante') { const r = b.getBoundingClientRect(), v = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width * 0.42))); this.steerT = v; b.firstChild.style.transform = `translateX(${v * r.width * 0.36}px)`; } else if (id === 'acelerar') { const r = b.getBoundingClientRect(); this.t[id] = Math.max(0.25, Math.min(1, 1 - (e.clientY - r.top - r.height * 0.5) / (r.height * 1.1))); } };
    b.addEventListener('pointermove', mv); const up = (e) => { if (e.pointerId !== pid) return; pid = null; b.classList.remove('on', 'sel'); if (id === 'volante') { this.steerT = 0; b.firstChild.style.transform = ''; } else this.t[id] = 0; if (this.edit) this.onEdit && this.onEdit(); void sx; void sy; }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  }
}
