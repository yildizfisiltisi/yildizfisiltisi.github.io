// THE SONG: funk / tango / cha-cha from the same score, with a sung hook.
const path = require('path');
const { SR, Bus, reverb, pingpong } = require('./engine/audio/dsp');
const I = require('./engine/audio/instruments');
const MIX = require('./engine/audio/mix');
const Sing = require('./engine/audio/sing');
const sc = require('./score');
const { T, BEAT, DURATION, BARS, clock, ev, SONG } = sc;

const N = Math.ceil(DURATION * SR);
const bus = () => new Bus(N);
const drums = bus(), bass = bus(), keys = bus(), lead = bus(), vox = bus(), fx = bus(), verb = bus(), dly = bus();
const kicks = [];
const K = I.kick(), SN = I.snare(), CL = I.clap(), HC = I.hat(false, 11), HO = I.hat(true, 14), CR = I.crash(18);
const sh = [I.shaker(1, 15), I.shaker(0, 16)];
const last = BARS; // final chord bar

// ---------- groove ----------
if (SONG === 'moon') {
  // funk, 16ths: kick 0, 3(ish), 10; snare 4, 12; ghost notes; open hat on the &
  clock.eachStep(0, BARS, 16, (t, b, s) => {
    const intro = b < 2;
    if (!intro || b === 1) {
      if (s === 0 || s === 10 || (s === 7 && b % 2)) { drums.addMono(K, t, 0.9); kicks.push(t); }
      if (s === 4 || s === 12) { drums.addMono(SN, t, 0.55); drums.addMono(CL, t, 0.25); verb.addMono(SN, t, 0.12); }
      if (s === 9 || s === 15) drums.addMono(SN, t, 0.08);
    }
    drums.addMono(s % 4 === 2 ? HO : HC, t, s % 4 === 2 ? 0.1 : (s % 2 ? 0.08 : 0.15), 0.25);
  });
  // slap-style bass
  const pat = [[0, 0, 2], [3, 12, 1], [6, 0, 1], [8, 7, 1], [10, 10, 1], [11, 12, 1], [14, 0, 1]];
  for (let b = 1; b < BARS; b++) { const c = sc.chords[b]; for (const [st, iv, d] of pat) bass.addMono(I.bass(c.bass + 12 + iv, d * BEAT / 4 * 0.9, { bright: 0.8 }), T(b, st / 4), 0.6); }
  // e-piano stabs on the off-beats
  for (let b = 0; b < BARS; b++) for (const st of [2, 6, 11, 14]) for (const n of sc.chords[b].notes) { const x = I.epiano(n + 12, BEAT * 0.3); keys.addMono(x, T(b, st / 4), 0.16); verb.addMono(x, T(b, st / 4), 0.05); }
  // countdown blips, launch, landing
  ev.count.forEach((t, i) => fx.addMono(I.pulse(i < 3 ? 76 : 88, 0.18, { duty: 0.25 }), t, 0.2));
  fx.addMono(I.noiseSweep(T(1.5), 200, 6000, { q: 0.8, pink: true, shape: (x) => x * x }), T(8.5), 0.35);
  fx.addMono(I.subBoom(2.5), ev.launch, 0.8); drums.addMono(CR, ev.launch, 0.45);
  fx.addMono(I.boing(), ev.land - 0.02, 0.4); fx.addMono(I.thud(70, 0.1), ev.land, 0.7); drums.addMono(CR, ev.land, 0.35);
}

if (SONG === 'tango') {
  // tango: marcato on every beat, habanera bass, castanets
  const tick = (p) => I.woodTick(p);
  clock.eachStep(0, BARS, 16, (t, b, s) => {
    if (b < 1) return;
    if (s === 0 || s === 6 || s === 8 || s === 12) { drums.addMono(K, t, s === 0 ? 0.6 : 0.35); kicks.push(t); }
    if (s % 4 === 0) drums.addMono(tick(s === 0 ? 1.1 : 1), t, 0.18, -0.3);
    if (s === 14 || s === 15) drums.addMono(tick(1.4), t, 0.14, 0.3);
  });
  for (let b = 0; b < BARS; b++) {
    const c = sc.chords[b];
    for (const [st, d, iv] of [[0, 3, 0], [3, 1, 7], [4, 2, 12], [6, 2, 7]]) if (b > 0) bass.addMono(I.bass(c.bass + iv, d * BEAT / 2 * 0.85, { bright: 0.4 }), T(b, st / 2), 0.6);
    // marcato strings on each beat + accordion (harmonium) chord
    for (let q = 0; q < 4; q++) for (const n of c.notes) { const p = I.pizz(n + 12); keys.addMono(p, T(b, q), 0.12); }
    for (const n of c.notes) { const h = I.harmonium(n, BEAT * 4 * 0.95, { attack: 0.08 }); keys.addStereo(h.L, h.R, T(b), 0.05); }
  }
  ev.stomps.forEach((t) => { fx.addMono(I.thud(60, 0.12), t, 0.7); drums.addMono(SN, t, 0.4); });
  drums.addMono(CR, ev.ho, 0.4); fx.addMono(I.subBoom(1.6), ev.ho, 0.6); fx.addMono(CL, ev.ho, 0.5);
}

