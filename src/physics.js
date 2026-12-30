// Física da moto: dinâmica real no plano longitudinal (avanço, vertical, arfagem) com
// suspensões, motor, embreagem e pneus; inclinação/guinada por equilíbrio de pêndulo invertido.
// Sem dependência de DOM ou three.js — testável em Node.
const G = 9.81, RHO = 1.2;
export const DT = 1 / 240;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const RPM = 30 / Math.PI;

export const blankInput = () => ({ throttle: 0, brakeF: 0, brakeR: 0, clutch: 0, steer: 0, body: 0, wheelie: false, bounce: false, up: false, down: false });
export const defaultAssist = () => ({ balance: 0.85, abs: true, tcs: false, autoClutch: true, autoGear: true, steerSens: 1, wheelieSens: 1, fuel: true });

export class BikePhysics {
  constructor(spec, world, custom = null, riderMass = 76) {
    this.world = world; this.assist = defaultAssist(); this.riderMass = riderMass;
    this.events = []; this.setSpec(spec, custom);
    this.reset(0, 0, 0);
  }
  setSpec(spec, custom) {
    this.spec = spec; const c = custom || {};
    const s = spec, m = (this.m = s.mass + this.riderMass);
    this.L = s.L; this.b = s.bz; this.h = s.cgH;
    const pre = ((c.preload ?? 0.5) - 0.5) * 0.03;
    this.sagF = clamp(s.sagF - pre * 0.6, 0.012, 0.09); this.sagR = clamp(s.sagR - pre * 0.6, 0.012, 0.09);
    this.rideH = pre; // altura extra com mais pré-carga
    const Nf = m * G * this.b / this.L, Nr = m * G - Nf;
    this.kF = Nf / s.sagF * lerp(0.65, 1.45, c.stiffF ?? 0.5); this.kR = Nr / s.sagR * lerp(0.65, 1.45, c.stiffR ?? 0.5);
    this.sagF = Nf / this.kF; this.sagR = Nr / this.kR;
    const z = s.zeta * lerp(0.4, 1.6, c.damping ?? 0.5);
    this.cF = 2 * z * Math.sqrt(this.kF * m * 0.45); this.cR = 2 * z * Math.sqrt(this.kR * m * 0.55);
    this.I = m * 0.33 * (s.L / 1.31) ** 2 * 1.05;
    this.IwR = 0.45 * (s.wr / 0.1) ** 0.7; this.IwF = 0.4;
    this.Ie = 0.0035 + s.nm * 0.00042 + (s.fire.length === 1 ? s.nm * 0.00035 : 0);
    const exh = { esportivo: 1.04, reta: 1.05, oval: 1.05, alto: 1.03 }[c.exhaust] || 1;
    this.tq = s.nm * exh; this.red = s.red; this.wRed = s.red / RPM;
    const v = s.vmax / 3.6, top = this.wRed * 0.965 / (v / s.Rr), last = s.gears[s.gears.length - 1];
    this.ratios = s.gears.map((g) => (g / last) * top);
    const P = s.cv * 735.5 * 0.88;
    this.cda = Math.max(0.3, (P - 0.014 * m * G * v) / (0.5 * RHO * v ** 3));
    this.tireMu = { rua: 1.02, esportivo: 1.18, trail: 0.95 }[c.tire] || 1.02;
    this.tireDirt = c.tire === 'trail' ? 1.25 : 1;
  }
  reset(x, z, yaw) {
    Object.assign(this, { x, z, yaw, v: 0, vy: 0, pitch: 0, wp: 0, lean: 0, leanV: 0, kappa: 0, slide: 0, slideV: 0, pw: this.spec.idle / RPM,
      wheelR: 0, slipR: false, lockF: false, lockR: false, gear: 1, shiftT: 0, engOn: true, clutchEng: 0, popT: 0, pullT: 9, bodyX: 0, stand: 0, bounceP: 0,
      cF: this.cF, compF: this.sagF, compR: this.sagR, NF: 0, NR: 0, rotF: 0, rotR: 0, crashed: false, air: 0, wheelieT: 0, wheelieDist: 0, scrape: 0, vset: 0, stoppieT: 0,
      thr: 0, brF: 0, brR: 0, steerS: 0, limiter: 0, spin: 0, ax: 0, ay: 0, lowT: 0, sway: 0, time: 0, burn: 0, bounceHits: 0, wasHeld: false, wantDir: 1, steerAngle: 0, lastShift: 0, acc: 0, fuelUsed: 0, dist: 0, handOff: 0 });
    this.y = this.world.ground(x, z) + this.h + this.rideH;
    this.pitch = Math.atan((this.world.ground(x + Math.sin(yaw) * 0.6, z + Math.cos(yaw) * 0.6) - this.world.ground(x - Math.sin(yaw) * 0.6, z - Math.cos(yaw) * 0.6)) / 1.2);
  }
  get rpm() { return this.pw * RPM; }
  get kmh() { return Math.abs(this.v) * 3.6; }
  get balanceAngle() { return Math.atan2(this.b - this.shiftX(), this.h - this.spec.Rr + this.sagR + this.stand * 0.06); }
  shiftX() { return (this.riderMass / this.m) * (this.bodyX * 0.24); } // >0 = peso para trás
  torque(r) { // curva de torque a plena carga
    const s = this.spec, tP = (s.cv * 735.5) / (s.rpmP / RPM) / s.nm; let k;
    if (r < s.rpmT) k = 0.6 + 0.4 * smooth(s.idle * 0.6, s.rpmT, r);
    else if (r < s.rpmP) k = lerp(1, tP, ((r - s.rpmT) / (s.rpmP - s.rpmT)) ** 1.5);
    else k = tP * (1 - 0.28 * clamp((r - s.rpmP) / (s.red - s.rpmP), 0, 1.3));
    return this.tq * k;
  }
  shift(d) {
    if (this.shiftT > 0) return;
    const g = clamp(this.gear + d, 0, this.ratios.length); if (g === this.gear) return;
    this.gear = g; this.shiftT = d > 0 ? 0.16 : 0.2; this.lastShift = this.time; this.events.push(['gear', d]);
  }
  crash(kind, power = 1) { if (!this.crashed) { this.crashed = true; this.events.push(['crash', kind, power]); } }

