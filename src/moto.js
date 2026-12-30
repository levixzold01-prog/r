// Moto completa: física + modelo + piloto, com queda (moto tombando e ragdoll) e sincronização visual.
import * as THREE from 'three';
import { BikePhysics, blankInput, clamp, lerp } from './physics.js';
import { buildBike } from './bikeModel.js';
import { Rider, CHARS } from './rider.js';
import { bikeById, DEFAULT_CUSTOM } from './bikes.js';
export const STYLES = [['sentado', 'Clássico'], ['empe', 'Em pé no pedal'], ['umamao', 'Uma mão'], ['pernas', 'Pernas soltas'], ['chao', 'Mão no chão']];
export class Moto {
  constructor(scene, world, bikeId, custom, charId, opt = {}) {
    this.scene = scene; this.world = world; this.opt = opt; this.spec = bikeById(bikeId); this.custom = { ...DEFAULT_CUSTOM(this.spec), ...(custom || {}) }; this.inp = blankInput(); this.style = 'sentado';
    this.ph = new BikePhysics(this.spec, world, this.custom); this.model = buildBike(this.spec, this.custom, opt); const g = (this.g = new THREE.Group()); this.roll = new THREE.Group(); this.pit = new THREE.Group(); g.add(this.roll); this.roll.add(this.pit); this.pit.add(this.model.root); scene.add(g);
    this.setChar(charId || CHARS[0].id); this.riding = true; this.down = null; this.light = false; this.dashT = 0; this.wpos = new THREE.Vector3(); this.wvel = new THREE.Vector3(); this.sync(0.016);
  }
  setChar(id) { if (this.rider) { this.rider.root.removeFromParent(); this.rider.dispose(); } this.char = CHARS.find((c) => c.id === id) || CHARS[0]; this.rider = new Rider(this.char); this.model.root.add(this.rider.root); this.rider.root.visible = this.riding !== false; }
  setCustom(c) { this.custom = { ...DEFAULT_CUSTOM(this.spec), ...c }; this.rider.root.removeFromParent(); this.model.root.removeFromParent(); this.model.dispose(); this.model = buildBike(this.spec, this.custom, this.opt); this.pit.add(this.model.root); this.model.root.add(this.rider.root); this.ph.setSpec(this.spec, this.custom); this.sync(0.016); }
  place(x, z, yaw) { this.recover(); this.ph.reset(x, z, yaw); this.sync(0.016); }
  setRiding(v) { this.riding = v; this.rider.root.visible = v; }
  update(dt) {
    if (this.down) this.tumble(dt); else { this.ph.step(dt, this.inp); if (this.ph.crashed) this.fall(); }
    this.sync(dt);
  }
  sync(dt) {
    const p = this.ph, w = this.world; if (!this.down) {
      const gr = w.ground(p.x, p.z), sl = Math.cos(p.yaw), cl = -Math.sin(p.yaw); // inclinação lateral do terreno quase não gira a moto (piloto compensa)
      void sl; void cl; const ref = p.NF > 0 || p.NR <= 0 ? gr : p.gR ?? gr; this.ref = lerp(this.ref ?? ref, ref, Math.min(1, dt * 14)); if (Math.abs(this.ref - ref) > 1) this.ref = ref;
      this.g.position.set(p.x, this.ref, p.z); this.g.rotation.y = p.yaw - p.slide; const park = this.riding ? 0 : -0.17; this.roll.rotation.z = p.lean + park; this.pit.position.y = p.y - this.ref; this.pit.rotation.x = -p.pitch; this.model.root.position.set(0, -p.h - p.rideH * 0, -p.b);
      // no grau, o conjunto gira em torno do contato traseiro ao inclinar
      this.model.pose({ steer: this.riding ? p.steerAngle : -0.45, compF: p.compF, compR: p.compR, sagF: p.sagF, sagR: p.sagR, rotF: p.rotF, rotR: p.rotR });
    }
    const o = this.wpos.clone(); this.g.updateMatrixWorld(true); this.model.root.getWorldPosition(this.wpos); if (dt > 0) this.wvel.copy(this.wpos).sub(o).divideScalar(Math.max(dt, 1e-3));
    if (this.riding && !this.down) this.rider.ride(this.model, p, Math.min(dt, 0.05), this.style, this.look || 0);
    this.model.lights(this.light, this.inp.brakeF > 0.1 || this.inp.brakeR > 0.1);
  }
  fall() {
    const p = this.ph, v = new THREE.Vector3(Math.sin(p.yaw) * p.v, p.vy * 0.5 + 0.6, Math.cos(p.yaw) * p.v); this.g.updateMatrixWorld(true); this.rider.startRagdoll(this.model.root, v, (x, z) => this.world.ground(x, z)); this.scene.add(this.rider.root); this.rider.root.visible = true; this.rider.setHeadVisible(true);
    const s = Math.sign(p.lean || Math.random() - 0.5) || 1; this.down = { t: 0, vx: v.x, vz: v.z, vy: Math.max(0, p.vy), y: 0, spin: s * (0.6 + Math.random() * 1.6) * Math.min(1, Math.abs(p.v) / 9), side: s, roll: p.lean, pitch: p.pitch, yaw: p.yaw, x: p.x, z: p.z, h: p.y - (this.ref ?? 0) }; p.thr = 0;
  }
  tumble(dt) {
    const d = this.down, w = this.world; d.t += dt; const g = w.ground(d.x, d.z), sp = Math.hypot(d.vx, d.vz); d.vy -= 9.81 * dt; const tgt = d.side * 1.36, hT = lerp(this.ph.h, 0.34, Math.min(1, Math.abs(d.roll) / 1.36)); d.h += d.vy * dt; if (d.h < hT) { d.h = hT; if (d.vy < -2) d.vy *= -0.25; else d.vy = 0; const f = 5.4 * dt; if (sp > f) { d.vx -= d.vx / sp * f; d.vz -= d.vz / sp * f; } else d.vx = d.vz = 0; d.spin *= 1 - 1.6 * dt; }
    d.roll += (tgt - d.roll) * Math.min(1, dt * 5); d.pitch += (0 - d.pitch) * Math.min(1, dt * 4); d.yaw += d.spin * dt * Math.min(1, sp / 3); d.x += d.vx * dt; d.z += d.vz * dt; const c = w.collide(d.x, d.z, 0.55); if (c) { d.x += c.nx * c.pen; d.z += c.nz * c.pen; const vn = d.vx * c.nx + d.vz * c.nz; if (vn < 0) { d.vx -= 1.35 * vn * c.nx; d.vz -= 1.35 * vn * c.nz; } }
    d.speed = sp; this.g.position.set(d.x, g, d.z); this.g.rotation.y = d.yaw; this.roll.rotation.z = d.roll; this.pit.position.y = d.h; this.pit.rotation.x = -d.pitch; this.ph.x = d.x; this.ph.z = d.z; this.ph.v = sp; this.ph.yaw = d.yaw; this.ph.y = g + d.h; this.ph.pw *= 1 - dt * 1.5;
    this.rider.ragdoll(Math.min(dt, 0.05), (x, z, r) => w.collide(x, z, r));
  }
  recover() { if (!this.down && !this.ph.crashed) return; const p = this.ph, d = this.down; let x = p.x, z = p.z; for (let r = 0; r < 12; r += 0.6) { let ok = false; for (let a = 0; a < 6.28; a += 0.7) { const X = p.x + Math.cos(a) * r, Z = p.z + Math.sin(a) * r; if (!this.world.collide(X, Z, 0.9)) { x = X; z = Z; ok = true; break; } } if (ok) break; } this.down = null; const yaw = d ? d.yaw : p.yaw, gear = 1; p.reset(x, z, yaw); p.gear = gear; this.model.root.add(this.rider.root); this.rider.root.position.set(0, 0, 0); this.rider.root.quaternion.identity(); this.rider.root.visible = this.riding; this.ref = undefined; }
  dash(dt, fuel, odo) { this.dashT -= dt; if (this.dashT > 0) return; this.dashT = 0.07; this.model.drawDash({ kmh: this.ph.kmh, rpm: this.ph.rpm, gear: this.ph.gear, fuel, odo }); }
  dispose() { this.g.removeFromParent(); this.rider.root.removeFromParent(); this.model.dispose(); this.rider.dispose(); }
}