if (SONG === 'chacha') {
  // cha-cha: cowbell on beats, guiro, conga tumbao, the cha-cha-cha accent on 4-&-1
  const bell = I.bell(800, 0.25, 2, 1.5), congaH = I.tom(320, 0.15), congaL = I.tom(220, 0.2), timb = I.tom(480, 0.12);
  clock.eachStep(0, BARS, 8, (t, b, s) => {
    if (b < 1) { drums.addMono(sh[s % 2], t, 0.18); return; }
    if (s % 2 === 0) drums.addMono(bell, t, s === 0 ? 0.22 : 0.14, 0.3);
    drums.addMono(sh[s % 2], t, 0.16, -0.3);
    if (s === 0 || s === 4) { drums.addMono(K, t, 0.75); kicks.push(t); }
    if (s === 3) drums.addMono(congaH, t, 0.35, -0.2);
    if (s === 6 || s === 7) drums.addMono(congaL, t, 0.4, 0.2);
    if (s === 6 || s === 7) drums.addMono(timb, t, 0.25);
    if (s === 0 && b > 1) drums.addMono(timb, t, 0.2);
  });
  for (let b = 1; b < BARS; b++) { const c = sc.chords[b]; bass.addMono(I.bass(c.bass + 12, BEAT * 1.4), T(b, 0), 0.6); bass.addMono(I.bass(c.bass + 19, BEAT * 0.45), T(b, 1.5), 0.5); bass.addMono(I.bass(c.bass + 12, BEAT * 0.9), T(b, 3), 0.55); }
  // piano montuno: syncopated 8ths
  for (let b = 0; b < BARS; b++) for (const st of [0, 2, 3, 5, 7]) for (const n of sc.chords[b].notes) keys.addMono(I.epiano(n + 12, BEAT * 0.35, { index: 1.6 }), T(b, st / 2), 0.13);
  ev.woofs.forEach((t) => { fx.addMono(I.bwomp(), t, 0.4); drums.addMono(CR, t, 0.25); });
}

// ---------- the sung hook, doubled by a lead instrument ----------
for (const ln of sc.lines) {
  const x = Sing.line(ln.notes.map((n) => n.syl).join(' '), ln.notes, { type: 'alto', seed: ln.bar });
  vox.addMono(x, ln.notes[0].t - x.lead, 0.5);
  verb.addMono(x, ln.notes[0].t - x.lead, 0.12);
  for (const n of ln.notes) {
    const midi = n.midi + 12;
    let buf;
    if (SONG === 'moon') { const a = I.brassNote(midi, n.dur * 0.9); lead.addStereo(a.L, a.R, n.t, 0.18); dly.addStereo(a.L, a.R, n.t, 0.04); continue; }
    if (SONG === 'tango') buf = I.marimba(midi, { thock: 0.3 });
    else buf = I.pulse(midi, n.dur * 0.9, { duty: 0.5, vib: 0.3 });
    lead.addMono(buf, n.t, SONG === 'tango' ? 0.4 : 0.12); verb.addMono(buf, n.t, 0.1);
  }
}

// title sting in the intro + final chord
for (const n of sc.chords[last].notes) { const p = I.padNote(n, 1.8, { cutoff: 2000, attack: 0.02, release: 1 }); keys.addStereo(p.L, p.R, T(last), 0.12); }
bass.addMono(I.bass(sc.chords[last].bass + 12, 1.5, { sub: 1 }), T(last), 0.6);
drums.addMono(K, T(last), 0.9); drums.addMono(CR, T(last), 0.35);

MIX.sidechain([bass, keys], kicks, { depth: 0.25 });
const stems = { drums, bass, keys, lead, vox, fx, verb: reverb(verb, { room: 0.7, damp: 0.4 }), dly: pingpong(dly, BEAT * 0.75, 0.3, 3500) };
const GAIN = { drums: 0.55, bass: 0.65, keys: 0.9, lead: 1, vox: 1.5, fx: 0.8, verb: 1, dly: 1 };
const out = path.join(__dirname, 'out');
const mix = MIX.mixdown(stems, GAIN, { stemDir: process.env.STEMS ? out : null });
MIX.highpass(mix, 25);
MIX.fadeOut(mix, DURATION - 1.2, DURATION);
const M = MIX.master(mix, 0.8, undefined, { lufs: -14 });
MIX.writeWav(path.join(out, 'music.wav'), mix);
console.log(`wrote out/music.wav (${DURATION.toFixed(2)}s, ${M.lufs !== undefined ? M.lufs.toFixed(1) : '?'} LUFS)`);
