// Uçuş modeli: Cessna 172S, flap kapalı, 1157 kg (2550 lb). Çizimden bağımsızdır, Node ile test edilebilir.
// Referans: POH'taki 1 g stall hızı 48 KIAS. Vs = 48·√n formülü POH'taki 30/45/60° değerlerini (52/57/68) verir.
const D2R = Math.PI / 180, G = 9.80665, KT = 0.514444, FT = 0.3048;
const AC = { mass: 1157, vs: 48, aCrit: 16, a0: -2, W: 1157 * G / 1000, limit: 3.8 };
const START_ALT = 6000 * FT;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const vsOf = n => AC.vs * Math.sqrt(Math.max(n, 0));
const nLevel = bank => 1 / Math.cos(bank * D2R);
const stallBank = v => v <= AC.vs ? 0 : Math.acos((AC.vs / v) ** 2) / D2R;

class Sim {
  constructor() { this.ctl = { bank: 0, speed: 95, hold: true, antiYaw: false }; this.reset(); }

  reset(v = 95) {
    Object.assign(this.ctl, { bank: 0, speed: v, hold: true });
    Object.assign(this, { mode: 'fly', t: 0, bank: 0, rollRate: 0, hdg: 360, x: 0, z: 0, alt: START_ALT, V: v, vz: 0, vh: v * KT,
      n: 1, yawRate: 0, turned: 0, turns: 0, snap: null, demo: null, kind: '', altLoss: 0, time: 0, rollMax: 12, phase: '', epoch: (this.epoch || 0) + 1 });
    this.alpha = this.alphaOf(1); this.pitch = this.alpha;
  }
  alphaOf(n) { return AC.a0 + (AC.aCrit - AC.a0) * n / (this.V / AC.vs) ** 2; }

  // Ekranda gösterilen stall hızı: uçuşta anlık n'den, stall sonrasında stall anındaki değerden.
  get vs() { return this.snap ? this.snap.vs : vsOf(this.n); }
  get margin() { return this.V - this.vs; }
  get horn() { return this.mode === 'stall' || this.mode === 'spin' || (this.mode === 'fly' && this.margin < 7); }
  get buffet() {
    if (this.mode === 'stall') return 1;
    if (this.mode === 'spin') return .5;
    return this.mode === 'fly' ? clamp((5 - this.margin) / 5, 0, 1) * .7 : 0;
  }
  get turnRate() { return this.yawRate; }                       // °/s, sola pozitif
  get radius() { return (this.V * KT) ** 2 / (G * Math.tan(Math.max(this.bank, .01) * D2R)); }

  enter(mode) { this.mode = mode; this.t = 0; }
  stall() {
    this.snap = { V: this.V, bank: this.bank, n: this.n, vs: vsOf(this.n), alt: this.alt };
    this.turns = 0; this.enter('stall');
  }
  recover() {
    if (this.mode !== 'stall' && this.mode !== 'spin') return;
    this.kind = this.mode; this.lossEnd = null; this.enter('recover');
    Object.assign(this.ctl, { bank: 0, speed: 95, hold: true });
  }

  startSteep() { this.reset(95); this.demo = { id: 'steep', step: 0, t: 0 }; this.rollMax = 10; }
  startAccel() { this.reset(65); this.demo = { id: 'accel', step: 0, t: 0 }; this.ctl.antiYaw = false; }
  stopDemo() { this.demo = null; this.rollMax = 12; }

  runDemo(dt) {
    const d = this.demo; if (!d) return;
    d.t += dt;
    const next = () => { d.step++; d.t = 0; };
    if (d.id === 'steep') {
      if (d.step === 0 && d.t > 3) { next(); this.turned = 0; this.ctl.bank = 45; }
      else if (d.step === 1 && this.bank > 44) next();
      else if (d.step === 2 && this.turned > 360 - 25) { next(); this.ctl.bank = 0; }
      else if (d.step === 3 && this.bank < .3) next();
    } else {
      if (d.step === 0 && d.t > 3) next();
      else if (d.step === 1) {
        this.ctl.bank = Math.min(70, this.ctl.bank + 4 * dt);
        if (this.mode === 'stall') next();
      }
      else if (d.step === 2 && this.mode === 'spin') next();
      else if ((d.step === 2 || d.step === 3) && this.mode === 'recover') { d.step = 4; d.t = 0; }
      else if (d.step === 3 && this.turns > 3.5) this.recover();
      else if (d.step === 4 && this.mode === 'fly') next();
    }
  }

