{
  const $ = id => document.getElementById(id), sim = new Sim(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const opt = { cam: 'arka', vectors: true, calm };
  const tr = (v, d = 0) => v.toFixed(d).replace('.', ',').replace(/^-(0(,0+)?)$/, '$1'), int = v => Math.round(v).toLocaleString('tr-TR');
  const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  let paused = false, slow = false, scene = null;
  const cockpit = createCockpit($('cp')); let prev = [0, 48], cur = [0, 48], settle = 0, cmpEpoch = 0;
  try { scene = createScene($('gl')); } catch (e) { $('state').textContent = 'Bu tarayıcıda WebGL kapalı, 3B görüntü açılamadı'; $('state').className = 's'; }

  if (scene) cockpit.setLand(scene.land, scene.tile);

  // --- sabit parçalar
  $('cmp').innerHTML = '<div><span></span><span class="bar"><i></i></span><span></span></div>'.repeat(3) + '<span class="ln"><b></b><u></u></span>';
  const cmp = [...$('cmp').children], ln = cmp.pop();
  const PRE = [0, 15, 30, 45, 60];
  $('presets').innerHTML = PRE.map(b => `<button data-b="${b}">${b}°</button>`).join('');
  const LIVE = ['Hız', 'Load factor', 'Stall hızı', 'Stall marjı', 'Hücum açısı', 'Bank', 'Düşey hız', 'Dönüş yarıçapı'], UNIT = ['kt', 'g', 'kt', 'kt', '/ 16°', '', 'ft/dk', 'm'];
  $('live').innerHTML = LIVE.map((l, i) => `<div><dt>${l}</dt><dd><span></span> <small>${UNIT[i]}</small></dd></div>`).join('');
  const liveEl = [...$('live').querySelectorAll('dd')].map(d => [d, d.firstElementChild, d.lastElementChild]);
  $('chain').innerHTML = '<li><b></b><span></span></li>'.repeat(6); const chain = [...$('chain').children].map(l => [l.firstChild, l.lastChild]);
  const LAB = { lift: ['#0b57dd'], vert: ['#007a68'], horiz: ['#7a2bea'], weight: ['#1d242b'], bank: ['#c21825'], ground: ['#4a5157'], radius: ['#1d242b'] };
  for (const k in LAB) { const s = document.createElement('div'); s.className = 'lab'; s.style.background = LAB[k][0]; $('labs').append(s); LAB[k] = s; }
  const STEPS = { steep: ['Hazırlık', 'Giriş', 'Dönüş', 'Çıkış', 'Bitti'], accel: ['Düz uçuş', 'Bank artar', 'Stall', 'Spin', 'Kurtarma'] };
  $('oSteep').innerHTML = STEPS.steep.map(s => `<li>${s}</li>`).join(''); $('oAccel').innerHTML = STEPS.accel.map(s => `<li>${s}</li>`).join('');
  const ROWS = [0, 15, 30, 45, 60, 70];
  $('tb').innerHTML = ROWS.map(b => { const n = nLevel(b); return `<tr><td>${b}°</td><td>${tr(n, 2)} g</td><td>${tr(n * AC.W, 1)} kN</td><td>${tr(vsOf(n))} kt</td><td>%${tr((Math.sqrt(n) - 1) * 100)}</td></tr>`; }).join('');

  // --- kumandalar
  const manual = () => { if (sim.demo) sim.stopDemo(); if (sim.mode === 'fly' && sim.alt < 3800 * FT) { sim.alt = START_ALT; sim.vz = 0; sim.epoch++; } sim.autoHold = false; };
  const busy = () => sim.mode === 'spin' || sim.mode === 'recover';
  $('presets').onclick = e => { const b = e.target.dataset.b; if (b == null || busy()) return; manual(); sim.ctl.bank = +b; };
  $('bank').oninput = e => { if (busy()) return; manual(); sim.ctl.bank = +e.target.value; };
  $('speed').oninput = e => { if (busy()) return; manual(); sim.ctl.speed = +e.target.value; };
  $('hold').onchange = e => { if (busy()) return; manual(); sim.ctl.hold = e.target.checked; };
  $('yaw').onchange = e => { sim.ctl.antiYaw = e.target.checked; };
  $('steep').onclick = () => { sim.demo?.id === 'steep' && sim.demo.step < 4 ? sim.reset() : sim.startSteep(); play(); };
  $('accel').onclick = () => { sim.demo?.id === 'accel' && sim.demo.step < 5 ? sim.reset() : sim.startAccel(); play(); };
  const play = () => { paused = false; $('pause').textContent = 'Duraklat'; };
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Devam et' : 'Duraklat'; };
  $('slow').onclick = e => { slow = !slow; e.currentTarget.setAttribute('aria-pressed', slow); };
  $('vec').onclick = e => { opt.vectors = !opt.vectors; e.currentTarget.setAttribute('aria-pressed', opt.vectors); };
  $('reset').onclick = () => { sim.reset(); sim.rollMax = 12; scene?.resetOrbit(); play(); };
  $('cams').onclick = e => { const c = e.target.dataset.c; if (!c) return; opt.cam = c; scene?.resetOrbit(); for (const b of $('cams').children) b.setAttribute('aria-pressed', b.dataset.c === c); };
  $('pan').onclick = e => { const v = e.target.dataset.g; if (v == null) return; cockpit.setGlass(!!v); for (const b of $('pan').children) b.setAttribute('aria-pressed', b.dataset.g === v); layout(); };
  $('act').onclick = e => { if (e.target.tagName === 'BUTTON') { sim.recover(); play(); } };
  let drag = null; const out = $('out');
  out.onpointerdown = e => { if (e.target.closest('button,#act')) return; drag = [e.clientX, e.clientY]; out.setPointerCapture(e.pointerId); };
  out.onpointermove = e => { if (!drag) return; scene?.orbit((e.clientX - drag[0]) * .008, (e.clientY - drag[1]) * .006); drag = [e.clientX, e.clientY]; };
  out.onpointerup = out.onpointercancel = () => { drag = null; };
  $('tabs').onclick = e => { const t = e.target.dataset.t; if (!t) return; for (const b of $('tabs').children) { const s = b.dataset.t === t; b.setAttribute('aria-selected', s); $('p-' + b.dataset.t).hidden = !s; } };

  let audio = null, gain = null;
  $('snd').onclick = e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on);
    if (!audio) { try { audio = new AudioContext(); const o = audio.createOscillator(), f = audio.createBiquadFilter(); gain = audio.createGain(); gain.gain.value = 0; o.type = 'sawtooth'; o.frequency.value = 410; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.5; o.connect(f).connect(gain).connect(audio.destination); o.start(); } catch { audio = null; } }
    audio?.resume(); gain && (gain.on = on);
  };

  // --- metin: sebep ve sonuç
  const reached = () => Math.abs(sim.bank - sim.ctl.bank) < 1.5;
  function story() {
    const b = tr(sim.bank), vs = tr(sim.vs), n = tr(sim.n, 2), s = sim.snap;
    if (sim.mode === 'stall') return ['s', s.bank > 10 ? 'Accelerated stall' : 'Stall', `${tr(s.V)} kt'ta stall oldu`, `Stall anında bank ${tr(s.bank)}°, load factor ${tr(s.n, 2)} g idi. Bu yükte stall hızı ${tr(s.vs)} kt'a çıktı ve uçağın hızına yetişti. Hücum açısı 16° sınırını aştı, akım kanattan ayrıldı.`, sim.ctl.antiYaw ? 'Rudder yaw\'ı durduruyor. Uçak sarsılarak çöküyor ama spin\'e girmiyor. Bank\'ı azalt ya da geri çekişi bırak.' : 'Yaw durdurulmadı. Sol kanat daha derin stall oldu ve düşüyor. Birazdan spin başlayacak.'];
    if (sim.mode === 'spin') return ['s', `Spin, ${tr(sim.turns, 1)} tur`, 'Stall ve yaw birleşti: uçak spin\'de', `İki kanat da stall durumunda, ama sol kanat daha derin. Bu fark dönüşü besliyor. Gösterge hızı ${tr(sim.V)} kt civarında kalırken irtifa hızla azalıyor.`, `Stall'dan bu yana ${int(sim.altLoss)} ft kaybedildi. Hız artmadığı için bu bir spiral dive değildir.`];
    if (sim.mode === 'recover') return ['', 'Kurtarma', sim.kind === 'spin' ? 'Önce dönüş durur, sonra dalıştan çıkılır' : 'Geri çekiş bırakıldı, kanat yeniden uçuyor', sim.kind === 'spin' ? 'Ters rudder dönüşü durdurur, ileri elevator hücum açısını düşürür. Hız toparlanınca yumuşakça çekilir.' : 'Hücum açısı 16°\'nin altına inince akım kanada yeniden tutunur ve lift geri gelir.', `İrtifa kaybı: ${int(sim.altLoss)} ft.`];
    if (sim.demo?.id === 'accel' && sim.demo.step === 5) return ['', 'Düz uçuş', 'Kurtarma tamamlandı', `Stall ${65} kt'ta ve 57° bank'ta başladı. Toplam irtifa kaybı ${int(sim.lossEnd || 0)} ft oldu.`, 'Rudder kutusunu işaretle, hızı 65 kt yap ve bank\'ı 60°\'ye getir: aynı stall bu kez spin\'e dönmez.'];
    if (!sim.ctl.hold) return ['w', 'Alçalarak dönüş', sim.bank > 3 ? 'Bank var, ek yük yok: stall hızı aynı' : 'Düz uçuş', sim.bank > 3 ? `Pilot geri çekmediği için lift ağırlığa eşit kaldı, n = 1 ve stall hızı 48 kt. Ama düşey pay ağırlığın %${tr(Math.cos(sim.bank * D2R) * 100)}'i kadar, bu yüzden uçak alçalıyor.` : 'Kanatlar düz, lift ağırlığa eşit.', 'Stall hızını artıran şey bank\'ın kendisi değil, irtifayı korumak için artırılan load factor\'dür.'];
    if (sim.autoHold) return ['', 'Dönüş', 'Alçalma durduruldu', 'Uçak 3.000 ft\'e indi, bu yüzden "İrtifayı koru" yeniden açıldı.', `Lift tekrar arttı: n = ${n} g, stall hızı ${vs} kt.`];
    const near = sim.horn;
    if (sim.bank < 2) return [near ? 'w' : '', near ? 'Stall uyarısı' : 'Düz uçuş', near ? 'Hız, 1 g stall hızına yaklaşıyor' : 'Düz uçuş: lift ağırlığa eşit', `Load factor ${n} g ve stall hızı ${vs} kt. Uçak ${tr(sim.V)} kt ile uçuyor, marj ${tr(sim.margin)} kt.`, 'Bank\'ı 15°, 30°, 45° ve 60° yap. Ağırlık değişmez, ama gereken lift ve stall hızı her adımda büyür.'];
    const vsUp = tr((Math.sqrt(sim.n) - 1) * 100);
    return [near ? 'w' : '', near ? 'Stall uyarısı' : sim.bank > 43 ? 'Steep turn' : 'Dönüş', near ? `Marj ${tr(Math.max(0, sim.margin))} kt'a indi` : `${b}° bank stall hızını ${vs} kt'a çıkardı`,
      `Uçak yatınca lift de yattı. İrtifayı korumak için lift ağırlığın ${n} katına çıktı. Stall hızı bunun karekökü kadar, yani %${vsUp} arttı.`,
      near ? `Bu hızda sınır ${tr(stallBank(sim.V))}° bank. Aşarsan uçak ${tr(sim.V)} kt'ta stall olur.` : `Marj ${tr(sim.margin)} kt. Bu hızda (${tr(sim.V)} kt) stall sınırı ${tr(stallBank(sim.V))}° bank'tır${stallBank(sim.V) > 70 ? '. Hızı azaltınca bu sınır yaklaşır.' : '.'}`];
  }
  const SHOW = {
    steep: ['Kanatlar düz, 95 kt. Stall hızı 48 kt.', 'Bank 45°\'ye gidiyor. 30°\'den sonra geri çekiş ve güç artar.', null, 'Kanatlar düzeliyor. Geri çekiş bırakılır, yoksa uçak tırmanır.', 'Dönüş bitti. 45°\'de yük 1,41 g, stall hızı 57 kt idi.'],
    accel: ['65 kt düz uçuş. Marj 17 kt.', null, 'Stall! Hız hâlâ 48 kt\'ın çok üstünde.', 'Yaw durdurulmadı, uçak spin\'de.', 'PARE uygulanıyor.', 'Düz uçuşa dönüldü.'] };

  function act() {
    const el = $('act'), m = sim.mode; let h = '';
    if (m === 'stall' || m === 'spin') h = `<b>${m === 'stall' ? 'Hücum açısını düşür' : 'Dönüşü durdur, sonra stall\'ı boz'}</b><button>${m === 'stall' ? 'Kurtar: ileri it' : 'Kurtar: PARE'}</button>`;
    else if (m === 'recover' && sim.kind === 'spin') h = '<ol>' + [['P', 'Power rölanti'], ['A', 'Aileron nötr'], ['R', 'Ters rudder, tam'], ['E', 'Elevator ileri'], ['DO', 'Kanatları düzelt, yumuşak çek']].map(([k, t]) => `<li class="${k.includes(sim.phase) && sim.phase ? 'a' : ''}">${t}</li>`).join('') + '</ol>';
    if (el.h !== h) { el.h = h; el.innerHTML = h; el.hidden = !h; }
  }

  // --- kanat kesiti
  const foil = $('foil'), fc = foil.getContext('2d');
  function drawFoil(t) {
    const w = foil.clientWidth, h = foil.clientHeight, r = Math.min(devicePixelRatio, 2); if (foil.width !== w * r) { foil.width = w * r; foil.height = h * r; }
    fc.setTransform(r * w / 188, 0, 0, r * w / 188, 0, 0); fc.clearRect(0, 0, 188, 116);
    const a = clamp(sim.alpha, -4, 40), st = sim.alpha > AC.aCrit, sep = clamp((a - 12.5) / 6, 0, 1.3), A = a * D2R;
    fc.fillStyle = st ? '#c21825' : '#16191c'; fc.font = '700 14px Barlow,sans-serif'; fc.fillText(`AoA ${tr(sim.alpha, 1)}°`, 9, 17); fc.font = '500 13px Barlow,sans-serif'; fc.fillStyle = '#545b62'; fc.textAlign = 'right'; fc.fillText('kritik 16°', 180, 17); fc.textAlign = 'left';
    const cx = 52, cy = 64, L = 92; fc.lineWidth = 1.4; fc.save(); fc.beginPath(); fc.rect(0, 23, 188, 93); fc.clip();
    for (let k = -3; k <= 3; k++) {                               // akım çizgileri
      const upr = k >= 0, y0 = cy - k * 10 - 5; fc.strokeStyle = upr && sep > .15 ? '#c21825' : '#2b7bc0'; fc.beginPath();
      for (let x = 4; x <= 184; x += 4) {
        const u = clamp((x - cx) / L, 0, 1), pre = Math.exp(-(((x - cx - 12) / 45) ** 2)), aft = Math.max(0, (x - cx) / L);
        let y = y0 + (upr ? -11 * pre / (1 + k * .5) : 5 * pre / (1 - k * .4)) + Math.sin(Math.min(A, .33)) * L * Math.min(aft, 1.1) * (upr ? 1 - Math.min(sep, 1) * .95 : .95) + (upr ? 0 : 3);
        if (upr && sep > .15) y += Math.sin(x * .22 - t * 12 + k * 2) * sep * 5 * u / (1 + k * .4);
        x === 4 ? fc.moveTo(x, y) : fc.lineTo(x, y);
      } fc.stroke();
    }
    fc.restore(); fc.save(); fc.translate(cx, cy); fc.rotate(A); fc.beginPath(); fc.moveTo(0, 0); fc.bezierCurveTo(4, -15, 40, -15, L, 0); fc.bezierCurveTo(50, 5, 6, 7, 0, 0); fc.fillStyle = st ? '#c21825' : '#16191c'; fc.fill(); fc.restore();
  }

  // --- stall hızı eğrisi
  const svg = $('chart'); let X, Y, dot, hl, hv, dt, ht;
  function chart() {
    const w = svg.clientWidth, h = 280, l = 38, r = 14, b = 40, t = 14; if (!w) return;
    X = v => l + v / 75 * (w - l - r); Y = v => h - b - (v - 40) / 85 * (h - b - t);
    let p = ''; for (let a = 0; a <= 75; a++) p += `${a ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(vsOf(nLevel(a))).toFixed(1)}`;
    svg.innerHTML = `<path d="${p}L${X(75)} ${Y(40)}L${X(0)} ${Y(40)}Z" fill="var(--fill)" opacity=".13"/>` + [40, 60, 80, 100, 120].map(v => `<path d="M${l} ${Y(v)}H${w - r}" stroke="var(--line)"/><text x="${l - 6}" y="${Y(v) + 5}" text-anchor="end">${v}</text>`).join('') + [0, 15, 30, 45, 60, 75].map(v => `<text x="${X(v)}" y="${h - 21}" text-anchor="middle">${v}°</text>`).join('') +
      `<text x="${(l + w) / 2}" y="${h - 3}" text-anchor="middle">Bank açısı (sabit irtifa), dikey eksen: hız, kt</text><path d="${p}" fill="none" stroke="var(--red)" stroke-width="3"/><text x="${X(3)}" y="${Y(48) + 17}" style="fill:var(--red);font-weight:600">Stall hızı</text>
      <path id="hl" stroke="var(--lift)" stroke-width="2.5"/><path id="hv" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4"/><circle id="dot" r="7" fill="var(--red)" stroke="var(--bg)" stroke-width="2"/><text id="ht" style="fill:var(--lift);font-weight:600"/><text id="dt" text-anchor="end" style="fill:var(--ink);font-weight:700"/>`;
    [dot, hl, hv, dt, ht] = ['dot', 'hl', 'hv', 'dt', 'ht'].map(i => svg.querySelector('#' + i));
  }
  function drawChart() {
    if (!X || $('p-now').hidden) return;
    const s = sim.snap, b = clamp(s ? s.bank : sim.bank, 0, 75), V = s ? s.V : sim.V, vs = sim.vs;
    hl.setAttribute('d', `M${X(0)} ${Y(V)}H${X(75)}`); hv.setAttribute('d', `M${X(b)} ${Y(V)}V${Y(vs)}`); dot.setAttribute('cx', X(b)); dot.setAttribute('cy', Y(vs));
    ht.setAttribute('x', X(3)); ht.setAttribute('y', Y(V) - 7); text(ht, `Uçuş hızı ${tr(V)} kt`); dt.setAttribute('x', X(b) - 11); dt.setAttribute('y', Y(vs) - 9); dt.style.display = b > 20 && V - vs > 9 ? '' : 'none'; text(dt, `${tr(vs)} kt`);
  }

  // --- ekran güncelleme
  const fly0 = () => sim.mode === 'fly';
  function ui() {
    const s = sim.snap, m = sim.mode, c = sim.ctl, mar = sim.margin, sev = m === 'stall' || m === 'spin' ? 'bad' : sim.horn ? 'warn' : '';
    const vals = [tr(sim.V), tr(sim.n, 2), tr(sim.vs), s ? '0' : tr(Math.max(0, mar)), tr(sim.alpha, 1) + '°', tr(sim.bank) + '°', int(sim.vz / FT * 6) + (Math.round(sim.vz / FT * 6) ? '0' : ''), m === 'fly' && sim.bank > 3 ? int(sim.radius) : 'düz'];
    vals[6] = int(Math.round(sim.vz / FT * 6) * 10); if (m === 'spin') vals[7] = 'spin'; else if (m !== 'fly') vals[7] = '–';
    vals.forEach((v, i) => { text(liveEl[i][1], v); const k = [2, 3, 4].includes(i) ? sev : ''; if (liveEl[i][0].className !== k) liveEl[i][0].className = k; });
    const up = Math.round(sim.vs) - 48; text(liveEl[2][2], up > 0 ? `kt (+${up})` : 'kt'); text(liveEl[7][2], m === 'fly' && sim.bank > 3 ? 'm' : '');

    if (document.activeElement !== $('bank') || busy() || sim.demo) $('bank').value = c.bank; if (document.activeElement !== $('speed') || busy() || sim.demo) $('speed').value = c.speed;
    $('hold').checked = c.hold; $('yaw').checked = c.antiYaw; for (const i of ['bank', 'speed', 'hold']) $(i).disabled = busy();
    text($('bankV'), tr(c.bank) + '°'); text($('speedV'), tr(c.speed) + ' kt'); for (const b of $('presets').children) b.setAttribute('aria-pressed', +b.dataset.b === c.bank);

    const fn = s ? s.n : sim.n, fb = s ? s.bank : sim.bank;
    text($('fh'), s ? 'Formüller, stall anındaki değerlerle' : c.hold || sim.bank < 1 ? 'Formüller, anlık değerlerle' : 'Geri çekiş yok: n = 1 kalır');
    text($('f1'), tr(fb) + '°'); $('f1').closest('.fr').style.opacity = c.hold || s ? 1 : .35;
    text($('fn'), tr(fn, 2) + ' g'); text($('f2'), `${tr(fn, 2)} × ${tr(AC.W, 1)}`); text($('fl'), tr(fn * AC.W, 1) + ' kN'); text($('f3'), tr(fn, 2)); text($('fv'), tr(vsOf(fn)) + ' kt');
    // önceki durum: bank yerine oturduktan sonra değişirse eski değer "önceki" olur
    if (cmpEpoch !== sim.epoch) { cmpEpoch = sim.epoch; settle = 0; if (!sim.bank) { prev = [0, 48]; cur = [0, 48]; } }
    if (fly0() && Math.abs(sim.bank - c.bank) < .4 && Math.abs(sim.vz) < 1) { if (sim.time - (settle ||= sim.time) > .5 && (Math.abs(sim.vs - cur[1]) > .6 || Math.abs(sim.bank - cur[0]) > .9)) { prev = cur; cur = [sim.bank, sim.vs]; } } else settle = 0;
    const base = settle && sim.time - settle > .5 ? prev : cur, px = v => clamp((v - 30) / 80 * 100, 0, 100), now = sim.vs, d1 = now - base[1];
    [['Düz uçuş', 48], [`Önceki ${tr(base[0])}°`, base[1]], [`Şimdi ${tr(s ? s.bank : sim.bank)}°`, now]].forEach(([l, v], i) => { const k = cmp[i].children; text(k[0], l); k[1].firstChild.style.width = px(v) + '%'; text(k[2], tr(v) + ' kt'); });
    const sg = v => (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : '') + tr(Math.abs(Math.round(v))) + ' kt'; text($('dv'), `öncekine göre ${sg(d1)}`);
    ln.firstChild.style.left = clamp(px(sim.V), 20, 80) + '%'; ln.lastChild.style.left = px(sim.V) + '%'; text(ln.firstChild, `Uçuş hızı ${tr(sim.V)}`);
    text($('pt'), opt.cam === 'yol' ? 'Takip kamerası' : '3B uçuş güzergâhı');

    const cos = Math.cos(sim.bank * D2R), h = c.hold, fly = m === 'fly';
    const C = fly ? [[`Bank ${tr(sim.bank)}°`, 'Uçak yatar, lift de onunla yatar.'], [`Düşey pay %${tr(cos * 100)}`, 'Aynı lift artık ağırlığın bu kadarını taşır.'], h ? [`Lift ×${tr(sim.n, 2)}`, 'İrtifa için gereken toplam lift.'] : ['Lift ×1,00', 'Geri çekiş yok, lift artmaz.'], [`AoA ${tr(sim.alpha, 1)}°`, h ? 'Pilot geri çeker, hücum açısı büyür.' : 'Hücum açısı büyümez.'], [`${tr(sim.n, 2)} g`, h ? 'Lift ÷ ağırlık: load factor artar.' : 'Load factor aynı, uçak alçalır.'], [`Stall ${tr(sim.vs)} kt`, h ? '48 kt × √n kadar yükselir.' : '1 g stall hızı değişmez.']]
      : m === 'recover' ? [['AoA azalır', 'Elevator ileri, hücum açısı düşer.'], [`AoA ${tr(sim.alpha, 1)}°`, 'Kritik açının altında akım yapışır.'], ['Lift döner', 'Kanat yeniden uçar.'], [`${tr(sim.V)} kt`, 'Hız dalışta toparlanır.'], [`${tr(sim.n, 2)} g`, 'Yumuşak çekişle dalıştan çıkılır.'], [`−${int(sim.altLoss)} ft`, 'Kaybedilen irtifa.']]
      : [[`${tr(s.n, 2)} g`, 'Stall anındaki load factor.'], [`Stall ${tr(s.vs)} kt`, 'Stall hızı uçağın hızına yetişti.'], [`AoA ${tr(sim.alpha)}°`, '16° sınırı aşıldı, akım ayrıldı.'], c.antiYaw && m === 'stall' ? ['Yaw yok', 'Rudder dönüşü durduruyor.'] : ['Yaw var', 'Sol kanat daha derin stall olur.'], c.antiYaw && m === 'stall' ? ['Kanat düşmez', 'Uçak çöker ama dönmez.'] : ['Kanat düşer', 'Fark dönüşü kendi kendine besler.'], m === 'spin' ? [`${tr(sim.turns, 1)} tur`, `Spin, ${int(sim.altLoss)} ft kayıp.`] : [`−${int(sim.altLoss)} ft`, 'İrtifa kaybı başladı.']];
    C.forEach(([a, b], i) => { text(chain[i][0], a); text(chain[i][1], b); });

    const [cls, name, h1, p1, p2] = story(); text($('state'), name); if ($('state').className !== cls) $('state').className = cls; text($('nh'), h1); text($('np'), p1); text($('nq'), p2);
    const row = fly && h ? ROWS.findIndex(r => Math.abs(r - sim.bank) < 1.5) : -1; [...$('tb').rows].forEach((r, i) => r.className = i === row ? 'a' : '');

    for (const [id, box, o, p, btn, last] of [['steep', 'bSteep', 'oSteep', 'tSteep', 'steep', 4], ['accel', 'bAccel', 'oAccel', 'tAccel', 'accel', 5]]) {
      const d = sim.demo?.id === id ? sim.demo : null; $(box).classList.toggle('on', !!d); [...$(o).children].forEach((l, i) => l.className = !d ? '' : i < d.step ? 'd' : i === d.step ? (id === 'steep' && i === 4 ? 'd' : 'a') : '');
      let t = d ? SHOW[id][d.step] : id === 'steep' ? '95 kt ile giriş, sabit irtifada 360° dönüş ve çıkış.' : 'Hız 65 kt\'ta sabit. Bank artar, stall hızı uçağın hızına yetişir.';
      if (d && t == null) t = id === 'steep' ? `${tr(sim.turned)}° / 360° dönüldü. Yük ${tr(sim.n, 2)} g, stall hızı ${tr(sim.vs)} kt, marj ${tr(sim.margin)} kt.` : `Bank ${tr(sim.bank)}°, stall hızı ${tr(sim.vs)} kt. Kalan marj ${tr(Math.max(0, sim.margin))} kt.`;
      text($(p), t); text($(btn), d && d.step < last ? 'Durdur' : d ? 'Tekrar' : 'Başlat');
    }
    act(); drawChart();
    if (gain) gain.gain.setTargetAtTime(gain.on && sim.horn && !paused ? .16 : 0, audio.currentTime, .03);
  }

  // --- yerleşim ve döngü
  let rects = null, pr = Math.min(devicePixelRatio || 1, 2);
  function layout() {
    const v = $('views').getBoundingClientRect(), a = $('cock').getBoundingClientRect(), o = $('out').getBoundingClientRect(); if (!v.width) return;
    cockpit.resize(a.width, a.height, Math.min(devicePixelRatio || 1, 2)); scene?.resize(v.width, v.height, pr);
    rects = { win: { x: a.left - v.left, y: a.top - v.top, w: a.width, h: Math.min(cockpit.winH, a.height) }, out: { x: o.left - v.left, y: o.top - v.top, w: o.width, h: o.height } };
    const q = $('path').getBoundingClientRect(); rects.path = { x: q.left - v.left + 2, y: q.top - v.top + 2, w: q.width - 4, h: q.height - 4 };
  }
  const roV = new ResizeObserver(layout), roC = new ResizeObserver(chart); roV.observe($('views')); roC.observe(svg);
  document.fonts?.ready.then(layout);
  const LT = { lift: () => `Lift ${tr(sim.n * AC.W, 1)} kN`, vert: () => `Düşey ${tr(sim.n * AC.W * Math.cos(sim.bank * D2R), 1)} kN`, horiz: () => 'Yatay: uçağı döndürür', weight: () => `Ağırlık ${tr(AC.W, 1)} kN`, bank: () => `Bank ${tr(sim.bank)}°`, ground: () => 'Yere paralel', radius: () => `Yarıçap ${int(sim.radius)} m` };
  let last = 0, acc = 0, slowN = 0, nF = 0;
  function frame(now) {
    const raw = Math.min((now - last) / 1000, .1); last = now;
    const dt = paused ? 0 : raw * (slow ? .5 : 1); acc += dt; while (acc >= 1 / 120) { sim.step(1 / 120); acc -= 1 / 120; }
    if (raw > .034) slowN++; if (++nF === 90) { if (slowN > 45 && pr > 1) { pr = pr > 1.4 ? 1.25 : 1; layout(); } nF = slowN = 0; }
    if (rects) {
      if (scene) {
        const lab = scene.render(sim, rects, dt, opt), W = rects.out.w, H = rects.out.h, placed = [];
        for (const k of ['lift', 'weight', 'bank', 'vert', 'horiz', 'ground', 'radius']) {
          const el = LAB[k], p = lab[k]; if (!p) { el.style.display = 'none'; continue; } el.style.display = ''; text(el, LT[k]());
          const w = el.offsetWidth, h = 22; let x = clamp(p[0] * W - w / 2, 6, W - w - 6), y = clamp(p[1] * H - (k === 'weight' ? -4 : 26), 52, H - 30);
          if (k === 'ground') y += 26; if (k === 'horiz') { x = clamp(p[0] * W - w, 6, W - w - 6); y += 32; }
          if (k === 'weight' && x + w > rects.path.x - rects.out.x - 6 && y + h > rects.path.y - rects.out.y - 4) x = Math.max(6, rects.path.x - rects.out.x - w - 8);
          for (let t = 0; t < 3; t++) for (const q of placed) if (x < q[0] + q[2] + 4 && x + w + 4 > q[0] && Math.abs(y - q[1]) < h + 2) y = q[1] + (k === 'vert' || k === 'horiz' || k === 'ground' || k === 'weight' ? h + 3 : -h - 3);
          placed.push([x, y, w]); el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        }
      }
      cockpit.draw(sim); drawFoil(sim.time);
    }
    ui(); requestAnimationFrame(frame);
  }
  window.simulator = { sim, opt };
  chart(); layout(); requestAnimationFrame(t => { last = t; frame(t); });
}