  step(dt, inp) {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= DT) { this.acc -= DT; if (!this.crashed) this.sub(DT, inp); }
  }

  sub(dt, inp) {
    const s = this.spec, A = this.assist, W = this.world, a = A.balance;
    this.time += dt;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    // ---------- comandos com inércia de mão/corpo ----------
    this.thr += clamp(inp.throttle - this.thr, -dt * 9, dt * 6);
    this.brF += clamp(inp.brakeF - this.brF, -dt * 10, dt * 4.5);
    this.brR += clamp(inp.brakeR - this.brR, -dt * 10, dt * 6);
    this.steerS += clamp(inp.steer - this.steerS, -dt * 4.5, dt * 4.5);
    const up = Math.sin(this.pitch - this.slopeAngle()) , inW = this.NF <= 0 && this.NR > 0 && up > 0.1;
    let bodyT = clamp(inp.body + (inp.wheelie ? 0.75 : 0), -1, 1);
    if (!inp.wheelie && this.brF > 0.5) bodyT = Math.max(bodyT, 0.25);
    this.bodyX += (bodyT - this.bodyX) * dt * 5;

    // ---------- superfície ----------
    const surf = W.surface(this.x - sy * this.b, this.z - cy * this.b), surfF = W.surface(this.x + sy * (this.L - this.b), this.z + cy * (this.L - this.b));
    const dirtK = (t) => (t === 'terra' || t === 'grama' ? (s.dirt || 1) * this.tireDirt : 1);
    const muR = surf.mu * this.tireMu * dirtK(surf.type), muF = surfF.mu * this.tireMu * dirtK(surfF.type);
    this.surf = surf;

    // ---------- câmbio ----------
    if (inp.up) { this.shift(1); inp.up = false; } if (inp.down) { this.shift(-1); inp.down = false; }
    if (this.shiftT > 0) this.shiftT -= dt;
    const n = this.ratios.length, ratioOf = (g) => (g ? this.ratios[g - 1] : 0);
    if (A.autoGear && this.shiftT <= 0 && this.time - this.lastShift > 0.45 && this.engOn) {
      if (this.gear === 0) { if (inp.throttle > 0.05) this.shift(1); }
      else {
        const load = this.thr, upAt = lerp(0.62, 0.95, load) * this.red, rw = (Math.abs(this.v) / s.Rr) * ratioOf(this.gear) * RPM;
        if (rw > upAt && this.gear < n && !this.slipR && (!inW || (rw > this.red * 0.9 && this.gear < 4))) this.shift(1);
        else if (this.gear > 1 && !inW && !inp.wheelie) { const rd = (Math.abs(this.v) / s.Rr) * ratioOf(this.gear - 1) * RPM; if (rd < lerp(0.42, 0.72, load) * this.red) this.shift(-1); }
        else if (this.gear > 1 && inp.wheelie && !inW) { const rd = (Math.abs(this.v) / s.Rr) * ratioOf(this.gear - 1) * RPM; if (rd < 0.72 * this.red) this.shift(-1); }
      }
    }
    const ratio = ratioOf(this.gear);

    // ---------- grau: puxada de corpo + estouro de embreagem ----------
    let thr = 1 - (1 - this.thr) ** 1.6, brR = this.brR, pop = 0;
    if (inp.wheelie && !this.wasHeld) { this.popT = A.autoClutch ? 0.2 : 0; this.pullT = -this.popT; this.vset = Math.max(this.v, 5); }
    if (inp.wheelie && !inW && this.pullT > 1.1 && this.NF > 0 && a > 0.05) { this.popT = 0.16; this.pullT = -0.16; } // nova tentativa
    this.wasHeld = inp.wheelie; this.pullT += dt;
    if (this.popT > 0) { this.popT -= dt; pop = 1; }
    const pull = this.pullT > 0 && this.pullT < 0.42 ? Math.sin((this.pullT / 0.42) * Math.PI) : 0;
    let tauRider = 0; const pullMax = pull * this.riderMass * G * 0.85 * (inp.wheelie ? 1 : 0) * A.wheelieSens; if (a <= 0.02) tauRider = pullMax * 0.6;

    // geometria das rodas em relação ao CG
    const c = Math.cos(this.pitch), sn = Math.sin(this.pitch), sx = this.shiftX();
    const cgx = -sx * c - this.stand * 0.05 * sn;
    const arm = (az, ay) => [az * c - ay * sn, az * sn + ay * c];
    const ayR = s.Rr - this.sagR - this.h - this.rideH, ayF = s.Rf - this.sagF - this.h - this.rideH;
    const [rx, ry] = arm(-this.b, ayR), [fx, fy] = arm(this.L - this.b, ayF);
    const gAt = (d) => W.ground(this.x + sy * d, this.z + cy * d);
    const gR = gAt(rx), gF = gAt(fx), slR = (gAt(rx + 0.12) - gAt(rx - 0.12)) / 0.24, slF = (gAt(fx + 0.12) - gAt(fx - 0.12)) / 0.24;
    this.slR = slR; this.gR = gR; this.gF = gF;

    // ---------- suspensões ----------
    const penR = gR - (this.y + ry - s.Rr), penF = gF - (this.y + fy - s.Rf);
    const dR = slR * this.v - (this.vy + this.wp * rx), dF = slF * this.v - (this.vy + this.wp * fx);
    const sus = (pen, rate, k, d, travel) => {
      if (pen <= 0) return 0;
      let f = k * pen + d * rate * (rate > 0 ? 0.7 : 1.25);
      if (pen > travel) f += k * 7 * (pen - travel) + d * Math.max(rate, 0);
      return clamp(f, 0, this.m * G * 9);
    };
    // sentado e inclinado para trás, a balança trabalha mais dura (ângulo do braço)
    const kR = this.kR * (1 + 1.1 * Math.max(0, sn));
    const NR = (this.NR = sus(penR, dR, kR, this.cR * (1 + 0.6 * Math.max(0, sn)), s.travelR));
    const NF = (this.NF = sus(penF, dF, this.kF, this.cFz || this.cF, s.travelF));
    this.compR = clamp(penR / Math.max(c, 0.45), 0, s.travelR + 0.02); this.compF = clamp(penF / Math.max(c, 0.5), 0, s.travelF + 0.02);

    // ---------- controle de equilíbrio (assistência) ----------
    // Atua só no que o piloto teria: acelerador, freio traseiro e corpo.
    const hCon = this.y - gR, rel = this.pitch - this.slopeAngle();
    if (inp.wheelie && a > 0 && ratio) {
      const thB = this.balanceAngle, vmaxG = (this.wRed * 0.93 / ratio) * s.Rr;
      if (inp.throttle > 0.05) this.vset += dt * 7 * inp.throttle; else if (inp.brakeF + inp.brakeR > 0.05) this.vset -= dt * 7;
      this.vset = clamp(this.vset, 3.2, vmaxG);
      if (this.vset > this.v + 3) this.vset = this.v + 3; if (this.vset < this.v - 4) this.vset = this.v - 4;
      const back = Math.max(0, inp.body) * 0.34 - Math.max(0, -inp.body) * 0.22;
      const tgt = clamp(thB - 0.05 * (this.vset - this.v) + back, 0.25, 1.42);
      this.tgtPitch = tgt;
      const al = 9 * (clamp(3.2 * (tgt - rel), -2.4, 1.75) - this.wp);
      const fMax = Math.min((this.torque(this.rpm) * ratio * 0.93) / s.Rr, muR * this.m * G * 0.95);
      const tNeed = this.I * al - (rx - cgx) * Math.max(NR, this.m * G * 0.6);
      tauRider = clamp(tNeed - fMax * hCon, 0, pullMax); // o corpo só completa o que falta ao motor
      const need = (tNeed - tauRider) / Math.max(hCon, 0.3);
      const at = clamp(need / fMax, 0, 1), ab = clamp(-need / (this.m * G * 0.55), 0, 1);
      if (inW || pull || pop) { thr = lerp(thr, at, a); if (NF > 0 && rel < 0.15) thr = Math.max(thr, a); brR = lerp(brR, ab, a); }
      else thr = Math.max(thr, a);
      if (inW) tauRider += a * (this.I * clamp(al, -14, 14)) * 0.3;
    }
    // sem o botão de grau, a assistência segura a frente no chão em arrancadas fortes
    if (!inp.wheelie && a > 0 && inp.body < 0.5 && NR > 0 && thr > 0) thr *= clamp(1 - a * ((rel - 0.03) * 7 + this.wp * 0.5), inW ? 0 : 0.15, 1);
    this.thrOut = thr;

    // ---------- motor + embreagem + transmissão ----------
    const rpm = this.rpm;
    if (this.limiter > 0) this.limiter -= dt; else if (rpm > this.red) { this.limiter = 0.045; this.events.push(['cut']); }
    const cut = this.limiter > 0 || !this.engOn || (this.shiftT > 0 && this.lastDir !== -1 && thr > 0.3 && this.shiftT > 0.05);
    const T = this.torque(rpm), fr = this.tq * (0.07 + 0.15 * rpm / this.red);
    let Te = cut ? -fr : T * thr - fr * (1 - thr);
    if (this.engOn && rpm < s.idle * 1.05) Te = Math.max(Te, (s.idle / RPM * 1.03 - this.pw) * this.Ie * 14 + fr * 0.2 + (rpm < s.idle && A.autoClutch ? T * 0.12 : 0));
    if (pop && this.engOn) Te = T; if (!this.engOn) Te = -fr * 2;
    const rolling = !this.slipR && NR > 0;
    const wg = this.wheelR * ratio;
    let eng;
    const man = 1 - inp.clutch;
    if (A.autoClutch) {
      const launch = s.idle + (this.red - s.idle) * lerp(0.07, 0.3, thr);
      const lockd = wg * RPM > s.idle * 1.5 ? 1 : smooth(s.idle * 1.08, launch, rpm);
      eng = Math.min(lockd, man); if (this.shiftT > 0.04) eng = 0; if (pop) eng = 0;
      if (thr < 0.03 && wg * RPM < s.idle * 1.15) eng = 0;
    } else { eng = this.shiftT > 0.08 ? Math.min(man, 0.3) : man; }
    this.clutchEng = eng; const eng2 = eng * eng * (3 - 2 * eng);
    let Tc = 0;
    if (ratio && eng > 0.001) {
      const Ig = (rolling ? this.m * s.Rr * s.Rr + this.IwR : this.IwR) / (ratio * ratio);
      Tc = ((this.pw - wg) / dt + Te / this.Ie) / (1 / this.Ie + 1 / Ig);
      const cap = this.tq * 2.1 * eng2; Tc = clamp(Tc, -cap, cap);
    }
    this.pw += ((Te - Tc) / this.Ie) * dt;
    if (this.pw < 0) this.pw = 0;
    if (this.engOn && !A.autoClutch && this.rpm < s.idle * 0.52) { this.engOn = false; this.events.push(['stall']); }
    if (A.autoClutch && this.engOn) this.pw = Math.max(this.pw, s.idle * 0.8 / RPM);
    const Tw = Tc * ratio * 0.93;
    if (this.engOn) this.fuelUsed += (dt * (0.12 + thr * (rpm / this.red) * 3.2) * s.vmax / 3600 / s.kml) * 0.45;

    // ---------- pneus ----------
    const vw = this.v, sgn = vw > 0.02 ? 1 : vw < -0.02 ? -1 : 0;
    const latA = vw * this.yawRate(), latF = this.m * Math.abs(latA);
    const latR = latF * (NR / (NR + NF + 1)), latFr = latF * (NF / (NR + NF + 1));
    const capR = Math.sqrt(Math.max((muR * NR) ** 2 - latR ** 2, (0.25 * muR * NR) ** 2)), capF = Math.sqrt(Math.max((muF * NF) ** 2 - latFr ** 2, (0.2 * muF * NF) ** 2));
    const TbR = brR * s.brakeR * this.m * G * s.Rr * 0.95;
    let FR = 0, wAcc = 0;
    if (NR <= 0) { // roda no ar
      const w0 = this.wheelR; let nw = w0 + (Tw / this.IwR) * dt; const db = (TbR / this.IwR) * dt; nw = nw > 0 ? Math.max(0, nw - db) : Math.min(0, nw + db);
      wAcc = (nw - w0) / dt; this.wheelR = nw; this.slipR = true; this.lockR = false;
    } else {
      const vR = vw / s.Rr;
      if (this.slipR && Math.abs(this.wheelR - vR) < 0.8) this.slipR = false;
      if (!this.slipR) {
        let Fb = TbR / s.Rr, Fd = Tw / s.Rr;
        if (sgn) FR = Fd - sgn * Fb; else FR = Math.sign(Fd) * Math.max(0, Math.abs(Fd) - Fb);
        const lim = A.tcs && Fd > 0 ? capR * 0.92 : A.abs && Fb > 0 && inp.brakeR < 0.99 ? capR * 0.98 : Infinity;
        FR = clamp(FR, -Math.min(lim, 1e9), Math.min(lim, 1e9));
        if (Math.abs(FR) > capR) this.slipR = true;
        this.wheelR = vR;
      }
      if (this.slipR) {
        const d = Math.sign(this.wheelR - vR) || Math.sign(Tw); FR = d * capR * 0.86;
        const net = Tw - FR * s.Rr; let nw = this.wheelR + (net / this.IwR) * dt; const db = (TbR / this.IwR) * dt; nw = nw > 0 ? Math.max(0, nw - db) : Math.min(0, nw + db);
        if (d > 0 && nw < vR) nw = vR; wAcc = clamp((nw - this.wheelR) / dt, -900, 900); this.wheelR = nw;
      }
      this.lockR = this.slipR && Math.abs(this.wheelR) < Math.abs(vR) * 0.5 && Math.abs(vw) > 1;
    }
    this.spin = this.wheelR * s.Rr - vw;
    // dianteira
    let FFb = this.brF * s.brakeF * this.m * G * 1.02, FF = 0; this.lockF = false;
    if (NF > 0) {
      if (FFb > capF) { if (A.abs) FFb = capF * 0.97; else { this.lockF = Math.abs(vw) > 1.5; FFb = capF * 0.85; } }
      // assistência contra RL involuntário
      if (a > 0.3 && inp.body > -0.3) { const rMax = this.m * G * ((this.L - this.b) + sx) / this.h * 0.95; FFb = Math.min(FFb, rMax); if (rel < -0.06) FFb *= clamp(1 + (rel + 0.06) * 8, 0, 1); }
      FF = -sgn * FFb;
    }
    // atrito não inverte a velocidade
    const cr = (surf.type === 'asfalto' || surf.type === 'pista' ? 0.014 : surf.type === 'terra' ? 0.035 : 0.055);
    const roll = -sgn * cr * (NR + NF), drag = -0.5 * RHO * this.cda * (1 + 0.35 * Math.max(0, sn)) * vw * Math.abs(vw);
    let Fres = FF + roll + (sgn && this.lockR ? 0 : 0);
    const grav = -(NR * slR + NF * slF);
    const drive = FR + grav + drag;
    if (Math.abs(vw) < 0.25) { // parada: atrito estático segura
      const hold = FFb * (NF > 0 ? 1 : 0) + (NR > 0 ? Math.min(TbR / s.Rr, capR) : 0) + cr * (NR + NF) + (thr < 0.02 && eng < 0.05 ? 90 : 0) + (inp.throttle < 0.02 ? 260 : 0);
      if (Math.abs(drive) < hold && NR + NF > 0) { this.v = 0; Fres = -drive; FF = clamp(-FR, -capF, capF); }
    }
    const Fx = drive + Fres, ax = Fx / this.m;
    const v0 = this.v; this.v += ax * dt;
    if (sgn && Math.sign(this.v) !== sgn && Math.abs(drive) < Math.abs(FF + roll) + 1) this.v = 0;
    this.ax += (((this.v - v0) / dt) - this.ax) * dt * 25;

    // ---------- rabeta raspando ----------
    const [tx, ty] = arm(-this.b - 0.47 * (s.L / 1.35), s.Rr + 0.42 - this.h); const penT = gAt(tx) - (this.y + ty); let NT = 0; this.scrape = 0;
    if (penT > 0) {
      NT = clamp(38000 * penT - 1600 * (this.vy + this.wp * tx), 0, 14000); this.scrape = NT; this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 0.32 * NT / this.m * dt);
      if (penT > 0.16) this.crash('capotou', 1);
    }

    // ---------- molejo ----------
    let Fm = 0;
    if (inp.bounce) { this.bounceP += dt * Math.sqrt((this.kF + this.kR) / this.m) * 0.92; Fm = Math.sin(this.bounceP) * this.riderMass * G * 0.95; if (this.bounceP > Math.PI * 2) { this.bounceP -= Math.PI * 2; this.events.push(['molejo']); } }
    else this.bounceP = 0;
    this.stand += (((this.standT || 0) + (inp.bounce ? 0.45 + 0.45 * Math.sin(this.bounceP) : 0)) - this.stand) * dt * 8;

    // ---------- integração vertical e arfagem ----------
    const ay = (NR + NF + NT + Fm) / this.m - G; this.ay = ay; this.vy += ay * dt;
    let tau = (rx - cgx) * NR + (fx - cgx) * NF + (tx - cgx) * NT;
    tau += hCon * (FR - NR * slR) + (this.y - gF) * (FF - NF * slF) - 0.12 * drag * -1 * 0 ;
    if (NT) tau += hCon * -0.32 * NT * sgn;
    tau += wAcc * this.IwR * (NR <= 0 ? 1 : 0.3) + tauRider + (inp.bounce && inW ? Fm * 0.12 : 0);
    if (NR <= 0 && NF <= 0) tau += -this.bodyX * -45 - this.wp * 18 * a; // corpo no ar
    this.wp += (tau / this.I) * dt; this.wp *= 1 - 0.12 * dt;
    this.pitch += this.wp * dt; this.y += this.vy * dt;
    if (!isFinite(this.pitch + this.y + this.v)) { this.reset(this.x, this.z, this.yaw); return; }

    // ---------- direção e inclinação ----------
    const av = Math.abs(this.v), maxLean = (s.maxLean * Math.PI / 180) * clamp(Math.min(muF, muR) / 0.95, 0.3, 1.12);
    const kMax = Math.min(0.42, (G * Math.tan(maxLean)) / Math.max(av * av, 0.5)) * lerp(1, 0.72, smooth(12, 45, av));
    const kT = this.steerS * kMax * (inW ? 0.5 : 1), kr = (inW ? 2.6 : lerp(7, 3.4, smooth(3, 30, av))) * A.steerSens;
    const airb = NR <= 0 && NF <= 0;
    if (!airb) this.kappa += (kT - this.kappa) * Math.min(1, kr * dt);
    const leanT = Math.atan((av * av * this.kappa) / G) + (av < 4 ? this.steerS * 0.05 * (av / 4) : 0);
    // desequilíbrio lateral no grau (menor com assistência)
    if (inW) { this.sway += ((Math.sin(this.time * 1.7) * 0.5 + Math.sin(this.time * 2.9 + 1) * 0.35) * (1 - a * 0.75) * 0.22 + this.sway * 1.5 * (1 - a) + this.steerS * 0.5 * (1 - a) - this.sway * 2.2 * a) * dt; }
    else this.sway -= this.sway * dt * 6;
    const lk = inW ? 45 : 75, ld = 2 * Math.sqrt(lk) * 0.85;
    this.leanV += ((leanT + this.sway - this.lean) * lk - this.leanV * ld) * dt; this.lean += this.leanV * dt;
    if (inW && Math.abs(this.sway) > 0.75) this.crash('tombou', 0.7);

    // derrapagem da traseira
    const slip = (this.lockR || (this.slipR && this.spin > 1.5)) && NR > 0;
    const tgtS = slip ? clamp(-this.steerS * 0.55 - this.lean * 0.5 + Math.sin(this.time * 5) * 0.03, -0.6, 0.6) : 0;
    this.slideV += ((tgtS - this.slide) * (slip ? 14 : 55) - this.slideV * (slip ? 6 : 11)) * dt; this.slide += this.slideV * dt;
    // zerinho / borrachão: freio dianteiro preso + traseira patinando
    const burn = this.slipR && this.spin > 2 && this.brF > 0.4 && av < 3; this.burn = lerp(this.burn, burn ? 1 : 0, dt * 6);
    let yr = this.yawRate(); if (this.burn > 0.2) yr -= this.steerS * 2.3 * this.burn;
    this.yaw += (airb ? yr * 0.2 : yr) * dt;
    if (this.lockF && Math.abs(this.lean) > 0.22) { this.lowT += dt; if (this.lowT > 0.28) this.crash('dianteira travou', 0.7); } else this.lowT = Math.max(0, this.lowT - dt);

    // ---------- avanço ----------
    if (this.burn > 0.2) { const p = this.L - this.b, d = -this.steerS * 2.3 * this.burn * dt; this.x -= Math.cos(this.yaw) * p * d; this.z += Math.sin(this.yaw) * p * d; }
    const ca = Math.cos(this.pitch * 0) ; this.x += Math.sin(this.yaw) * this.v * dt * ca; this.z += Math.cos(this.yaw) * this.v * dt * ca;
    this.dist += av * dt; this.rotR += this.wheelR * dt; if (NF > 0 && !this.lockF) this.wF = this.v / s.Rf; else if (this.lockF) this.wF = 0; else this.wF = (this.wF || 0) * (1 - dt * (0.15 + this.brF * 12)); this.rotF += (this.wF || 0) * dt;
    this.steerAngle = clamp(Math.atan(this.kappa * this.L * (NF > 0 ? 1 : 0.3)) + (av < 2 ? this.steerS * 0.35 * (1 - av / 2) : 0) - this.slide * 0.5, -0.6, 0.6);

    // ---------- estados de manobra ----------
    if (inW && av > 1) { this.wheelieT += dt; this.wheelieDist += av * dt; }
    else if (this.wheelieT > 0) { this.offT = (this.offT || 0) + dt; if (this.offT > 0.12) { if (this.wheelieT > 0.4) this.events.push(['grauFim', this.wheelieT, this.wheelieDist]); this.wheelieT = 0; this.wheelieDist = 0; this.offT = 0; } }
    if (inW) this.offT = 0;
    if (NR <= 0 && NF > 0 && rel < -0.08 && av > 1) this.stoppieT += dt; else if (NR > 0) this.stoppieT = 0;
    const was = this.air; this.air = airb ? this.air + dt : 0;
    if (was > 0.25 && !airb) this.events.push(['pouso', was]);
    if (!this.pNF && NF > 0 && dF > 1.1) this.events.push(['batidaFrente', dF]); this.pNF = NF > 0;
    if (rel > 1.68) this.crash('capotou', 1); if (rel < -1.05) this.crash('passou por cima', 1);
  }
  maxKappa() { const s = this.spec, av = Math.abs(this.v); return Math.min(0.42, (G * Math.tan((s.maxLean * Math.PI) / 180)) / Math.max(av * av, 0.5)) * lerp(1, 0.72, smooth(12, 45, av)) * (this.NF <= 0 ? 0.5 : 1); }
  slopeAngle() { return Math.atan(this.slR || 0); }
  yawRate() { return -this.v * this.kappa; } // direita = guinada negativa
}
