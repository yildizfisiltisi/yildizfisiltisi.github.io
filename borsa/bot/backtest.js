// node borsa/bot/backtest.js veri/hist.json : saklanan hisse geçmişinde üç risk seviyesini sınar
import { readFileSync } from 'node:fs';
import * as E from '../engine.js';
import { BYSYM } from '../universe.js';
let h; try { h = JSON.parse(readFileSync(process.argv[2])); } catch { console.log('geçmiş dosyası yok, test atlandı'); process.exit(0); }
const mk = s => h.sym[s] && E.prepare(BYSYM[s] ?? { s, code: s, m: 'MACRO' }, h.sym[s].b, h.sym[s].d);
const data = { sym: Object.fromEntries(Object.keys(h.sym).filter(s => BYSYM[s]).map(s => [s, mk(s)])), index: { BIST: mk('XU100.IS'), US: mk('^GSPC') }, fx: mk('USDTRY=X') };
const first = Math.min(...Object.values(data.sym).map(p => p.t[90] ?? Infinity)), end = Math.max(...Object.values(data.sym).map(p => p.t.at(-1) ?? 0)) + 900;
const mid = Math.round((first + (end - first) / 2) / 900) * 900, f = x => (x * 100).toFixed(1) + '%';
const free = structuredClone(E.FEES); free.US.fixUsd = 0;
console.log(Object.keys(data.sym).length, 'varlık', new Date(first * 1000).toISOString(), new Date(end * 1000).toISOString());
for (const [n, a, b] of [['tüm dönem', first, end], ['1. yarı', first, mid], ['2. yarı', mid, end]])
  for (const [mn, markets, fees] of [['BIST', ['BIST'], E.FEES], ['ABD 1,5$', ['US'], E.FEES], ['ABD ücretsiz', ['US'], free]]) {
    console.log(n, mn, 'al-tut', f(E.holdReturn(data, markets, a, b) ?? 0));
    for (const profile of ['low', 'mid', 'high']) { const r = E.newRun({ capital: 5000, profile, markets, fees, t: a }); E.replay(r, data, b); const s = E.stats(r); console.log('   ', profile, f(r.curve.at(-1)[1] / 5000 - 1), 'düşüş', f(r.maxDD), 'işlem', s.n, 'kârlı', s.win == null ? '-' : f(s.win)); }
  }