  step(dt) {
    this.time += dt; this.t += dt;
    this.runDemo(dt);
    const c = this.ctl, ease = (v, target, tau) => v + (target - v) * (1 - Math.exp(-dt / tau));
    if (this.mode === 'fly') {
      const want = clamp((c.bank - this.bank) * 1.6, -this.rollMax, this.rollMax);
      this.rollRate = ease(this.rollRate, want, .22);
      this.bank += this.rollRate * dt;
      this.V += clamp((c.speed - this.V) * .9, -4, 4) * dt;
      const cos = Math.cos(this.bank * D2R);
      let az;
      if (c.hold) { az = clamp(-this.vz * .7, -2.5, 2.5); this.n = (1 + az / G) / cos; }
      else { this.n = 1; az = G * (cos - 1) - this.vz * .15; }  // lift = W: düşey pay eksik, uçak alçalır
      this.vz = clamp(this.vz + az * dt, -25, 25);
      this.alpha = this.alphaOf(this.n);
      this.pitch = ease(this.pitch, Math.atan2(this.vz, this.V * KT) / D2R + this.alpha * cos, .35);
      this.yawRate = this.n * G * Math.sin(this.bank * D2R) / (this.V * KT) / D2R;
      this.turned += this.yawRate * dt;
      this.vh = this.V * KT;
      if (this.alpha > AC.aCrit) this.stall();
      else if (!c.hold && this.alt < 3000 * FT) { c.hold = true; this.autoHold = true; }
    } else if (this.mode === 'stall') {
      const drop = !c.antiYaw, was = this.bank;
      this.V = ease(this.V, drop ? 50 : Math.max(46, this.snap.V * .93), 1.6);
      this.n = ease(this.n, .75, .35);
      this.alpha = ease(this.alpha, drop ? 27 : 19 + 1.5 * Math.sin(this.t * 4), .8);
      this.vz = ease(this.vz, drop ? -18 : -8, 1.5);
      if (drop) {                                               // sol (iç) kanat düşer, burun iner
        this.rollRate = ease(this.rollRate, this.bank < 95 ? 34 : 0, .7);
        this.bank += this.rollRate * dt;
        this.pitch = ease(this.pitch, -34, 1.9);
        this.yawRate = ease(this.yawRate, 55, 1.4);
        if (this.t > 2.8) this.enter('spin');
      } else {
        this.bank = ease(this.bank, this.snap.bank * .85, 1); this.rollRate = (this.bank - was) / dt;
        this.pitch = ease(this.pitch, -5 + 4 * Math.sin(this.t * 2.2), .6);
        this.yawRate = ease(this.yawRate, this.snap.bank * .15, 1);
        if (this.alt < 3000 * FT) this.recover();
      }
      // Öğrenci bank'ı azaltır ya da geri çekişi bırakırsa AoA düşer: stall biter.
      if (this.mode === 'stall' && this.t > .4 && !this.demo && (!c.hold || (this.snap.V / AC.vs) ** 2 > 1.15 * nLevel(c.bank))) {
        const b = c.bank; this.recover(); c.bank = b; c.speed = Math.max(80, Math.ceil(vsOf(nLevel(b)) + 25));
      }
    } else if (this.mode === 'spin') {
      this.yawRate = ease(this.yawRate, 150, 1.6);
      this.turns += this.yawRate * dt / 360;
      const w = this.turns * 2 * Math.PI;
      this.pitch = ease(this.pitch, -52 + 7 * Math.sin(w), .9);
      this.bank = ease(this.bank, 38 + 8 * Math.cos(w), 1); this.rollRate = 0;
      this.alpha = ease(this.alpha, 38, 1.2);
      this.V = ease(this.V, 49 + 3 * Math.sin(w), .8);
      this.n = ease(this.n, 1.1, 1);
      this.vz = ease(this.vz, -30, 1.4); this.vh = ease(this.vh, 8, 1);
      if (this.alt < 3200 * FT) this.recover();
    } else this.recoverStep(dt, ease);

    if (this.mode === 'stall') this.vh = this.V * KT * .9;
    this.hdg = ((this.hdg - this.yawRate * dt) % 360 + 360) % 360 || 360;
    const h = this.hdg * D2R;
    this.x += Math.sin(h) * this.vh * dt; this.z -= Math.cos(h) * this.vh * dt;
    this.alt += this.vz * dt;
    if (this.snap && this.mode !== 'fly') this.altLoss = (this.snap.alt - this.alt) / FT;
  }

  recoverStep(dt, ease) {
    const spin = this.kind === 'spin', t = this.t;
    if (spin && t < 3.4) {                                      // P-A-R-E, dönüş rudder ve elevator ile durur
      this.phase = t < .8 ? 'P' : t < 1.6 ? 'A' : t < 2.4 ? 'R' : 'E';
      if (t > 1.8) { this.yawRate = ease(this.yawRate, 0, .55); this.alpha = ease(this.alpha, 3, .6); this.bank = ease(this.bank, 8, .8); }
      this.turns += this.yawRate * dt / 360;
      this.pitch = ease(this.pitch, -55, .8); this.V = ease(this.V, t > 2.4 ? 62 : 51, .8); this.n = ease(this.n, .9, .5);
      return;
    }
    const diveV = spin ? 95 : Math.max(70, this.snap.V + 6);
    if (this.phase !== 'O') this.phase = 'D';
    if (this.phase === 'D') {
      this.V += (spin ? 11 : 6) * dt; this.pitch = ease(this.pitch, spin ? -50 : -12, .7);
      this.alpha = ease(this.alpha, 2, .5); this.n = ease(this.n, spin ? .8 : .6, .5);
      if (this.V > diveV) this.phase = 'O';
    } else {
      const q = clamp((2 - this.pitch) * .9, -4, 14);
      this.pitch += q * dt;
      this.n = ease(this.n, 1 + this.V * KT * q * D2R / G, .3); this.alpha = ease(this.alpha, this.alphaOf(this.n), .2);
      this.V = ease(this.V, 95, 2);
    }
    this.yawRate = ease(this.yawRate, 0, .5);
    this.rollRate = 0; this.bank = ease(this.bank, 0, .7);
    const gam = (this.pitch - this.alpha) * D2R, v = this.V * KT;
    this.vz = ease(this.vz, v * Math.sin(gam), .4); this.vh = ease(this.vh, v * Math.cos(gam), .4);
    if (this.phase === 'O' && this.pitch > .5 && Math.abs(this.vz) < 3) {
      this.phase = ''; this.lossEnd = this.altLoss; this.snap = null; this.turned = 0; this.enter('fly');
    }
  }
}
if (typeof module !== 'undefined') module.exports = { Sim, AC, vsOf, nLevel, stallBank, FT, KT };
