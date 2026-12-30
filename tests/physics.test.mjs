import test from 'node:test'; import assert from 'node:assert/strict';
import { BikePhysics, blankInput } from '../src/physics.js'; import { BIKES, DEFAULT_CUSTOM } from '../src/bikes.js';
const flat = { ground: () => 0, surface: () => ({ mu: 1, type: 'asfalto' }) };
const mk = (s, w = flat) => new BikePhysics(s, w, DEFAULT_CUSTOM(s));
const run = (p, t, f) => { for (let i = 0; i < t * 60; i++) { f && f(i / 60); p.step(1 / 60, p.inp); } };
const start = (s, w) => { const p = mk(s, w); p.inp = blankInput(); return p; };

for (const s of BIKES) {
  test(`${s.short}: parada estável`, () => { const p = start(s); run(p, 3); assert.ok(Math.abs(p.v) < 0.05, 'v=' + p.v); assert.ok(Math.abs(p.pitch) < 0.03, 'pitch=' + p.pitch); assert.ok(Math.abs(p.y - s.cgH) < 0.03); assert.ok(!p.crashed); });
  test(`${s.short}: acelera, chega perto da máxima e freia`, () => {
    const p = start(s); let t100 = 0; p.inp.throttle = 1; p.inp.body = -1;
    run(p, 75, (t) => { if (!t100 && p.kmh > 100) t100 = t; });
    assert.ok(!p.crashed, 'caiu'); assert.ok(p.kmh > s.vmax * 0.85 && p.kmh < s.vmax * 1.12, `vmax ${p.kmh.toFixed(0)} esperado ${s.vmax}`);
    console.log(`  ${s.short.padEnd(11)} 0-100 ${t100.toFixed(1)}s  vmax ${p.kmh.toFixed(0)} km/h`);
    p.inp.throttle = 0; p.inp.body = 0; p.inp.brakeF = 1; p.inp.brakeR = 0.7; const d0 = p.dist; run(p, 25); assert.ok(p.kmh < 1, 'freou ' + p.kmh); assert.ok(!p.crashed, 'caiu freando'); assert.ok(p.dist - d0 < 420);
  });
  test(`${s.short}: grau assistido sustentado por 10 s`, () => {
    const p = start(s); p.inp.throttle = 0.7; run(p, 2.2); p.inp.throttle = 0; p.inp.wheelie = true; let best = 0, mn = 9, mx = 0;
    run(p, 12, (t) => { best = Math.max(best, p.wheelieT); if (t > 4) { mn = Math.min(mn, p.pitch); mx = Math.max(mx, p.pitch); } });
    console.log(`  ${s.short.padEnd(11)} grau ${best.toFixed(1)}s ângulo ${(mn * 57.3).toFixed(0)}–${(mx * 57.3).toFixed(0)}° ponto ${(p.balanceAngle * 57.3).toFixed(0)}° ${p.kmh.toFixed(0)} km/h m${p.gear}`);
    assert.ok(!p.crashed, 'caiu'); assert.ok(best > 8, 'grau durou ' + best);
    p.inp.wheelie = false; run(p, 3); assert.ok(!p.crashed && p.NF > 0 && Math.abs(p.pitch) < 0.08, 'não desceu ' + p.pitch);
  });
}
test('sem assistência o grau exagerado capota', () => { const p = start(BIKES[13]); p.assist.balance = 0; p.assist.autoGear = false; p.inp.throttle = 1; p.inp.body = 1; p.inp.wheelie = true; run(p, 5); assert.ok(p.crashed); });
test('freio traseiro derruba a frente no grau', () => { const p = start(BIKES[4]); p.inp.throttle = 0.7; run(p, 2.2); p.inp.throttle = 0; p.inp.wheelie = true; run(p, 4); assert.ok(p.pitch > 0.5); p.inp.wheelie = false; p.inp.brakeR = 1; run(p, 0.9); assert.ok(p.NF > 0, 'pitch ' + p.pitch); assert.ok(!p.crashed); });
test('curva para a direita diminui a guinada e inclina', () => { const p = start(BIKES[8]); p.inp.throttle = 0.5; run(p, 4); p.inp.steer = 1; run(p, 1); assert.ok(p.yaw < -0.2); assert.ok(p.lean > 0.3); });
test('embreagem manual: soltar de vez parado apaga o motor', () => { const p = start(BIKES[0]); p.assist.autoClutch = false; p.assist.autoGear = false; p.inp.clutch = 1; run(p, 1); assert.ok(p.engOn); p.inp.clutch = 0; run(p, 1); assert.ok(!p.engOn); });
test('raspa a rabeta com corpo todo para trás', () => { const p = start(BIKES[4]); p.inp.throttle = 0.7; run(p, 2.5); p.inp.throttle = 0; p.inp.wheelie = true; p.inp.body = 1; let s = 0; run(p, 7, () => { if (p.scrape > 0) s++; }); assert.ok(s > 10, 'raspou ' + s + ' pitch ' + p.pitch); assert.ok(!p.crashed); });
test('lombada e buraco não desestabilizam', () => { const W = { ground: (x, z) => { const m = ((z % 40) + 40) % 40; return m < 1.6 ? 0.09 * Math.sin((m / 1.6) * Math.PI) ** 2 : m > 20 && m < 21 ? -0.06 * Math.sin((m - 20) * Math.PI) ** 2 : 0; }, surface: flat.surface }; const p = start(BIKES[3], W); p.inp.throttle = 0.5; run(p, 12); assert.ok(!p.crashed); assert.ok(p.dist > 100); });
test('subida de 20%', () => { const p = start(BIKES[0], { ground: (x, z) => z * 0.2, surface: flat.surface }); p.inp.throttle = 1; run(p, 10); assert.ok(p.kmh > 15, 'v ' + p.kmh); assert.ok(!p.crashed); });
test('RL (stoppie) sem assistência', () => { const p = start(BIKES[12]); p.assist.balance = 0; p.inp.throttle = 0.6; run(p, 4); p.inp.throttle = 0; p.inp.body = -1; p.inp.brakeF = 1; let m = 0; run(p, 1.2, () => { m = Math.min(m, p.pitch); }); assert.ok(m < -0.05, 'min ' + m); });
