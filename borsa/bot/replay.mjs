// node replay.mjs live.json model.json [başlangıç oranı] : kaydedilmiş gerçek alıcı/satıcı fiyatında uygulamanın motorunu çalıştırır
import { readFileSync } from 'node:fs';
import { COINS, Brain, newRun, decide, equity, KEEP } from '../engine.js';
const d = JSON.parse(readFileSync(process.argv[2])), model = JSON.parse(readFileSync(process.argv[3])), from = +(process.argv[4] ?? 0);
const q = d.q.filter(x => COINS.every(c => x[c.s])), t0 = Math.ceil(q[0].q / 1000) + 1, t1 = Math.min(d.t1, Math.floor(q.at(-1).q / 1000) - 1), start = Math.floor(t0 + (t1 - t0) * from);
const LAT = +(process.env.LAT ?? 200); // karardan emre gecikme (ms)
const K = COINS.map(c => new Map(d.k[c.c].map(x => [x[0], x])));
for (const [risk, pace, fee] of [['mid', 10, 0], ['mid', 5, 0], ['mid', 18, 0], ['high', 10, 0], ['mid', 10, 0.00075]]) {
  const b = new Brain(model); let i = 0, run = null; const book = ms => { while (i + 1 < q.length && q[i + 1].q <= ms) i++; return COINS.map(c => q[i][c.s]); };
  for (let t = d.t0; t < t0; t++) b.tape.forEach((T, j) => { const x = K[j].get(t - 1); if (x) T.push(...x); });
  const h = [0, 0];
  for (let t = t0; t <= t1; t++) {
    b.tape.forEach((T, j) => { const x = K[j].get(t - 1); if (x) T.push(...x); }); if (!b.ok) continue;
    const look = b.look(t, book(t * 1000 + 250)); if (t < start) continue; run ??= newRun({ tl: 5000, fx: 51.4, ask: 51.4, risk, pace, fee, t: t - 1 }); const bk = book(t * 1000 + 250 + LAT);
    const e = decide(run, look, bk, t); run.end = bk; if ((t - start) % 60 === 59) (run.pm ??= [run.cap]).push(e);
  }
  const r = (run.pm ?? []).slice(1).map((x, i) => (x / run.pm[i] - 1) * 1e4), mu = r.reduce((a, x) => a + x, 0) / r.length, sd = Math.sqrt(r.reduce((a, x) => a + (x - mu) ** 2, 0) / (r.length - 1));
  console.log(`  dakikalık ort ${mu.toFixed(2)} bp, t = ${(mu / sd * Math.sqrt(r.length)).toFixed(2)}, artı dakika ${r.filter(x => x > 0).length}/${r.length}`);
  const e = equity(run, run.end) / run.cap - 1, m = run.active / 60, by = {}; for (const x of run.tape) by[x.c] = (by[x.c] ?? 0) + 1;
  console.log(`${risk} tempo ${pace} komisyon ${fee * 100}%: ${m.toFixed(0)} dk, ${run.orders} işlem (${(run.orders / m).toFixed(1)}/dk), sonuç ${(e * 100).toFixed(4)}%, düşüş ${(run.dd * 100).toFixed(3)}%, kârlı %${(run.wins / run.closed * 100).toFixed(0)}, ciroda ${(e * run.cap / run.turnover * 1e4).toFixed(3)} bp, makas ${(run.spreadPaid / run.turnover * 1e4).toFixed(3)} bp, yön isabeti %${(b.card.hit / b.card.n * 100).toFixed(1)}`, JSON.stringify(by));
}
const f = q.find(x => x.q >= start * 1000); console.log('al-tut:', ['BTCUSDT', 'ETHUSDT'].map(s => s + ' ' + ((q.at(-1)[s][0] / f[s][1] - 1) * 100).toFixed(3) + '%').join(', '));
