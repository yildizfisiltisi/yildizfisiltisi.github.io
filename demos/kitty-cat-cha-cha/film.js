// THE FILM: three scenes, one per SONG. Pure function of t.
(function () {
  const U = globalThis.U, G = globalThis.G, Ch = globalThis.Ch, S = globalThis.SCORE, Studio = globalThis.Studio;
  const { BEAT, ev, clock, T, SONG } = S;
  const { clamp, lerp, ease } = U;
  const W = G.W, H = G.H, SAFE = G.SAFE;
  const K = W / 1080;
  const GROUND = H * 0.62;
  const hop = (t, a) => a * Math.sin(Math.PI * clock.phase(t));
  const squash = (t) => Math.max(0, 1 - clock.phase(t) * 5);
  const bar = (t) => Math.floor(clock.beatAt ? clock.beatAt(t) / 4 : (t - 0.4) / (BEAT * 4));
  const flash = (t, t0, k = 10) => (t >= t0 ? Math.exp(-(t - t0) * k) : 0);

  // ---------- shared bits ----------
  function face(ctx, x, y, r, o = {}) {
    const e = r * 0.32, blink = o.blink ? 0.15 : 1;
    for (const sx of [-1, 1]) {
      G.ellipse(ctx, x + sx * e, y - r * 0.1, r * 0.11, r * 0.15 * blink, { fill: '#2A1E1A', lw: 0, seed: 3 });
      if (blink > 0.5) G.ellipse(ctx, x + sx * e + r * 0.03, y - r * 0.15, r * 0.035, r * 0.04, { fill: '#fff', lw: 0, seed: 4 });
      G.ellipse(ctx, x + sx * r * 0.52, y + r * 0.15, r * 0.13, r * 0.08, { fill: 'rgba(240,90,110,0.5)', lw: 0, seed: 5 });
    }
    if (o.open) G.ellipse(ctx, x, y + r * 0.2, r * 0.14, r * 0.16 * o.open, { fill: '#7A2530', lw: 3, seed: 6 });
    else G.line(ctx, [[x - r * 0.18, y + r * 0.15], [x, y + r * 0.26], [x + r * 0.18, y + r * 0.15]], { color: '#2A1E1A', lw: 5, seed: 7 });
  }
  const singing = (t) => S.sung.some((n) => t >= n.t && t < n.t + n.dur * 0.9);

  function lyrics(ctx, t) {
    const ln = S.lines.find((l) => t >= l.t0 - 0.15 && t < l.t1 - 0.05);
    if (!ln) return;
    const size0 = 86 * K, maxW = SAFE.w - 40 * K;
    const words = ln.show.split(' ');
    // wrap into max 2 rows
    const rows = []; let cur = '';
    for (const w of words) { const tryS = cur ? cur + ' ' + w : w; if (G.measure(ctx, tryS, size0) > maxW && cur) { rows.push(cur); cur = w; } else cur = tryS; }
    rows.push(cur);
    const sungN = ln.notes.filter((n) => t >= n.t).length, prog = sungN / ln.notes.length;
    const lastN = ln.notes.filter((n) => t >= n.t).pop();
    const kick = lastN ? 1 + 0.08 * flash(t, lastN.t, 12) : 1;
    const y0 = SONG === 'moon' ? SAFE.y + SAFE.h - 60 * K - (rows.length - 1) * size0 * 1.15 : SAFE.y + 330 * K;
    const total = rows.join('').length; let done = 0;
    const pop = ease.outBack(clamp((t - ln.t0 + 0.15) / 0.25), 2);
    rows.forEach((r, i) => {
      const y = y0 + i * size0 * 1.15, size = size0 * kick * pop;
      const w = G.measure(ctx, r, size), x = W / 2 - w / 2;
      G.text(ctx, r, x, y, { size, color: '#FFFFFF', stroke: '#2A1A40', strokeW: 14 * K });
      const frac = clamp((prog * total - done) / r.length);
      if (frac > 0) { ctx.save(); ctx.beginPath(); ctx.rect(x - 10, y - size * 1.2, w * frac + 10, size * 2); ctx.clip(); G.text(ctx, r, x, y, { size, color: '#FFD23F', stroke: '#2A1A40', strokeW: 14 * K }); ctx.restore(); }
      done += r.length;
    });
  }

  function title(ctx, t) {
    if (t > T(2)) return;
    const a = ease.outBack(clamp((t - 0.3) / 0.5), 2.2) * (1 - clamp((t - T(2) + 0.4) / 0.4));
    if (a <= 0) return;
    const size = 120 * K * a * (1 + 0.05 * squash(t));
    const words = S.C.title.split(' ');
    words.forEach((w, i) => {
      const y = SAFE.y + 170 * K + i * size * 1.05;
      G.text(ctx, w, W / 2, y, { size, align: 'center', color: ['#FFD23F', '#FF7AA2', '#7FE0FF'][i % 3], stroke: '#2A1A40', strokeW: 18 * K, });
    });
  }

  // ---------- BOOM BOOM MOON ----------
  const stars = Array.from({ length: 90 }, (_, i) => ({ x: U.hash(i, 1) * W, y: U.hash(i, 2) * H, r: 2 + U.hash(i, 3) * 4 }));
  function moonScene(ctx, t) {
    const flying = t >= ev.launch && t < ev.land, onMoon = t >= ev.land;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0E0B33'); g.addColorStop(1, onMoon ? '#2B2460' : '#3B2F7A');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const scroll = flying ? (t - ev.launch) * 1400 * K : 0;
    for (const s of stars) {
      const y = (s.y + scroll) % H;
      const tw = 0.6 + 0.4 * Math.sin(t * 3 + s.x);
      ctx.globalAlpha = tw; ctx.fillStyle = '#FFF6D8'; ctx.fillRect(s.x, y, s.r, flying ? s.r * 6 : s.r); ctx.globalAlpha = 1;
    }
    // the moon: far away, grows while flying, becomes the ground
    if (!onMoon) {
      const grow = flying ? ease.inCubic(clamp((t - ev.launch) / (ev.land - ev.launch))) : 0;
      const R = (150 + grow * 900) * K * (1 + 0.04 * squash(t));
      const my = lerp(SAFE.y + 330 * K, SAFE.y + 120 * K, grow);
      G.ellipse(ctx, W * 0.7 - grow * W * 0.2, my, R, R, { fill: '#F4E7B8', lw: 6, seed: 2, hatch: { color: 'rgba(150,120,60,0.15)', gap: 10 } });
      for (let i = 0; i < 4; i++) G.ellipse(ctx, W * 0.7 - grow * W * 0.2 + (U.hash(i, 9) - 0.5) * R, my + (U.hash(i, 8) - 0.5) * R, R * 0.13, R * 0.1, { fill: '#DCCB92', lw: 3, seed: 10 + i });
      face(ctx, W * 0.7 - grow * W * 0.2, my + R * 0.1, R * 0.7, { open: singing(t) ? 0.8 : 0 });
    }
    // ground
    if (!flying) {
      if (onMoon) {
        G.poly(ctx, [[-50, GROUND], [W * 0.3, GROUND - 30 * K], [W * 0.7, GROUND - 10 * K], [W + 50, GROUND - 40 * K], [W + 50, H + 50], [-50, H + 50]], { fill: '#E9DDB0', lw: 6, seed: 4, hatch: { color: 'rgba(120,100,50,0.18)', gap: 9 } });
        G.ellipse(ctx, W * 0.2, GROUND + 120 * K, 90 * K, 25 * K, { fill: '#CDBE8C', lw: 4, seed: 11 });
        G.ellipse(ctx, W * 0.8, GROUND + 220 * K, 120 * K, 30 * K, { fill: '#CDBE8C', lw: 4, seed: 12 });
        // Earth in the sky
        G.ellipse(ctx, W * 0.25, SAFE.y + 260 * K, 70 * K, 70 * K, { fill: '#3D8FD8', lw: 5, seed: 13 });
        G.ellipse(ctx, W * 0.23, SAFE.y + 245 * K, 30 * K, 22 * K, { fill: '#5FBF6A', lw: 3, seed: 14 });
      } else {
        G.poly(ctx, [[-50, GROUND], [W + 50, GROUND], [W + 50, H + 50], [-50, H + 50]], { fill: '#4FA36B', lw: 6, seed: 4, hatch: { color: 'rgba(0,0,0,0.12)', gap: 9 } });
      }
    }
    // rocket
    let ry = GROUND, rx = W * 0.5;
    if (flying) ry = lerp(GROUND, H * 0.52, ease.outCubic(clamp((t - ev.launch) / 0.8))) + Math.sin(t * 20) * 4;
    if (t >= ev.launch - 0.0 && t < ev.launch + 0.8) ry -= 0; // lift handled by lerp
    if (onMoon) ry = lerp(H * 0.52, GROUND, ease.outBounce(clamp((t - ev.land) / 0.25)));
    const shake = t >= ev.count[0] && t < ev.launch ? U.noise1(t * 40, 3) * 6 * K * clamp((t - ev.count[0]) / (ev.launch - ev.count[0])) : 0;
    rocket(ctx, rx + shake, ry, t, flying || (t >= ev.launch - 0.05 && t < ev.land));
    // animals: outside before launch and on the moon, in the windows while flying
    if (!flying) {
      const low = onMoon ? 2.2 : 1;
      const hy = (ph) => hop(t + ph, 50 * K * low);
      Ch.dog(ctx, { x: W * 0.18, y: GROUND - hy(0), s: 1.7 * K, color: '#C98A4B', t, happy: 1, pose: 'stand', bark: singing(t) ? 1 : 0 });
      Ch.cat(ctx, { x: W * 0.82, y: GROUND - hy(BEAT / 2), s: 1.7 * K, color: '#F2A33C', t, happy: 1, meow: singing(t) ? 1 : 0, look: -1 });
      Ch.bird(ctx, { x: W * (0.5 + 0.12 * Math.sin(t * 2)), y: GROUND - 700 * K - hy(0) * 0.5, s: 1.5 * K, color: '#5BC0EB', t, flap: Math.sin(t * 18), sing: singing(t) ? 1 : 0 });
    }
    // countdown numbers
    ev.count.forEach((tc, i) => {
      const a = t - tc; if (a < 0 || a > BEAT * 0.95) return;
      const sz = 260 * K * ease.outBack(clamp(a / 0.15), 3);
      G.text(ctx, i < 3 ? String(3 - i) : 'GO!', W / 2, SAFE.y + 420 * K, { size: sz, align: 'center', color: i < 3 ? '#FFD23F' : '#FF5C7A', stroke: '#2A1A40', strokeW: 18 * K, alpha: 1 - a / BEAT });
    });
  }
  function rocket(ctx, x, y, t, fire) {
    const s = K * 1.5, w = 150 * s, h = 340 * s, top = y - h - 60 * s;
    if (fire) {
      const f = 1 + 0.25 * U.noise1(t * 30, 5);
      G.ellipse(ctx, x, y + 40 * s * f, 60 * s, 130 * s * f, { fill: '#FF7A2F', lw: 0, seed: 20 });
      G.ellipse(ctx, x, y + 20 * s * f, 32 * s, 80 * s * f, { fill: '#FFE066', lw: 0, seed: 21 });
    }
    G.poly(ctx, [[x - w / 2 - 50 * s, y], [x - w / 2, y - 120 * s], [x - w / 2, y]], { fill: '#E84A5F', lw: 5, seed: 22 });
    G.poly(ctx, [[x + w / 2 + 50 * s, y], [x + w / 2, y - 120 * s], [x + w / 2, y]], { fill: '#E84A5F', lw: 5, seed: 23 });
    G.rrect(ctx, x - w / 2, top + 60 * s, w, h, 40 * s, { fill: '#F4F1EA', lw: 6, seed: 24 });
    G.poly(ctx, [[x - w / 2, top + 80 * s], [x, top - 60 * s], [x + w / 2, top + 80 * s]], { fill: '#E84A5F', lw: 6, seed: 25 });
    const who = [['dog', '#C98A4B'], ['cat', '#F2A33C'], ['bird', '#5BC0EB']];
    who.forEach(([k, col], i) => {
      const wy = top + 150 * s + i * 95 * s, r = 36 * s;
      G.ellipse(ctx, x, wy, r, r, { fill: '#8FD3FF', lw: 5, seed: 30 + i });
      if (fire) { G.ellipse(ctx, x, wy + 4 * s, r * 0.7, r * 0.7, { fill: col, lw: 3, seed: 40 + i }); face(ctx, x, wy + 4 * s, r * 0.7, { open: singing(t) ? 0.8 : 0 }); }
    });
  }

  // ---------- MANGO TANGO ----------
  function fruit(ctx, x, y, kind, o) {
    const r = (o.r || 110) * K;
    ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.scale(o.sx || 1, o.sy || 1);
    // legs + arms
    G.limb(ctx, [[-r * 0.35, -r * 0.2], [-r * 0.45 - (o.step || 0) * r * 0.3, r * 0.5], [-r * 0.6 - (o.step || 0) * r * 0.3, r * 0.95]], { color: '#3A2A20', lw: 9 * K });
    G.limb(ctx, [[r * 0.35, -r * 0.2], [r * 0.45 + (o.step || 0) * r * 0.3, r * 0.5], [r * 0.6 + (o.step || 0) * r * 0.3, r * 0.95]], { color: '#3A2A20', lw: 9 * K });
    const arm = o.arm || 0;
    G.limb(ctx, [[-r * 0.8, -r * 1.1], [-r * 1.3, -r * 1.3 - arm * r * 0.5], [-r * 1.5, -r * 1.7 - arm * r * 0.6]], { color: '#3A2A20', lw: 9 * K });
    G.limb(ctx, [[r * 0.8, -r * 1.1], [r * 1.3, -r * 1.3 + arm * r * 0.3], [r * 1.55, -r * 1.5 + arm * r * 0.4]], { color: '#3A2A20', lw: 9 * K });
    const cy = -r * 1.05;
    if (kind === 'mango' || kind === 'mango2') {
      G.ellipse(ctx, 0, cy, r * 0.95, r * 1.1, { fill: kind === 'mango' ? '#FFB627' : '#FF8C42', lw: 6, seed: 50, hatch: { color: 'rgba(200,60,20,0.18)', gap: 10 } });
      G.ellipse(ctx, r * 0.2, cy - r * 1.15, r * 0.35, r * 0.14, { fill: '#4CAF50', lw: 4, seed: 51 });
      if (kind === 'mango') { G.ellipse(ctx, r * 0.6, cy - r * 0.85, r * 0.16, r * 0.16, { fill: '#E63946', lw: 3, seed: 52 }); }
      else { G.ellipse(ctx, 0, cy - r * 1.05, r * 0.55, r * 0.12, { fill: '#2A1E1A', lw: 3, seed: 53 }); G.rrect(ctx, -r * 0.35, cy - r * 1.45, r * 0.7, r * 0.42, 8, { fill: '#2A1E1A', lw: 3, seed: 54 }); }
    } else if (kind === 'banana') {
      G.poly(ctx, [[-r * 0.5, cy - r], [-r * 0.2, cy - r * 1.2], [r * 0.6, cy - r * 0.2], [r * 0.4, cy + r * 0.9], [-r * 0.6, cy + r * 0.8], [-r * 0.2, cy]], { fill: '#FFE14D', lw: 6, seed: 55 });
    } else if (kind === 'straw') {
      G.poly(ctx, [[-r * 0.9, cy - r * 0.7], [r * 0.9, cy - r * 0.7], [0, cy + r]], { fill: '#E63946', lw: 6, seed: 56 });
      G.ellipse(ctx, 0, cy - r * 0.75, r * 0.7, r * 0.22, { fill: '#4CAF50', lw: 4, seed: 57 });
      for (let i = 0; i < 7; i++) G.ellipse(ctx, (U.hash(i, 1) - 0.5) * r, cy - r * 0.4 + U.hash(i, 2) * r * 0.8 * (1 - Math.abs(U.hash(i, 1) - 0.5)), 4 * K, 6 * K, { fill: '#FFE14D', lw: 0, seed: 58 + i });
    } else if (kind === 'apple') {
      G.ellipse(ctx, 0, cy, r * 1, r * 0.95, { fill: '#7BC950', lw: 6, seed: 60 });
      G.line(ctx, [[0, cy - r * 0.9], [r * 0.1, cy - r * 1.3]], { color: '#5A3A20', lw: 7 * K, seed: 61 });
    }
    face(ctx, 0, cy, r * 0.75, { open: o.open, blink: o.blink });
    ctx.restore();
  }
  function tangoScene(ctx, t) {
    ctx.fillStyle = '#3B0A1E'; ctx.fillRect(0, 0, W, H);
    // spotlight + floor
    const gl = ctx.createRadialGradient(W / 2, GROUND - 200 * K, 50, W / 2, GROUND - 200 * K, W * 0.9);
    gl.addColorStop(0, 'rgba(255,200,120,0.55)'); gl.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) G.poly(ctx, [[i * W / 8 - 40, GROUND], [(i + 1) * W / 8 - 40, GROUND], [(i + 1) * W / 8 - 40 + (i - 4) * 30, H + 20], [i * W / 8 - 40 + (i - 4) * 30, H + 20]], { fill: i % 2 ? '#2A1410' : '#F2E2C4', lw: 3, seed: 70 + i });
    // curtains
    for (const side of [-1, 1]) {
      const cx = side < 0 ? 0 : W;
      G.poly(ctx, [[cx, 0], [cx - side * -W * 0.2, 0], [cx - side * -W * 0.08, H * 0.5], [cx - side * -W * 0.14, H], [cx, H]].map(([x, y]) => [side < 0 ? x : x, y]), { fill: '#B5172F', lw: 5, seed: 80 + side, hatch: { color: 'rgba(0,0,0,0.2)', gap: 14, angle: 1.4 } });
    }
    // castanet sparkles on the beat
    const b = bar(t), ph = clock.phase(t), beatK = squash(t);
    const inHook = (b >= 2 && b < 6) || b >= 10;
    // mango couple: tango sway, dip on "bam-ba-lam"
    const sway = Math.sin(Math.PI * 2 * (t - 0.4) / (BEAT * 4));
    const dip = (b === 3 || b === 5 || b === 11 || b === 13) ? ease.inOutQuad(clamp((t - T(b)) / BEAT)) * (1 - clamp((t - T(b, 3)) / BEAT)) : 0;
    const cx = W / 2 + sway * 90 * K;
    const sing = singing(t) ? 0.8 : 0;
    fruit(ctx, cx - 170 * K, GROUND + 120 * K, 'mango2', { r: 170, rot: -0.15 * sway - dip * 0.15, step: inHook ? sway : 0, arm: 1, open: sing, sy: 1 - 0.06 * beatK });
    fruit(ctx, cx + 170 * K, GROUND + 120 * K - dip * 20 * K, 'mango', { r: 160, rot: 0.15 * sway + dip * 0.6, step: inHook ? -sway : 0, arm: 1, open: sing, sy: 1 - 0.06 * beatK });
    // supporting fruits (verse solos)
    const slide = b === 6 ? ease.inOutQuad(clamp((t - T(6)) / (BEAT * 4))) : b > 6 ? 1 : 0;
    fruit(ctx, W * 0.16 - slide * 40 * K, GROUND + 260 * K - hop(t, 30 * K), 'banana', { r: 100, rot: b === 6 ? -0.4 * Math.sin(t * 6) : 0.1 * sway, open: b === 6 ? sing : 0, arm: b === 6 ? 1 : 0 });
    const spin = b === 7 ? (t - T(7)) / (BEAT * 4) * Math.PI * 2 : 0;
    fruit(ctx, W * 0.84, GROUND + 260 * K - hop(t + BEAT / 2, 30 * K), 'straw', { r: 100, rot: 0.08 * Math.sin(spin * 2), sx: Math.cos(spin), open: b === 7 ? sing : 0, arm: 1 });
    let stompY = 0; for (const ts of ev.stomps) stompY = Math.max(stompY, flash(t, ts, 14));
    fruit(ctx, W * 0.5, GROUND + 330 * K, 'apple', { r: 90, sy: 1 - 0.25 * stompY, sx: 1 + 0.2 * stompY, open: b === 8 ? sing : 0, arm: b >= 8 ? 1 : 0 });
    // "HO!" burst
    const ho = flash(t, ev.ho, 3);
    if (ho > 0.05 && t < T(10)) { G.rays(ctx, W / 2, GROUND - 200 * K, { n: 16, r0: 150 * K, r1: 900 * K, color: '#FFD23F', lw: 8 * K, alpha: ho, spin: t }); G.text(ctx, 'HO!', W / 2, SAFE.y + 620 * K, { size: 220 * K * (1 + 0.2 * flash(t, ev.ho, 10)), align: 'center', color: '#FFD23F', stroke: '#3B0A1E', strokeW: 18 * K, alpha: ho }); }
    if (inHook) for (let i = 0; i < 6; i++) { const a = U.hash(i, Math.floor(clock.beatAt ? clock.beatAt(t) : t / BEAT)); G.star(ctx, W * (0.15 + 0.7 * a), SAFE.y + 250 * K + U.hash(i, 7) * 250 * K, 16 * K * beatK + 4, { fill: '#FFD23F' }); }
    return ph;
  }

  // ---------- KITTY CAT CHA-CHA ----------
  function chachaScene(ctx, t) {
    const b = bar(t), beatK = squash(t);
    ctx.fillStyle = '#2A1650'; ctx.fillRect(0, 0, W, H);
    // disco ball + beams
    const bx = W / 2, by = SAFE.y + 120 * K;
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 2 + Math.sin(t * 1.2 + i) * 0.7;
      ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = ['#FF5CA8', '#5CE1FF', '#FFE45C'][i % 3];
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.08) * H, by + Math.sin(a - 0.08) * H); ctx.lineTo(bx + Math.cos(a + 0.08) * H, by + Math.sin(a + 0.08) * H); ctx.fill(); ctx.restore();
    }
    G.ellipse(ctx, bx, by, 60 * K, 60 * K, { fill: '#D8D8E8', lw: 5, seed: 90, hatch: { color: 'rgba(80,80,120,0.4)', gap: 12 } });
    // dance floor tiles light up on the beat
    const rows = 4, cols = 6, beatN = Math.floor(clock.beatAt ? clock.beatAt(t) : t / BEAT);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const y0 = GROUND + r * (H - GROUND) / rows, y1 = y0 + (H - GROUND) / rows;
      const on = U.hash(r, c, beatN) > 0.55;
      const col = on ? ['#FF5CA8', '#5CE1FF', '#FFE45C', '#8CFF7A'][(r + c + beatN) % 4] : '#3C2470';
      G.poly(ctx, [[c * W / cols, y0], [(c + 1) * W / cols, y0], [(c + 1) * W / cols, y1], [c * W / cols, y1]], { fill: col, lw: 3, seed: 100 + r * 10 + c, alpha: on ? 0.6 + 0.4 * beatK : 1 });
    }
    // cha-cha-cha accents: the 4-&-1 → everyone squashes
    const chaT = [];
    for (let k = 1; k <= S.BARS; k++) chaT.push(T(k - 1, 3), T(k - 1, 3.5), T(k, 0));
    let cha = 0; for (const c of chaT) cha = Math.max(cha, flash(t, c, 12));
    const sing = singing(t) ? 1 : 0;
    const cat = (x, s, col, ph, o = {}) => {
      const y = GROUND + 60 * K - hop(t + ph, 40 * K) - (o.jump || 0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.scale(o.sx || 1, 1 - 0.12 * cha);
      Ch.cat(ctx, { x: 0, y: 0, s: s * K, color: col, t, happy: 1, meow: o.meow ?? sing, look: o.look || 0 });
      ctx.restore();
    };
    const spin = b === 7 ? (t - T(7)) / (BEAT * 2) * Math.PI * 2 : 0;
    const jump = b === 8 ? Math.max(0, Math.sin(Math.PI * clamp((t - T(8, 2)) / (BEAT * 2)))) * 300 * K : 0;
    const babyX = lerp(W * 0.5, W * 0.36, ease.inOutQuad(clamp((t - ev.dog) / 0.4))) + (b === 6 ? Math.sin((t - T(6)) * 3) * 120 * K : 0);
    cat(W * 0.17, 2.2, '#8A8A9A', 0, { jump, meow: b === 8 || b < 6 || b > 9 ? sing : 0 });
    cat(W * 0.83, 2.0, '#F2A33C', BEAT / 2, { sx: Math.cos(spin), meow: b === 7 || b < 6 || b > 9 ? sing : 0, look: -1 });
    cat(babyX, 1.4, '#FFFFFF', BEAT / 4, { meow: b === 6 || b < 6 || b > 9 ? sing : 0 });
    // the dog slides in on WOOF
    if (t >= ev.dog - 0.2) {
      const inP = ease.outBack(clamp((t - ev.dog + 0.2) / 0.35), 1.5);
      const dx = lerp(W + 200 * K, W * 0.63, inP), dy = GROUND + 90 * K - hop(t, 35 * K);
      Ch.dog(ctx, { x: dx, y: dy, s: 1.7 * K, color: '#C98A4B', t, happy: 1, pose: 'stand', bark: (t < T(10) || (b >= 12)) ? sing : 0 });
    }
    // "WOOF!" text
    ev.woofs.forEach((tw, i) => { const a = t - tw; if (a < 0 || a > 0.5) return; G.text(ctx, 'WOOF!', W * (0.62 + i * 0.1), SAFE.y + 600 * K + i * 90 * K, { size: 140 * K * ease.outBack(clamp(a / 0.12), 3), align: 'center', color: '#FFE45C', stroke: '#2A1650', strokeW: 14 * K, alpha: 1 - a / 0.5, }); });
    // CHA CHA CHA pop words
    if ((b >= 2 && b < 6) || b >= 10) chaT.forEach((c, i) => { const a = t - c; if (a < 0 || a > 0.35 || c < T(2)) return; G.text(ctx, 'CHA!', W * [0.25, 0.5, 0.75][i % 3], SAFE.y + 560 * K, { size: 110 * K * ease.outBack(clamp(a / 0.1), 3), align: 'center', color: ['#FF5CA8', '#5CE1FF', '#FFE45C'][i % 3], stroke: '#2A1650', strokeW: 12 * K, alpha: 1 - a / 0.35 }); });
  }

  Studio.film({
    draw(ctx, t) {
      if (SONG === 'moon') moonScene(ctx, t);
      else if (SONG === 'tango') tangoScene(ctx, t);
      else chachaScene(ctx, t);
      const f = SONG === 'moon' ? Math.max(flash(t, ev.launch, 8), flash(t, ev.land, 10)) : SONG === 'tango' ? flash(t, ev.ho, 10) : flash(t, ev.dog, 10);
      if (f > 0.01) { ctx.fillStyle = `rgba(255,250,235,${0.7 * f})`; ctx.fillRect(0, 0, W, H); }
      title(ctx, t);
      lyrics(ctx, t);
      if (t > S.ev.end) { const a = clamp((t - S.ev.end) / 0.4); G.text(ctx, S.C.title + '!', W / 2, SAFE.y + 260 * K, { size: 100 * K * ease.outBack(a, 2), align: 'center', color: '#FFD23F', stroke: '#2A1A40', strokeW: 16 * K }); }
    },
    post: { paper: 0.3, vignette: 0.3, grain: 0.04 },
  });
})();
