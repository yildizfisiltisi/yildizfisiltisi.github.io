// Three.js sahnesi: arazi, gökyüzü, Cessna 172 modeli, kuvvet okları, iz ve iki kamera.
function createScene(canvas) {
  const T = THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setScissorTest(true);
  const scene = new T.Scene();
  const HAZE = 0xc3dcea;
  scene.fog = new T.Fog(HAZE, 5000, 21000);
  scene.add(new T.HemisphereLight(0xe4f2ff, 0x7d8a5c, 1.9));
  const sun = new T.DirectionalLight(0xfff0d8, 2.6); sun.position.set(-.55, .75, .5); scene.add(sun);

  // --- gökyüzü
  const sky = new T.Mesh(new T.SphereGeometry(1, 32, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { a: { value: new T.Color(0x2369b0) }, b: { value: new T.Color(0x7fb8df) }, c: { value: new T.Color(HAZE) }, s: { value: sun.position.clone().normalize() } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*100.,1.);}',
    fragmentShader: `uniform vec3 a,b,c,s;varying vec3 d;void main(){vec3 v=normalize(d);float h=max(v.y,0.);
      vec3 k=mix(c,b,smoothstep(.0,.22,h));k=mix(k,a,smoothstep(.15,.85,h));float g=max(dot(v,s),0.);
      k+=vec3(1.,.9,.7)*(pow(g,600.)*2.+pow(g,14.)*.16);gl_FragColor=vec4(k,1.);
      #include <colorspace_fragment>
    }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // --- arazi: 8 km'lik kendini tekrar eden karo
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const TILE = 8000, SEG = 56;
  function landTexture() {
    const N = 2048, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
    const cols = ['#8fa256', '#a9ad62', '#c6b777', '#7b9450', '#b8a566', '#6d8a48', '#d0c48a', '#94a65e', '#a58f5a', '#86994f'];
    const split = (x, y, w, h, d) => {
      if (d > 0 && (w > 210 || h > 210 || (Math.max(w, h) > 70 && rnd() < .82))) {
        const k = .35 + rnd() * .3;
        if (w > h) { split(x, y, w * k, h, d - 1); split(x + w * k, y, w * (1 - k), h, d - 1); }
        else { split(x, y, w, h * k, d - 1); split(x, y + h * k, w, h * (1 - k), d - 1); }
        return;
      }
      g.fillStyle = cols[rnd() * cols.length | 0]; g.fillRect(x, y, w + 1, h + 1);
      g.globalAlpha = .09; g.strokeStyle = '#3d4a22'; g.lineWidth = 2;
      const vert = rnd() < .5;
      for (let i = 5; i < (vert ? w : h); i += 6) { g.beginPath(); vert ? (g.moveTo(x + i, y), g.lineTo(x + i, y + h)) : (g.moveTo(x, y + i), g.lineTo(x + w, y + i)); g.stroke(); }
      g.globalAlpha = .55; g.strokeStyle = '#56683a'; g.strokeRect(x, y, w, h); g.globalAlpha = 1;
    };
    split(0, 0, N, N, 12);
    const wrap = f => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { g.save(); g.translate(dx, dy); f(); g.restore(); } };
    for (let i = 0; i < 24; i++) {                               // korular
      const cx = rnd() * N, cy = rnd() * N, pts = Array.from({ length: 90 }, () => [cx + (rnd() + rnd() - 1) * 90, cy + (rnd() + rnd() - 1) * 60, 4 + rnd() * 8]);
      wrap(() => { g.fillStyle = '#3f5c33'; for (const p of pts) { g.beginPath(); g.arc(...p, 0, 7); g.fill(); } g.fillStyle = '#54733f'; for (const p of pts) { g.beginPath(); g.arc(p[0] - 1.5, p[1] - 1.5, p[2] * .55, 0, 7); g.fill(); } });
    }
    const line = (col, w, y0, amp, ph, vert) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = -20; i <= N + 20; i += 10) { const o = y0 + amp * Math.sin(i / N * 2 * Math.PI + ph) + amp * .4 * Math.sin(i / N * 6 * Math.PI); vert ? g.lineTo(o, i) : g.lineTo(i, o); } g.stroke(); };
    line('#6f8a4e', 40, 1400, 170, 1); line('#4f8fb0', 24, 1400, 170, 1);            // nehir
    line('#e6dfcd', 6, 520, 60, 2); line('#e6dfcd', 6, 900, 90, 0, true); line('#d9d1bc', 3, 1800, 30, 4, true); // yollar
    for (const [cx, cy] of [[900, 500], [1750, 560], [420, 1050]]) for (let i = 0; i < 130; i++) {              // köyler
      const x = cx + (rnd() + rnd() - 1) * 110, y = cy + (rnd() + rnd() - 1) * 80, s = 4 + rnd() * 5;
      g.fillStyle = '#0003'; g.fillRect(x + 2, y + 2, s, s); g.fillStyle = rnd() < .7 ? '#c4714f' : '#eee8dc'; g.fillRect(x, y, s, s * .8);
    }
    g.save(); g.translate(1250, 860); g.rotate(-.35); g.fillStyle = '#9aab6a'; g.fillRect(-190, -34, 380, 68); g.fillStyle = '#4d5257'; g.fillRect(-165, -7, 330, 14); g.fillRect(-60, 14, 90, 10);
    g.fillStyle = '#fff'; for (let i = -130; i < 130; i += 20) g.fillRect(i, -1, 11, 2); g.restore();             // meydan
    landTexture.canvas = c; const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const P = 2 * Math.PI / TILE;
  const hill = (x, z) => Math.max(0, 90 * Math.sin(P * x + 1) * Math.sin(P * z * 2) + 60 * Math.sin(P * 3 * x + 2) * Math.cos(P * 2 * z + 1) + 25 * Math.sin(P * 5 * x) * Math.sin(P * 6 * z));
  const land = new T.PlaneGeometry(TILE, TILE, SEG, SEG).rotateX(-Math.PI / 2);
  { const p = land.attributes.position, uv = land.attributes.uv, nr = land.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); p.setY(i, hill(x, z));
      const n = V3(hill(x - 40, z) - hill(x + 40, z), 80, hill(x, z - 40) - hill(x, z + 40)).normalize(); nr.setXYZ(i, n.x, n.y, n.z);
      uv.setXY(i, uv.getX(i) + .014 * Math.sin(P * 2 * z) + .008 * Math.sin(P * 5 * z), uv.getY(i) + .014 * Math.sin(P * 2 * x + 1) + .007 * Math.sin(P * 4 * x));
    } }
  const tiles = new T.InstancedMesh(land, new T.MeshLambertMaterial({ map: landTexture() }), 49);
  { const m = new T.Matrix4(); let i = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) tiles.setMatrixAt(i++, m.makeTranslation(a * TILE, 0, b * TILE)); }
  tiles.frustumCulled = false; scene.add(tiles);

  // --- bulutlar
  const cloudTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 46; i++) { const x = 128 + (rnd() + rnd() - 1) * 88, y = 78 - rnd() * 40 * (1 - Math.abs(x - 128) / 110), r = 14 + rnd() * 20, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const BOX = 9000, clouds = Array.from({ length: 46 }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false })), k = 350 + rnd() * 700;
    s.scale.set(k, k * .45, 1); s.home = [rnd() * BOX, 1100 + rnd() * 1500, rnd() * BOX]; scene.add(s); return s; });

  // --- Cessna 172
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .42, metalness: .05, side: T.DoubleSide, ...o });
  const white = mat(0xf6f5f1), red = mat(0xb3202c), blue = mat(0x1f3f66), dark = mat(0x23262a), grey = mat(0xc9ccd0), glass = mat(0x24384a, { roughness: .08, metalness: .55 });
  // Kesit halkalarından yüzey örer.
  function loft(rings, closed = true, cap = true) {
    const m = rings[0].length, pos = [], idx = [];
    rings.forEach(r => r.forEach(p => pos.push(...p)));
    const e = closed ? m : m - 1;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < e; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; idx.push(a, b, c, b, d, c); }
    if (cap) for (const i of [0, rings.length - 1]) { const o = pos.length / 3, r = rings[i]; r.forEach(p => pos.push(...p)); for (let j = 1; j < m - 1; j++) i ? idx.push(o, o + j, o + j + 1) : idx.push(o, o + j + 1, o + j); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // z, merkez y, yarı genişlik, yarı yükseklik
  const BODY = [[-2.12, -.06, .3, .27], [-2.02, -.06, .43, .36], [-1.7, -.06, .5, .43], [-1.0, -.07, .55, .5], [-.4, -.09, .56, .52], [1.2, -.09, .56, .52], [2.1, .03, .43, .43], [3.2, .16, .28, .31], [4.6, .27, .14, .2], [5.5, .32, .05, .13]];
  const se = (a, p) => Math.sign(a) * Math.abs(a) ** p;
  const ring = ([z, y, w, h], a0 = 0, a1 = 2 * Math.PI, n = 28, k = 1) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - (a1 - a0 > 6 ? 0 : 1)); return [se(Math.cos(a), .72) * w * k, y + se(Math.sin(a), .72) * h * k, z]; });
  const AIR = [[0, 0], [.02, .3], [.08, .62], [.2, .95], [.35, 1], [.6, .72], [.85, .28], [1, .02], [.85, -.06], [.5, -.18], [.2, -.24], [.05, -.18]];
  const foil = (x, z0, ch, y, th) => AIR.map(([a, b]) => [x, y + b * th, z0 + a * ch]);
  const plane = new T.Group(), add = (g, m, parent = plane) => { const o = new T.Mesh(g, m); parent.add(o); return o; };
  add(loft(BODY.map(b => ring(b))), white);
  for (const s of [0, 1]) {                                       // yan şeritler
    const A = (a, b) => s ? [Math.PI - a, Math.PI - b] : [a, b];
    add(loft(BODY.slice(1).map(b => ring(b, ...A(.02, .24), 5, 1.012)), false, false), red);
    add(loft(BODY.slice(1).map(b => ring(b, ...A(-.16, -.05), 4, 1.012)), false, false), blue);
  }
  const cab = [[-1.02, .4, .44, .4], [-.45, .93, .5, .42], [.95, .97, .5, .42], [2.35, .43, .3, .22]];   // z, üst y, alt/üst yarı genişlik
  add(loft(cab.map(([z, t, w, u]) => [[-w, .28, z], [-u, t, z], [0, t + .03, z], [u, t, z], [w, .28, z]])), glass);
  const bar = (a, b, r, m, parent = plane, flat = 1) => { const d = V3(...b).sub(V3(...a)), o = add(new T.CylinderGeometry(r, r, d.length(), 10), m, parent); o.position.copy(V3(...a).add(V3(...b)).multiplyScalar(.5)); o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); o.scale.z = flat; return o; };
  for (const s of [-1, 1]) {
    bar([s * .45, .4, -1.0], [s * .43, .95, -.45], .035, white); bar([s * .54, .3, .28], [s * .43, .96, .28], .045, white); bar([s * .52, .3, 1.15], [s * .42, .96, 1.0], .06, white);
    add(loft([[0, -.62, 1.63, .93, .17], [2.6, -.62, 1.63, .97, .17], [5.25, -.44, 1.18, 1.05, .12], [5.5, -.3, .85, 1.08, .06]].map(([x, z, c, y, t]) => foil(s * x, z, c, y, t))), white);
    add(loft([[5.02, -.47, 1.23, 1.04, .13], [5.26, -.45, 1.19, 1.055, .125], [5.51, -.31, .87, 1.085, .065]].map(([x, z, c, y, t]) => foil(s * x, z, c, y, t).map(p => [p[0], p[1] * 1.001 + .003, p[2]]))), red);
    bar([s * .52, -.42, .1], [s * 2.55, .92, .15], .035, white, plane, 2.4);                                   // dikme
    bar([s * .4, -.5, .45], [s * 1.2, -1.12, .5], .05, white, plane, 1.8);
    const w = add(new T.CylinderGeometry(.2, .2, .15, 18), dark); w.rotation.z = Math.PI / 2; w.position.set(s * 1.25, -1.2, .5);
    const f = add(new T.SphereGeometry(.2, 16, 12), white); f.scale.set(.6, .75, 2); f.position.set(s * 1.25, -1.12, .58);
    add(loft([[0, 4.55, .95, .34, .06], [1.72, 4.75, .68, .34, .045]].map(([x, z, c, y, t]) => foil(s * x, z, c, y, t))), white);
  }
  bar([0, -.45, -1.5], [0, -1.1, -1.55], .045, grey);
  { const w = add(new T.CylinderGeometry(.18, .18, .13, 18), dark); w.rotation.z = Math.PI / 2; w.position.set(0, -1.2, -1.58); const f = add(new T.SphereGeometry(.19, 16, 12), white); f.scale.set(.55, .75, 1.9); f.position.set(0, -1.12, -1.5); }
  const foilV = (y, z0, ch, th) => AIR.map(([a, b]) => [b * th, y, z0 + a * ch]);
  add(loft([[.3, 3.3, 2.2, .02], [.5, 4.15, 1.3, .06], [1.75, 4.95, .62, .04]].map(a => foilV(...a))), white);
  add(loft([[1.3, 4.66, .88, .056], [1.76, 4.95, .63, .046]].map(a => foilV(...a).map(p => [p[0] * 1.15, p[1], p[2]]))), red);
  const hinge = (x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); plane.add(g); return g; };
  const elev = hinge(0, .35, 5.45), rud = hinge(0, 0, 5.5), ailL = hinge(-3.9, 1.03, .86), ailR = hinge(3.9, 1.03, .86);
  const slab = (w, h, d, m, p, x = 0, y = 0, z = d / 2) => add(new T.BoxGeometry(w, h, d), m, p).position.set(x, y, z);
  slab(1.5, .03, .36, grey, elev, -.95); slab(1.5, .03, .36, grey, elev, .95); slab(.03, 1.2, .42, grey, rud, 0, 1.0); slab(2.3, .035, .3, grey, ailL); slab(2.3, .035, .3, grey, ailR);
  add(new T.ConeGeometry(.17, .38, 20).rotateX(-Math.PI / 2), red).position.set(0, -.06, -2.3);
  const prop = hinge(0, -.06, -2.22); slab(1.9, .12, .03, dark, prop, 0, 0, 0);
  const disc = add(new T.CircleGeometry(.96, 40), new T.MeshBasicMaterial({ color: 0x59636b, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false })); disc.position.set(0, -.06, -2.24);

  // Kanat üst yüzeyi: kökten uca akım ayrılması boyaması
  const stallPaint = [];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x0 = .55 + i * .92, x1 = x0 + .86, g = x => { const k = Math.max(0, (x - 2.6) / 2.65); return [-.62 + .18 * k, 1.63 - .45 * k, .93 + .015 * x + .05 * k, .17 - .05 * k]; };
    const strip = [x0, x1].map(x => { const [z, c, y, t] = g(x); return AIR.slice(3, 8).map(([a, b]) => [s * x, y + b * t + .02, z + a * c]); });
    const m = new T.MeshBasicMaterial({ color: 0xe0202c, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false });
    add(loft(strip, false, false), m); stallPaint.push([m, i]);
  }
  plane.rotation.order = 'YXZ'; scene.add(plane);

  // --- kuvvet okları ve eksenler (yalnız dış kamera: katman 1)
  const guides = new T.Group(); scene.add(guides);
  const COL = { lift: 0x0b63ff, vert: 0x00917c, horiz: 0x8a3ffc, weight: 0x1d242b };
  const flat = (color, o = {}) => new T.MeshBasicMaterial({ color, depthTest: false, transparent: true, fog: false, ...o });
  function arrow(color, r) {
    const g = new T.Group(), m = flat(color), s = new T.Mesh(new T.CylinderGeometry(r, r, 1, 14), m), c = new T.Mesh(new T.ConeGeometry(r * 2.9, r * 6.5, 20), m);
    g.add(s, c); guides.add(g); s.renderOrder = c.renderOrder = 20;
    g.set = (from, dir, len) => { g.visible = len > .5; if (!g.visible) return; g.position.copy(from); g.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); const h = r * 6.5; s.scale.y = Math.max(.01, len - h); s.position.y = s.scale.y / 2; c.position.y = len - h / 2; g.tip = from.clone().addScaledVector(dir, len); };
    return g;
  }
  const arrows = { vert: arrow(COL.vert, .11), horiz: arrow(COL.horiz, .11), weight: arrow(COL.weight, .15), lift: arrow(COL.lift, .16) };
  const dash = (w, h) => { const m = new T.Mesh(new T.BoxGeometry(w, h, .02), flat(0xffffff, { opacity: .85 })); m.renderOrder = 15; guides.add(m); return m; };
  const closeV = dash(.05, 1), closeH = dash(1, .05);
  const frame = new T.Group(); guides.add(frame);                 // yere göre yatay eksen + bank yayı
  for (let i = -9; i <= 9; i++) { const m = new T.Mesh(new T.BoxGeometry(.62, .07, .02), flat(0xffffff, { opacity: .95 })); m.position.x = i; m.renderOrder = 14; frame.add(m); }
  const wingAxis = new T.Mesh(new T.BoxGeometry(18.6, .06, .02), flat(0xd81f2a)); wingAxis.renderOrder = 14; frame.add(wingAxis);
  const arcG = new T.RingGeometry(6.6, 8.6, 180, 1, 0, Math.PI), arc = new T.Mesh(arcG, flat(0xd81f2a, { opacity: .38, side: T.DoubleSide })); arc.renderOrder = 13; frame.add(arc);

  // --- uçulan yol (iz + irtifa perdesi) ve önündeki tahmini yol
  // Katman 1: takip kamerası, katman 2: 3B güzergâh kamerası
  const NT = 1100; let tn = 0;
  function ribbon(n, layer, alpha) {
    const pos = new Float32Array(n * 6), col = new Float32Array(n * 8), g = new T.BufferGeometry(), ix = [];
    g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(col, 4).setUsage(T.DynamicDrawUsage));
    for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false })); m.frustumCulled = false; m.layers.set(layer); scene.add(m);
    return { m, pos, shift() { pos.copyWithin(0, 6); col.copyWithin(0, 8); }, put(i, a, b, c, ca = c[3] * alpha) { pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); col.set([c[0], c[1], c[2], ca, c[0], c[1], c[2], ca], i * 8); }, done(k) { g.setDrawRange(0, Math.max(0, (k - 1) * 6)); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; } };
  }
  const near = ribbon(NT, 1, .85), wide = ribbon(NT, 2, 1), curtain = ribbon(NT, 2, .34), NP = 60, aheadN = ribbon(NP, 1, 1), aheadW = ribbon(NP, 2, 1);
  const circle = new T.Mesh(new T.RingGeometry(.985, 1, 128).rotateX(-Math.PI / 2), flat(0xffffff, { opacity: .6, side: T.DoubleSide })); scene.add(circle); circle.layers.set(2);
  guides.traverse(o => o.layers.set(1)); plane.traverse(o => { o.layers.set(1); o.layers.enable(2); });

  const camPath = new T.PerspectiveCamera(42, 1, 5, 40000); camPath.layers.enable(2);
  const camIn = new T.PerspectiveCamera(48, 1, .5, 40000), camOut = new T.PerspectiveCamera(42, 1, 1, 40000); camOut.layers.enable(1);
  camIn.rotation.order = 'YXZ';
  const st = { yaw: 0, ox: 0, oy: 0, last: 0, epoch: -1, view: 'arka', pos: null, W: 1, H: 1 };
  const up = V3(0, 1, 0), q = new T.Vector3();

  function pushTrail(sim, shift) {
    if (shift && tn === NT) { near.shift(); wide.shift(); curtain.shift(); tn--; }
    const i = shift ? tn++ : Math.max(tn - 1, 0), p = plane.position, w = V3(1, 0, 0).applyQuaternion(plane.quaternion), off = k => [p.clone().addScaledVector(w, -k), p.clone().addScaledVector(w, k)];
    const c = sim.mode === 'stall' || sim.mode === 'spin' ? [.85, .02, .03, .95] : sim.horn ? [1, .42, 0, .95] : sim.mode === 'recover' ? [0, .4, .3, .95] : [1, 1, 1, .95];
    near.put(i, ...off(.45), c); wide.put(i, ...off(3.2), c); curtain.put(i, p, p, c);
    let lo = 1e9; for (let k = 0; k < tn; k++) lo = Math.min(lo, curtain.pos[k * 6 + 1]);
    for (let k = 0; k < tn; k++) curtain.pos[k * 6 + 4] = lo - 45;
    near.done(tn); wide.done(tn); curtain.done(tn);
  }
  function predict(sim) {                                        // bu bank ve hız korunursa izlenecek yol
    const on = sim.mode === 'fly'; aheadN.m.visible = aheadW.m.visible = on; if (!on) return;
    let h = sim.hdg * D2R, x = sim.x, y = sim.alt, z = sim.z; const dt = .3, w = sim.yawRate * D2R * dt;
    for (let i = 0; i < NP; i++) {
      const sx = Math.cos(h), sz = Math.sin(h), at = k => [{ x: x - sx * k, y, z: z - sz * k }, { x: x + sx * k, y, z: z + sz * k }], c = [.85, .02, .75, .9 * (1 - i / NP)];
      aheadN.put(i, ...at(.7), i < 1 ? [.85, .02, .75, 0] : c); aheadW.put(i, ...at(3.2), c);
      h -= w; x += Math.sin(h) * sim.vh * dt; z -= Math.cos(h) * sim.vh * dt; y += sim.vz * dt;
    }
    aheadN.done(NP); aheadW.done(NP);
  }
  const project = (v, cam = camOut) => { q.copy(v).project(cam); return q.z < 1 ? [(q.x + 1) / 2, (1 - q.y) / 2] : null; };

  function render(sim, rects, dt, opt) {
    if (st.epoch !== sim.epoch) { tn = 0; st.epoch = sim.epoch; st.last = sim.time; st.yaw = -sim.hdg * D2R; }
    const amp = opt.calm ? 0 : sim.buffet, j = k => amp * (Math.random() - .5) * k;
    plane.position.set(sim.x, sim.alt, sim.z);
    plane.rotation.set((sim.pitch + j(.9)) * D2R, -sim.hdg * D2R, (sim.bank + j(1.6)) * D2R);
    plane.updateMatrixWorld();
    if (sim.time - st.last > .12) { st.last = sim.time; pushTrail(sim, true); } else if (tn) pushTrail(sim, false);
    predict(sim);
    prop.rotation.z += dt * 47;
    const pull = clamp((sim.alpha - 2.6) / 13.4, -.6, 1);
    elev.rotation.x = -pull * .4; rud.rotation.y = (sim.mode === 'recover' && sim.phase === 'R' ? 1 : sim.mode === 'spin' ? -.6 : -sim.bank / 500) * -.4;
    const ail = clamp(sim.rollRate / 30, -.5, .5); ailL.rotation.x = -ail; ailR.rotation.x = ail;
    const sep = sim.mode === 'spin' ? 1.4 : sim.mode === 'recover' && sim.alpha < AC.aCrit ? 0 : clamp((sim.alpha - 12.5) / 5, 0, 1.4);
    for (const [m, i] of stallPaint) m.opacity = clamp(sep * 5 - i, 0, 1) * .75;
    tiles.position.set(Math.round(sim.x / TILE) * TILE, 0, Math.round(sim.z / TILE) * TILE);
    for (const c of clouds) {
      const w = (h, p) => h + BOX * Math.round((p - h) / BOX); c.position.set(w(c.home[0], sim.x), c.home[1], w(c.home[2], sim.z));
      const d = c.position.distanceTo(plane.position); c.visible = d > 260; c.material.opacity = clamp((d - 260) / 500, 0, 1) * clamp((4600 - d) / 1200, 0, 1) * .85;
    }

    // oklar
    const k = 5.4, spin = sim.mode === 'spin', orig = V3(0, .95, .1).applyMatrix4(plane.matrixWorld), body = up.clone().applyQuaternion(plane.quaternion);
    const yaw = V3(Math.cos(sim.hdg * D2R), 0, Math.sin(sim.hdg * D2R)), b = sim.bank * D2R, L = sim.n * k, on = opt.vectors, comp = on && sim.mode === 'fly' && sim.bank > 4;
    const liftDir = sim.mode === 'fly' ? yaw.clone().multiplyScalar(-Math.sin(b)).addScaledVector(up, Math.cos(b)) : body;
    arrows.lift.set(orig, liftDir, on ? L : 0); arrows.weight.set(plane.position, V3(0, -1, 0), on ? k : 0);
    arrows.vert.set(orig, up, comp ? L * Math.cos(b) : 0); arrows.horiz.set(orig, yaw.clone().negate(), comp ? L * Math.sin(b) : 0);
    closeV.visible = closeH.visible = comp;
    if (comp) {
      closeV.scale.y = L * Math.cos(b); closeH.scale.x = L * Math.sin(b); closeV.rotation.y = closeH.rotation.y = -sim.hdg * D2R;
      closeV.position.copy(orig).addScaledVector(yaw, -L * Math.sin(b)).addScaledVector(up, L * Math.cos(b) / 2);
      closeH.position.copy(orig).addScaledVector(up, L * Math.cos(b)).addScaledVector(yaw, -L * Math.sin(b) / 2);
    }
    frame.visible = on && (sim.mode === 'fly' || sim.mode === 'stall'); frame.position.copy(plane.position); frame.rotation.y = -sim.hdg * D2R;
    wingAxis.rotation.z = b; arcG.setDrawRange(0, Math.round(clamp(sim.bank, 0, 178)) * 6);
    circle.visible = sim.mode === 'fly' && sim.bank > 3;
    if (circle.visible) { const R = sim.radius; circle.scale.set(R, 1, R); circle.position.copy(plane.position).addScaledVector(yaw, -R); }

    // kokpit kamerası (yalnız ön cam bölgesi)
    const view = (r, cam) => { if (r.w < 2 || r.h < 2) return; const y = st.H - r.y - r.h; renderer.setViewport(r.x, y, r.w, r.h); renderer.setScissor(r.x, y, r.w, r.h); cam.aspect = r.w / r.h; cam.updateProjectionMatrix(); renderer.render(scene, cam); };
    camIn.position.set(-.27, .55, -.35).applyMatrix4(plane.matrixWorld);
    camIn.quaternion.copy(plane.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler((-7 + j(.5)) * D2R, 0, 0)));
    camIn.fov = clamp(40 * rects.win.h / rects.win.w * 1.7, 34, 58);
    view(rects.win, camIn);

    // dış kamera: normalde uçağın arkasında döner, spin'de yönü sabit kalır
    const target = -sim.hdg * D2R; let dy = Math.atan2(Math.sin(target - st.yaw), Math.cos(target - st.yaw));
    if (!spin && (sim.mode !== 'stall' || sim.ctl.antiYaw) && !(sim.mode === 'recover' && Math.abs(sim.yawRate) > 15)) st.yaw += dy * (1 - Math.exp(-dt / .5));
    // "Güzergâh" seçilince iki dış görüntü yer değiştirir
    const far = opt.cam === 'yol', chase = far ? rects.path : rects.out, route = far ? rects.out : rects.path, key = far ? 'arka' : opt.cam;
    const [az, el, dist] = { arka: [0, 9, 19 + Math.max(0, sim.n - 1) * 8], yan: [1.35, 5, 20 + Math.max(0, sim.n - 1) * 7] }[key];
    const D = spin ? 30 : dist, e = clamp((spin ? 14 : el) * D2R + (far ? 0 : st.oy), -.6, 1.45), a = st.yaw + az + (far ? 0 : st.ox);
    const want = V3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(D);
    if (!st.pos || st.view !== key) st.pos = want.clone(); else st.pos.lerp(want, 1 - Math.exp(-dt / .35)); st.view = key;
    const f = plane.position.clone(); f.y += 1.6;
    camOut.position.copy(f).addScaledVector(st.pos, Math.max(1, 1.05 / (chase.w / chase.h))); camOut.lookAt(f);
    if (!far) view(chase, camOut);

    const drop = sim.snap ? sim.snap.alt - sim.alt : 0, post = sim.mode !== 'fly', turning = !post && sim.bank > 8;
    const pd = post ? 230 + drop * 1.6 : turning ? clamp(sim.radius * 3.2, 420, 1700) : 620, goal = post ? V3(0, drop * .45, 0) : turning ? yaw.clone().multiplyScalar(-Math.min(sim.radius, 560)) : V3(0, 0, 0), pe = (post ? 12 : 30) * D2R;
    if (!st.pf || st.epochP !== sim.epoch) { st.pf = goal; st.pd = pd; st.pe = pe; st.epochP = sim.epoch; } else { const k = 1 - Math.exp(-dt / 1.1); st.pf.lerp(goal, k); st.pd += (pd - st.pd) * k; st.pe += (pe - st.pe) * k; }
    const pa = .75 + (far ? st.ox : 0), pel = clamp(st.pe + (far ? st.oy : 0), -.2, 1.45), c0 = plane.position.clone().add(st.pf);
    camPath.position.copy(c0).addScaledVector(V3(Math.sin(pa) * Math.cos(pel), Math.sin(pel), Math.cos(pa) * Math.cos(pel)), st.pd * Math.max(1, 1.15 / (route.w / route.h))); camPath.lookAt(c0);
    plane.scale.setScalar(clamp(st.pd / 95, 3, 9)); view(route, camPath); plane.scale.setScalar(1); plane.updateMatrixWorld(); if (far) view(chase, camOut);

    const lab = {}; for (const n in arrows) lab[n] = arrows[n].visible && !far ? project(arrows[n].tip.clone()) : null;
    lab.bank = !far && frame.visible && sim.bank > 4 ? project(plane.position.clone().addScaledVector(yaw, Math.cos(b / 2) * 9.6).addScaledVector(up, Math.sin(b / 2) * 9.6)) : null;
    lab.ground = !far && frame.visible ? project(plane.position.clone().addScaledVector(yaw, 9.3).addScaledVector(up, -.7)) : null;
    lab.radius = far && circle.visible ? project(plane.position.clone().addScaledVector(yaw, -sim.radius), camPath) : null;
    return lab;
  }
  return { render, land: landTexture.canvas, tile: TILE, orbit(dx, dy) { st.ox -= dx; st.oy += dy; }, resetOrbit() { st.ox = st.oy = 0; },
    resize(w, h, pr) { st.W = w; st.H = h; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); } };
}
