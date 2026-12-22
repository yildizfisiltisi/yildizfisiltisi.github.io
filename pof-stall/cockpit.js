// Gösterge paneli: ön camın altı, 2B canvas. Paneli uçağa sabit olduğu için ekranda da sabit durur.
function createCockpit(cv) {
  const c = cv.getContext('2d'), base = document.createElement('canvas'), b = base.getContext('2d');
  let W = 0, H = 0, R = 0, g = {}, top = 0, glass = true, land = null, tile = 8000, last = null, trk = [], ep = -1, tt = 0;
  const F = (px, w = 600) => `${w} ${px}px "Barlow Semi Condensed",Barlow,Arial,sans-serif`;
  const rad = d => (d - 90) * Math.PI / 180;
  const asi = v => clamp(v < 40 ? v * .75 : 30 + (v - 40) * 2.25, 0, 345), vsi = f => 270 + clamp(f, -2000, 2000) * .08;
  const at = (x, y, r, d) => [x + r * Math.cos(rad(d)), y + r * Math.sin(rad(d))];

  function dial(x, y, name) {
    const q = b.createLinearGradient(x, y - R * 1.1, x, y + R * 1.1); q.addColorStop(0, '#55585c'); q.addColorStop(1, '#1b1d1f');
    b.fillStyle = q; b.beginPath(); b.arc(x, y, R * 1.09, 0, 7); b.fill();
    b.fillStyle = '#0c0d0e'; b.beginPath(); b.arc(x, y, R, 0, 7); b.fill();
    if (name) { b.fillStyle = '#c9ccce'; b.font = F(R * .15, 500); b.textAlign = 'center'; b.textBaseline = 'middle'; name.split('\n').forEach((t, i) => b.fillText(t, x, y - R * .36 + i * R * .16)); }
  }
  const ticks = (x, y, list, f, len, lab, r = .95) => { b.strokeStyle = b.fillStyle = '#fff'; b.textAlign = 'center'; b.textBaseline = 'middle'; for (const v of list) { const d = f(v); b.lineWidth = Math.max(1, R * (lab ? .03 : .016)); b.beginPath(); b.moveTo(...at(x, y, R * r, d)); b.lineTo(...at(x, y, R * (r - len), d)); b.stroke(); if (lab) { b.font = F(R * .21); b.fillText(lab(v), ...at(x, y, R * (r - len - .15), d)); } } };
  const seq = (a, z, s) => Array.from({ length: Math.round((z - a) / s) + 1 }, (_, i) => a + i * s);
  const band = (k, x, y, r, w, a, z, col) => { k.strokeStyle = col; k.lineWidth = w; k.beginPath(); k.arc(x, y, r, rad(a), rad(z)); k.stroke(); };

  function resize(w, h, dpr) {
    W = w; H = h; for (const k of [cv, base]) { k.width = w * dpr; k.height = h * dpr; } c.setTransform(dpr, 0, 0, dpr, 0, 0); b.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(w / 6.9, h * .128); const gx = Math.min(w / 3, R * 2.5), ph = R * 5.55; top = h - ph;
    const y1 = top + R * 1.62, y2 = y1 + R * 2.3, xs = [-1, 0, 1].map(i => w / 2 + i * gx);
    g = { asi: [xs[0], y1], ai: [xs[1], y1], alt: [xs[2], y1], tc: [xs[0], y2], hi: [xs[1], y2], vsi: [xs[2], y2] };
    b.clearRect(0, 0, w, h);
    // motor kaportası
    let q = b.createLinearGradient(0, top - R * .75, 0, top + R * .3); q.addColorStop(0, '#fbfaf6'); q.addColorStop(1, '#b9bcc0');
    b.fillStyle = q; b.beginPath(); b.moveTo(w * .14, top + R); b.bezierCurveTo(w * .2, top - R * .65, w * .4, top - R * .78, w * .58, top - R * .78); b.bezierCurveTo(w * .78, top - R * .78, w * .94, top - R * .6, w, top + R); b.fill();
    b.strokeStyle = '#a7abb0'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(w * .585, top - R * .78); b.lineTo(w * .6, top + R); b.stroke();
    // direkler ve tavan
    b.fillStyle = '#2b2e31'; b.beginPath(); b.moveTo(0, 0); b.lineTo(w, 0); b.lineTo(w, R * .2); b.quadraticCurveTo(w * .5, R * .02, R * .34, R * .26); b.lineTo(R * .16, top + R); b.lineTo(0, top + R); b.fill();
    b.beginPath(); b.moveTo(w, 0); b.lineTo(w - R * .22, R * .1); b.lineTo(w - R * .1, top + R); b.lineTo(w, top + R); b.fill();
    // siperlik + panel
    b.fillStyle = '#17191b'; b.beginPath(); b.moveTo(0, top + R * .32); b.quadraticCurveTo(w / 2, top - R * .34, w, top + R * .32); b.lineTo(w, h); b.lineTo(0, h); b.fill();
    q = b.createLinearGradient(0, top + R * .3, 0, h); q.addColorStop(0, '#34383c'); q.addColorStop(.2, '#4a4f54'); q.addColorStop(1, '#3a3e42');
    b.fillStyle = q; b.beginPath(); b.moveTo(0, top + R * .62); b.quadraticCurveTo(w / 2, top + R * .1, w, top + R * .62); b.lineTo(w, h); b.lineTo(0, h); b.fill();
    if (glass) { screens(); return; }
    dial(...g.asi, 'HIZ\nKNOTS'); { const [x, y] = g.asi; band(b, x, y, R * .89, R * .08, asi(48), asi(129), '#1fa046'); band(b, x, y, R * .89, R * .08, asi(129), asi(163), '#f2c200'); band(b, x, y, R * .79, R * .06, asi(40), asi(85), '#fff'); ticks(x, y, seq(40, 170, 10), asi, .1); ticks(x, y, seq(40, 160, 20), asi, .17, v => v); ticks(x, y, [163], asi, .2); b.strokeStyle = '#ff2b2b'; b.lineWidth = R * .05; b.beginPath(); b.moveTo(...at(x, y, R * .96, asi(163))); b.lineTo(...at(x, y, R * .74, asi(163))); b.stroke(); }
    dial(...g.ai); dial(...g.alt, 'İRTİFA'); ticks(...g.alt, seq(0, 49, 1), v => v * 7.2, .07); ticks(...g.alt, seq(0, 9, 1), v => v * 36, .13, v => v);
    dial(...g.tc); dial(...g.hi);
    dial(...g.vsi); ticks(...g.vsi, seq(-2000, 2000, 100), vsi, .07); ticks(...g.vsi, seq(-2000, 2000, 500), vsi, .14, v => Math.abs(v / 100)); { const [x, y] = g.vsi; b.font = F(R * .15, 500); b.fillStyle = '#c9ccce'; b.fillText('×100', x + R * .05, y - R * .3); }
  }
  // Garmin G1000 tarzı iki ekran: solda PFD, sağda hareketli harita (MFD)
  function screens() {
    const y = top + R * .78, h = H - R * .5 - y, m = R * .16, gap = R * .14, w = W - 2 * m - gap, pw = w * .57;
    g.pfd = [m, y, pw, h]; g.mfd = [m + pw + gap, y, w - pw, h];
    for (const [x, yy, ww, hh] of [g.pfd, g.mfd]) { b.fillStyle = '#0d0f11'; b.strokeStyle = '#5b6067'; b.lineWidth = 1.5; b.beginPath(); b.roundRect(x - 5, yy - 5, ww + 10, hh + 10, 7); b.fill(); b.stroke(); }
  }
  const T2 = (t, x, y, px, col = '#fff', al = 'center', w = 600) => { c.font = F(px, w); c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y); };
  const rect = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

  function pfd(sim) {
    const [x, y, w, h] = g.pfd, u = Math.min(w / 300, h / 330), fs = Math.max(12, 14 * u), cx = x + w * .49, cy = y + h * .33;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    // yapay ufuk tüm ekranı kaplar
    const pp = 4.6 * u; c.save(); c.translate(cx, cy); c.rotate(sim.bank * D2R); c.save(); c.translate(0, clamp(sim.pitch, -34, 34) * pp);
    let q = c.createLinearGradient(0, -160 * u, 0, 0); q.addColorStop(0, '#0a50b4'); q.addColorStop(1, '#4f9fe6'); rect(-w * 2, -h * 4, w * 4, h * 4, q);
    q = c.createLinearGradient(0, 0, 0, 170 * u); q.addColorStop(0, '#8a5f33'); q.addColorStop(1, '#4f3316'); rect(-w * 2, 0, w * 4, h * 4, q); rect(-w * 2, -1, w * 4, 2, '#fff');
    for (let p = -40; p <= 40; p += 5) if (p && Math.abs(p + -sim.pitch) < 15) { const l = (p % 10 ? 14 : 28) * u; rect(-l, -p * pp - .75, l * 2, 1.5, '#fff'); if (p % 10 === 0) { T2(Math.abs(p), l + 11 * u, -p * pp, fs * .85); T2(Math.abs(p), -l - 11 * u, -p * pp, fs * .85); } }
    c.restore(); const rr = 82 * u; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, rr, rad(-60), rad(60)); c.stroke();
    for (const a of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) { c.lineWidth = a % 30 ? 1.3 : 2.6; c.beginPath(); c.moveTo(...at(0, 0, rr, a)); c.lineTo(...at(0, 0, rr + (a % 30 ? 6 : 10) * u, a)); c.stroke(); }
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -rr); c.lineTo(-5 * u, -rr - 9 * u); c.lineTo(5 * u, -rr - 9 * u); c.fill(); c.restore();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx, cy - rr + 1); c.lineTo(cx - 6 * u, cy - rr + 11 * u); c.lineTo(cx + 6 * u, cy - rr + 11 * u); c.fill();
    const skid = sim.mode === 'spin' ? 16 : sim.mode === 'stall' && !sim.ctl.antiYaw ? clamp(sim.t / 2.8, 0, 1) * 16 : 0; rect(cx - 7 * u + skid * u, cy - rr + 13 * u, 14 * u, 4 * u, '#fff');
    c.fillStyle = '#ffd400'; c.strokeStyle = '#000'; c.lineWidth = 1; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + s * 38 * u, cy + 15 * u); c.lineTo(cx + s * 22 * u, cy + 15 * u); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.rect(cx + s * 60 * u - 10 * u, cy - 2 * u, 20 * u, 4 * u); c.fill(); c.stroke(); }

    // şeritler
    const th = h * .56, ty = y + h * .05, tm = ty + th / 2, aw = 54 * u, k = 2.5 * u, vy = v => tm - (v - sim.V) * k, ax = x + 4;
    c.save(); c.beginPath(); c.rect(ax, ty, aw + 12 * u, th); c.clip(); rect(ax, ty, aw, th, '#10151acc');
    const bar2 = (a, z, col, wd, dx = 0) => rect(ax + aw - wd * u - dx * u, vy(z), wd * u, vy(a) - vy(z), col);
    bar2(48, 129, '#1fb14c', 5); bar2(129, 163, '#ffd400', 5); bar2(40, 85, '#fff', 2.5); bar2(0, sim.vs, '#ff2525', 9); bar2(sim.vs, sim.vs + 7, '#ffb020', 5);
    for (let v = Math.ceil((sim.V - 45) / 5) * 5; v < sim.V + 45; v += 5) if (v >= 20) { rect(ax + aw - 18 * u, vy(v) - .6, 8 * u, 1.3, '#fff'); if (v % 10 === 0) T2(v, ax + aw - 21 * u, vy(v), fs, '#fff', 'right'); }
    c.restore();
    const red = sim.horn, bw = 42 * u; c.fillStyle = red ? '#c21825' : '#000'; c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ax + 1, tm - 13 * u); c.lineTo(ax + bw - 7 * u, tm - 13 * u); c.lineTo(ax + bw, tm); c.lineTo(ax + bw - 7 * u, tm + 13 * u); c.lineTo(ax + 1, tm + 13 * u); c.closePath(); c.fill(); c.stroke(); T2(Math.round(sim.V), ax + bw - 9 * u, tm + 1, fs * 1.4, '#fff', 'right', 700);
    { const yv = clamp(vy(sim.vs), ty + 9 * u, ty + th - 9 * u); rect(ax + aw + 2, yv - 8 * u, 46 * u, 16 * u, '#c21825'); T2(`Vs ${Math.round(sim.vs)}`, ax + aw + 2 + 23 * u, yv + .5, fs * .92, '#fff', 'center', 700); }
    rect(ax, ty + th, aw, 17 * u, '#000'); T2('IAS KT', ax + aw / 2, ty + th + 9 * u, fs * .85, '#46d7ff');
    const ft = Math.max(0, sim.alt / FT), lw = 56 * u, vw = 17 * u, lx = x + w - lw - vw - 4, ka = .27 * u, ay = v => tm - (v - ft) * ka;
    c.save(); c.beginPath(); c.rect(lx, ty, lw + vw, th); c.clip(); rect(lx, ty, lw, th, '#10151acc'); rect(lx + lw + 1, ty, vw, th, '#10151a99');
    for (let v = Math.ceil((ft - 420) / 20) * 20; v < ft + 420; v += 20) { rect(lx, ay(v) - .6, (v % 100 ? 5 : 10) * u, 1.3, '#fff'); if (v % 100 === 0) T2(v, lx + lw - 3, ay(v), fs * .92, '#fff', 'right'); }
    const fpm = sim.vz / FT * 60; for (let v = -2; v <= 2; v++) { rect(lx + lw + 1, tm - v * th * .21 - .6, 6 * u, 1.3, '#fff'); if (v) T2(Math.abs(v), lx + lw + 12 * u, tm - v * th * .21, fs * .85); }
    { const yy = tm - clamp(fpm / 1000, -2.2, 2.2) * th * .21; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(lx + lw + 1, yy); c.lineTo(lx + lw + 8 * u, yy - 5 * u); c.lineTo(lx + lw + 8 * u, yy + 5 * u); c.fill(); } c.restore();
    c.fillStyle = '#000'; c.strokeStyle = '#fff'; c.beginPath(); c.rect(lx + 6 * u, tm - 13 * u, lw - 6 * u, 26 * u); c.fill(); c.stroke(); T2(Math.round(ft / 10) * 10, lx + lw - 3, tm + 1, fs * 1.22, '#fff', 'right', 700);
    rect(lx, ty + th, lw + vw, 17 * u, '#000'); T2(`${fpm < -50 ? '−' : ''}${Math.abs(Math.round(fpm / 50) * 50)} FPM`, lx + (lw + vw) / 2, ty + th + 9 * u, fs * .85, '#46d7ff');

    // HSI
    const hr = Math.min(h * .195, 62 * u), hy = y + h - hr - 5 * u; c.fillStyle = '#0c1116d9'; c.beginPath(); c.arc(cx, hy, hr + 3 * u, 0, 7); c.fill();
    c.save(); c.translate(cx, hy); c.rotate(-sim.hdg * D2R); for (let i = 0; i < 36; i++) { rect(-.7, -hr, 1.4, (i % 3 ? 4 : 8) * u, '#fff'); if (i % 3 === 0) T2({ 0: 'N', 9: 'E', 18: 'S', 27: 'W' }[i] || i, 0, -hr + 16 * u, fs * .92, i % 9 ? '#fff' : '#46d7ff'); c.rotate(10 * D2R); } c.restore();
    if (sim.mode === 'fly' && sim.bank > 1) { const a = clamp(sim.turnRate * 6, 0, 80); c.strokeStyle = '#e23cd8'; c.lineWidth = 4 * u; c.beginPath(); c.arc(cx, hy, hr + 1, rad(-a), rad(0)); c.stroke(); }
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx, hy - 11 * u); c.lineTo(cx + 3 * u, hy - 2 * u); c.lineTo(cx + 11 * u, hy + 3 * u); c.lineTo(cx + 3 * u, hy + 3 * u); c.lineTo(cx + 2 * u, hy + 9 * u); c.lineTo(cx - 2 * u, hy + 9 * u); c.lineTo(cx - 3 * u, hy + 3 * u); c.lineTo(cx - 11 * u, hy + 3 * u); c.lineTo(cx - 3 * u, hy - 2 * u); c.fill();
    rect(cx - 19 * u, hy - hr - 19 * u, 38 * u, 17 * u, '#000'); T2(String(Math.round(sim.hdg) || 360).padStart(3, '0') + '°', cx, hy - hr - 10 * u, fs * 1.05, '#fff', 'center', 700);
    // yük ve bank kutuları
    const by = y + h - 40 * u, cell = (xx, al, t, v, col = '#fff') => { T2(t, xx, by, fs * .88, '#46d7ff', al); T2(v, xx, by + 20 * u, fs * 1.45, col, al, 700); };
    cell(x + 8, 'left', 'YÜK', sim.n.toFixed(2).replace('.', ',') + ' g', sim.n > 1.05 ? '#ffd400' : '#fff'); cell(x + w - 8, 'right', 'BANK', Math.round(Math.abs(sim.bank)) + '°');
    if (sim.horn) { rect(cx - 34 * u, cy + 26 * u, 68 * u, 22 * u, Math.sin(sim.time * 16) > -.3 ? '#e01522' : '#5c0a10'); T2(sim.mode === 'spin' ? 'SPIN' : 'STALL', cx, cy + 37.5 * u, fs * 1.3, '#fff', 'center', 700); }
    c.restore();
  }

  function mfd(sim) {
    const [x, y, w, h] = g.mfd, u = Math.min(w / 220, h / 330), fs = Math.max(12, 14 * u), bar = 40 * u, my = y + bar, mh = h - bar, cx = x + w / 2, cy = my + mh * .56;
    if (ep !== sim.epoch) { ep = sim.epoch; trk = []; tt = -1; }
    if (sim.time - tt > .2) { tt = sim.time; trk.push([sim.x, sim.z, sim.mode === 'fly' ? sim.horn ? 1 : 0 : sim.mode === 'recover' ? 3 : 2]); if (trk.length > 900) trk.shift(); }
    const range = sim.mode === 'fly' && sim.bank > 8 ? clamp(sim.radius * 2.5, 500, 2600) : sim.mode === 'fly' ? 1500 : 500;
    last = last ? last + (range - last) * .03 : range; const s = mh * .5 / last;       // piksel / metre
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); rect(x, y, w, h, '#0b0e10');
    c.save(); c.beginPath(); c.rect(x, my, w, mh); c.clip(); c.translate(cx, cy); c.rotate(-sim.hdg * D2R); c.scale(s, s);
    if (land) { const ox = Math.floor((sim.x + tile / 2) / tile), oz = Math.floor((sim.z + tile / 2) / tile); for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { const px = (ox + a) * tile - tile / 2 - sim.x, pz = (oz + e) * tile - tile / 2 - sim.z, m = last * 1.6; if (px < m && px + tile > -m && pz < m && pz + tile > -m) c.drawImage(land, px, pz, tile, tile); } c.fillStyle = '#0009'; c.fillRect(-9e3, -9e3, 18e3, 18e3); }
    c.lineJoin = c.lineCap = 'round'; c.lineWidth = 3.2 / s * u; const CO = ['#fff', '#ffb020', '#ff3030', '#35d6a4'];
    for (let i = 1; i < trk.length;) { const k = trk[i][2]; c.strokeStyle = CO[k]; c.beginPath(); c.moveTo(trk[i - 1][0] - sim.x, trk[i - 1][1] - sim.z); while (i < trk.length && trk[i][2] === k) { c.lineTo(trk[i][0] - sim.x, trk[i][1] - sim.z); i++; } c.stroke(); }
    if (sim.mode === 'fly') { c.strokeStyle = '#ff4df0'; c.setLineDash([7 / s, 6 / s]); c.beginPath(); c.moveTo(0, 0); let hh = sim.hdg * D2R, px = 0, pz = 0; for (let i = 0; i < 40; i++) { hh -= sim.yawRate * D2R * .5; px += Math.sin(hh) * sim.vh * .5; pz -= Math.cos(hh) * sim.vh * .5; c.lineTo(px, pz); } c.stroke(); c.setLineDash([]); }
    c.restore();
    const nice = [100, 200, 500, 1000, 2000].reduce((a, v) => v < last * .85 ? v : a, 100); c.strokeStyle = '#ffffff8c'; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, nice * s, 0, 7); c.stroke(); { const t = nice + ' m', ly = cy - nice * s; rect(cx + 14 * u, ly - 8 * u, 44 * u, 16 * u, '#000b'); T2(t, cx + 36 * u, ly, fs * .9); }
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1; c.beginPath(); const Q = [[0, -13], [2.5, -4], [14, 1], [14, 4], [2.5, 3], [1.8, 9], [6, 12], [6, 14], [0, 12.5]]; Q.concat(Q.slice(1, -1).reverse().map(([a, e]) => [-a, e])).forEach(([a, e]) => c.lineTo(cx + a * u, cy + e * u)); c.closePath(); c.fill(); c.stroke();
    { const a = -sim.hdg, nx = x + w - 17 * u, ny = my + 19 * u; c.save(); c.translate(nx, ny); c.rotate(a * D2R); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -14 * u); c.lineTo(5 * u, -3 * u); c.lineTo(-5 * u, -3 * u); c.fill(); T2('N', 0, 5 * u, fs * .95, '#fff', 'center', 700); c.restore(); }
    rect(x, y, w, bar, '#0b0e10'); const cells = [['GS', Math.round(sim.vh / KT) + ' kt'], ['TRK', String(Math.round(sim.hdg) || 360).padStart(3, '0') + '°'], ['R', sim.mode === 'fly' && sim.bank > 3 ? (sim.radius < 1000 ? Math.round(sim.radius) + ' m' : (sim.radius / 1000).toFixed(1).replace('.', ',') + ' km') : '–']];
    cells.forEach(([t, v], i) => { const xx = x + w * (i + .5) / 3; T2(t, xx, y + 10 * u, fs * .85, '#46d7ff'); T2(v, xx, y + 27 * u, fs * 1.1, '#fff', 'center', 700); }); rect(x, my - 1, w, 1, '#5b6067');
    c.restore();
  }
  function needle(x, y, d, len, w, col = '#fff', tail = .2) { c.save(); c.translate(x, y); c.rotate(d * Math.PI / 180); c.fillStyle = col; c.shadowColor = '#000a'; c.shadowBlur = 4; c.beginPath(); c.moveTo(-w, R * tail); c.lineTo(-w, -R * len * .8); c.lineTo(0, -R * len); c.lineTo(w, -R * len * .8); c.lineTo(w, R * tail); c.fill(); c.restore(); }
  const hub = (x, y) => { c.fillStyle = '#26292c'; c.beginPath(); c.arc(x, y, R * .1, 0, 7); c.fill(); };
  const box = (x, y, t, col = '#fff') => { c.font = F(R * .23, 700); const w = R * .6; c.fillStyle = '#000'; c.strokeStyle = '#6a6e72'; c.lineWidth = 1; c.beginPath(); c.roundRect(x - w / 2, y - R * .16, w, R * .3, 3); c.fill(); c.stroke(); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y + R * .015); };

  function draw(sim) {
    c.clearRect(0, 0, W, H); c.drawImage(base, 0, 0, W, H);
    if (glass) { pfd(sim); mfd(sim); }
    else analog(sim);
    controls(sim);
  }
  function analog(sim) {
    let [x, y] = g.asi;                                        // ASI + anlık stall sınırı
    band(c, x, y, R * 1.045, R * .1, 0, asi(sim.vs), '#ff3b3b');
    c.strokeStyle = '#ff3b3b'; c.lineWidth = R * .06; c.beginPath(); c.moveTo(...at(x, y, R * 1.1, asi(sim.vs))); c.lineTo(...at(x, y, R * .62, asi(sim.vs))); c.stroke();
    needle(x, y, asi(sim.V), .84, R * .035); hub(x, y); box(x, y + R * .3, Math.round(sim.V));

    [x, y] = g.ai; c.save(); c.beginPath(); c.arc(x, y, R * .96, 0, 7); c.clip(); c.translate(x, y); c.rotate(sim.bank * D2R);
    const pp = R * .026; c.save(); c.translate(0, clamp(sim.pitch, -30, 30) * pp);
    c.fillStyle = '#2f86cf'; c.fillRect(-R * 2, -R * 4, R * 4, R * 4); c.fillStyle = '#7a4f2a'; c.fillRect(-R * 2, 0, R * 4, R * 4); c.fillStyle = '#fff'; c.fillRect(-R * 2, -1, R * 4, 2);
    c.font = F(R * .13); c.textBaseline = 'middle'; c.textAlign = 'left'; for (const p of [-20, -10, 10, 20]) { const w = R * .24; c.fillRect(-w, -p * pp - .75, w * 2, 1.5); c.fillText(Math.abs(p), w + 3, -p * pp); }
    c.restore(); c.strokeStyle = '#fff'; for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { c.lineWidth = a % 30 ? 1.2 : 2.4; c.beginPath(); c.moveTo(...at(0, 0, R * .95, a)); c.lineTo(...at(0, 0, R * (a % 30 ? .86 : .8), a)); c.stroke(); }
    c.restore(); c.fillStyle = '#ff8a1f'; c.beginPath(); c.moveTo(x, y - R * .78); c.lineTo(x - R * .08, y - R * .62); c.lineTo(x + R * .08, y - R * .62); c.fill();
    c.strokeStyle = '#ff8a1f'; c.lineWidth = R * .05; c.beginPath(); c.moveTo(x - R * .55, y); c.lineTo(x - R * .2, y); c.lineTo(x, y + R * .12); c.lineTo(x + R * .2, y); c.lineTo(x + R * .55, y); c.stroke();
    box(x, y + R * .68, Math.round(Math.abs(sim.bank)) + '°');

    [x, y] = g.alt; const ft = Math.max(0, sim.alt / FT); needle(x, y, ft / 10000 * 360, .5, R * .055); needle(x, y, ft % 1000 * .36, .86, R * .03); hub(x, y); box(x, y + R * .3, Math.round(ft / 10) * 10);

    [x, y] = g.tc; c.strokeStyle = '#fff'; c.lineWidth = R * .04; for (const a of [-1, 1]) for (const d of [90, 110]) { const o = a > 0 ? d : 360 - d; c.beginPath(); c.moveTo(...at(x, y, R * .95, o)); c.lineTo(...at(x, y, R * .78, o)); c.stroke(); }
    c.fillStyle = '#c9ccce'; c.font = F(R * .17); c.textAlign = 'center'; c.fillText('L', x - R * .74, y + R * .52); c.fillText('R', x + R * .74, y + R * .52); c.font = F(R * .14, 500); c.fillText('DÖNÜŞ', x, y - R * .6);
    c.save(); c.translate(x, y); c.rotate(-clamp(sim.turnRate / 3 * 20, -48, 48) * D2R); c.fillStyle = '#fff'; c.fillRect(-R * .72, -R * .035, R * 1.44, R * .07); c.fillRect(-R * .025, -R * .26, R * .05, R * .26); c.beginPath(); c.arc(0, 0, R * .11, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#dfe6d4'; c.beginPath(); c.roundRect(x - R * .46, y + R * .42, R * .92, R * .24, R * .12); c.fill(); c.fillStyle = '#111'; c.fillRect(x - R * .13, y + R * .42, 1.5, R * .24); c.fillRect(x + R * .13, y + R * .42, 1.5, R * .24);
    const ball = sim.mode === 'spin' ? .27 : sim.mode === 'stall' && !sim.ctl.antiYaw ? clamp(sim.t / 2.8, 0, 1) * .27 : 0; c.beginPath(); c.arc(x + ball * R, y + R * .54, R * .1, 0, 7); c.fill();

    [x, y] = g.hi; c.save(); c.translate(x, y); c.rotate(-sim.hdg * D2R); c.strokeStyle = c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 72; i++) { c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -R * .95); c.lineTo(0, -R * (i % 2 ? .88 : .82)); c.stroke(); if (i % 6 === 0) { c.font = F(R * .2); c.fillText({ 0: 'N', 18: 'E', 36: 'S', 54: 'W' }[i] || i / 2, 0, -R * .68); } c.rotate(5 * D2R); } c.restore();
    c.strokeStyle = '#ff8a1f'; c.lineWidth = R * .05; c.beginPath(); c.moveTo(x, y - R * .48); c.lineTo(x, y + R * .4); c.moveTo(x - R * .34, y - R * .04); c.lineTo(x + R * .34, y - R * .04); c.moveTo(x - R * .14, y + R * .34); c.lineTo(x + R * .14, y + R * .34); c.stroke();

    [x, y] = g.vsi; needle(x, y, vsi(sim.vz / FT * 60), .82, R * .032); hub(x, y);

  }
  function controls(sim) {
    // yoke: geri çekiş ile yukarı/büyük, aileron ile döner
    const pull = sim.mode === 'recover' && sim.phase !== 'O' ? -.4 : clamp((sim.alpha - 2.6) / 13.4, 0, 1), yy = H - R * .3 + (1 - pull) * R * .32, ys = .95 + pull * .3;
    c.save(); c.translate(W / 2, yy + (glass ? R * .1 : 0)); c.scale(ys, ys); c.rotate(-clamp(sim.rollRate * 1.2, -18, 18) * D2R); c.strokeStyle = '#0d0e0f'; c.lineCap = 'round'; c.lineWidth = R * .2; c.beginPath(); c.moveTo(-R * .95, -R * .34); c.quadraticCurveTo(-R * 1.05, R * .16, -R * .6, R * .16); c.lineTo(R * .6, R * .16); c.quadraticCurveTo(R * 1.05, R * .16, R * .95, -R * .34); c.stroke(); c.strokeStyle = '#3b4045'; c.lineWidth = R * .05; c.stroke(); c.restore();
    // stall uyarısı
    const on = sim.horn && Math.sin(sim.time * 16) > -.4; c.fillStyle = on ? '#ff2a2a' : '#241012'; c.beginPath(); c.roundRect(W / 2 - R * .62, top + R * .2, R * 1.24, R * .27, 3); c.fill(); c.fillStyle = on ? '#fff' : '#86595c'; c.font = F(R * .19, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STALL UYARISI', W / 2, top + R * .345);
  }
  return { resize, draw, setGlass(v) { glass = v; }, setLand(l, t) { land = l; tile = t; }, get winH() { return top + R * .7; } };
}