// Piloto automático: segue uma sequência de pontos e manda grau de vez em quando.
export class AIRider {
  constructor(moto, path, o = {}) { this.m = moto; this.path = path; this.i = 0; this.loop = o.loop ?? true; this.vmax = o.vmax || 11; this.skill = o.skill ?? 0.8; this.t = 2 + Math.random() * 3; this.w = false; this.score = 0; this.best = 0; this.off = o.off || 0; moto.ph.assist.balance = 0.93; moto.ph.assist.autoGear = true; this.wheelies = o.wheelies ?? true; this.stuck = 0; }
  update(dt, obst) {
    const p = this.m.ph, inp = this.m.inp; if (this.m.down) { inp.wheelie = false; if (this.m.down.t > 3.5) { this.m.recover(); } this.m.update(dt); return; }
    let T = this.path[this.i]; if (!T) { inp.throttle = 0; inp.brakeF = 0.5; this.m.update(dt); return; } let dx = T[0] - p.x, dz = T[1] - p.z, d = Math.hypot(dx, dz); if (d < 3.5 + p.v * 0.35) { this.i = this.loop ? (this.i + 1) % this.path.length : this.i + 1; T = this.path[this.i]; if (T) { dx = T[0] - p.x; dz = T[1] - p.z; d = Math.hypot(dx, dz); } }
    const h = Math.atan2(dx, dz); let e = p.yaw - h; e = Math.atan2(Math.sin(e), Math.cos(e)); const k = (2 * Math.sin(clamp(e, -1.5, 1.5))) / Math.max(d, 4); inp.steer = clamp(k / p.maxKappa(), -1, 1);
    let v = Math.abs(e) > 0.5 ? 4.5 : this.vmax; if (obst) v = Math.min(v, obst(p)); this.t -= dt; const safe = Math.abs(e) < 0.12 && Math.abs(p.lean) < 0.15 && d > 14; if (this.wheelies && this.t < 0) { this.w = !this.w && safe; this.t = this.w ? 2.5 + Math.random() * 7 * this.skill : 1.2 + Math.random() * 3; } if (this.w && (!safe || v < 4)) { this.w = false; this.t = 1.5; }
    inp.wheelie = this.w; inp.body = this.w ? 0.15 * Math.sin(p.time) : 0; if (this.w) { inp.throttle = p.v < v ? 0.2 : 0; inp.brakeF = inp.brakeR = 0; } else { inp.throttle = clamp((v - p.v) * 0.35, 0, 0.8); inp.brakeF = clamp((p.v - v - 0.7) * 0.18, 0, 0.7); inp.brakeR = inp.brakeF * 0.5; }
    this.stuck = p.v < 0.4 && v > 2 ? this.stuck + dt : 0; if (this.stuck > 4 && T) { this.m.place(T[0], T[1], h); this.stuck = 0; } if (p.wheelieT > 0.3) { this.score += dt * grauRate(p, this.m.style); this.best = Math.max(this.best, p.wheelieT); } const c = this.m.world.collide(p.x, p.z, 0.4); if (c) { p.x += c.nx * c.pen; p.z += c.nz * c.pen; p.v *= 0.97; } this.m.update(dt); p.events.length = 0;
  }
}
// pontos por segundo de grau: ângulo, velocidade, estilo e raspada
export const grauRate = (p, style) => { const a = clamp((p.pitch * 57.3) / 45, 0.2, 1.6), v = 0.6 + clamp(p.kmh / 55, 0, 1.8); return 22 * a * v * ({ sentado: 1, empe: 1.25, umamao: 1.5, pernas: 1.45, chao: 1.8 }[style] || 1) * (p.scrape > 0 ? 1.7 : 1); };
