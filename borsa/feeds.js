// Tarayıcı veri bağlantıları. Kripto: Binance (anlık). Hisse: tv.js (15 dk gecikmeli). Haber: Actions'ın topladığı JSON.
import { UNIVERSE, BYSYM } from './universe.js';
import { prepare, BAR } from './engine.js';
import { quotes } from './tv.js';

const LOCAL = new URLSearchParams(location.search).get('veri'); // yalnız geliştirme: ?veri=yerel
const RAW = LOCAL === 'yerel' ? './veri/' : 'https://raw.githubusercontent.com/yildizfisiltisi/yildizfisiltisi.github.io/borsa-veri/';
const BN = ['https://data-api.binance.vision', 'https://api.binance.com'];
const WS = ['wss://data-stream.binance.vision/stream', 'wss://stream.binance.com:9443/stream'];
const CR = UNIVERSE.filter(u => u.m === 'CRYPTO');
const nowS = () => Math.floor(Date.now() / 1000);

export const feed = { hist: null, live: null, bars: {}, daily: {}, data: { sym: {}, index: {}, fx: null }, fund: {}, q: {}, past5: {}, wsT: 0, status: { crypto: 'bekliyor', stock: 'bekliyor', news: 'bekliyor', stockT: 0, newsT: 0 } };

async function json(url, ms = 25000) { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
let bn = 0;
async function binance(path) {
  for (let i = 0; i < BN.length; i++) { const k = (bn + i) % BN.length; try { const j = await json(BN[k] + '/api/v3/' + path, 12000); bn = k; return j; } catch (e) { if (i === BN.length - 1) throw e; } }
}
const kl = r => r.map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4], +k[5]]);
function merge(a = [], b = []) { if (!b.length) return a; const f = b[0][0]; return [...a.filter(x => x[0] < f), ...b]; }

function rebuild(s) {
  const meta = BYSYM[s] ?? { s, code: s, m: 'MACRO' }, q = feed.q[s], b = feed.bars[s] ?? [], d = feed.daily[s] ?? []; if (!q && (!b.length || !d.length)) return;
  const live = q ? { p: q.p, t: q.pt } : feed.data.sym[s]?.live, end = q ? q.pt : nowS(), p = prepare(meta, b.filter(x => x[0] + BAR <= end), d);
  p.live = live; p.q = q?.q; p.past5 = q ? q.p5 : feed.past5[s];
  if (BYSYM[s]) feed.data.sym[s] = p;
  if (s === 'USDTRY=X') feed.data.fx = p;
  if (s === 'XU100.IS') feed.data.index.BIST = p;
  if (s === '^GSPC') feed.data.index.US = p;
  if (s === 'BTCTRY') feed.data.index.CRYPTO = p;
}
function tick(s, p, t) { const x = feed.data.sym[s]; if (x && (!x.live || t >= x.live.t)) x.live = { p, t }; }

async function crypto(first) {
  let ok = 0, err;
  await Promise.all(CR.map(async u => {
    try {
      const have = feed.bars[u.s], gap = have ? Math.ceil((nowS() - have.at(-1)[0]) / BAR) + 2 : 1000;
      const jobs = [binance(`klines?symbol=${u.s}&interval=15m&limit=${Math.min(1000, gap)}`)];
      if (first || !feed.daily[u.s] || nowS() - feed.daily[u.s].at(-1)[0] > 86400) jobs.push(binance(`klines?symbol=${u.s}&interval=1d&limit=365`));
      const [b, d] = await Promise.all(jobs); const m = await binance(`klines?symbol=${u.s}&interval=1m&limit=6`).catch(() => null); feed.past5[u.s] = m?.length === 6 ? +m[0][4] : null;
      feed.bars[u.s] = merge(have, kl(b)); if (d) feed.daily[u.s] = kl(d).map(x => [x[0], x[4]]);
      rebuild(u.s); tick(u.s, feed.bars[u.s].at(-1)[4], nowS()); ok++;
    } catch (e) { err = e; }
  }));
  if (ok) { feed.status.crypto = 'canlı'; } else feed.status.crypto = 'erişilemiyor' + (err ? ` (${err.message})` : '');
}
async function stocks() {
  try {
    const all = await quotes(); feed.q = all;
    for (const [s, x] of Object.entries(all)) { feed.bars[s] = merge(feed.bars[s], x.bars); if (x.fund) feed.fund[s] = x.fund; rebuild(s); }
    feed.status.stock = 'gecikmeli'; feed.status.stockT = nowS();
  } catch (e) { feed.status.stock = `erişilemiyor (${e.message})`; }
}
// Haber + saklanan mum geçmişi (Actions'ın yazdığı dosyalar). Yoksa sistem bunlarsız da çalışır.
async function archiveFiles() {
  try {
    const l = await json(RAW + 'live.json', 12000);
    if (l.t !== feed.live?.t) {
      feed.live = l;
      if (!feed.hist || l.histT !== feed.hist.t) { const h = await json(RAW + 'hist.json').catch(() => null); if (h) { feed.hist = h; for (const [s, x] of Object.entries(h.sym)) { feed.bars[s] = merge(x.b, feed.bars[s]); feed.daily[s] = x.d; } } }
      for (const [s, b] of Object.entries(l.bars)) { const m = new Map([...(feed.bars[s] ?? []), ...b].map(x => [x[0], x])); feed.bars[s] = [...m.values()].sort((x, y) => x[0] - y[0]); rebuild(s); }
    }
    feed.status.newsT = l.newsT; feed.status.news = nowS() - l.t > 2 * 3600 ? 'eski' : 'güncel';
  } catch { feed.status.news = feed.live ? 'eski' : 'henüz yok'; }
}
export async function refresh(first) { await Promise.all([crypto(first), archiveFiles()]); await stocks(); }

let wsn = 0;
export function stream(onTick) {
  const w = new WebSocket(WS[wsn++ % WS.length] + '?streams=' + CR.map(u => u.s.toLowerCase() + '@miniTicker').join('/'));
  w.onmessage = e => { const d = JSON.parse(e.data).data; if (!d) return; feed.wsT = nowS(); tick(d.s, +d.c, Math.floor(d.E / 1000)); onTick(d.s, +d.c); };
  w.onclose = () => setTimeout(() => stream(onTick), 5000);
}
/** Anlık akış kesilirse tek istekle son fiyatları al */
export async function pollCrypto() {
  if (nowS() - feed.wsT < 15) return;
  for (const x of await binance('ticker/price?symbols=' + encodeURIComponent(JSON.stringify(CR.map(u => u.s))))) tick(x.symbol, +x.price, nowS());
}
/** Kapalı kalınan süre / geçmiş test için eski kripto mumlarını tamamla */
export async function deepCrypto(from) {
  await Promise.all(CR.map(async u => {
    for (let k = 0; k < 20; k++) {
      const b = feed.bars[u.s]; if (!b?.length || b[0][0] <= from) return;
      const r = kl(await binance(`klines?symbol=${u.s}&interval=15m&limit=1000&endTime=${b[0][0] * 1000 - 1}`)); if (!r.length) return;
      feed.bars[u.s] = [...r, ...b]; 
    }
  }));
  for (const u of CR) rebuild(u.s);
}
