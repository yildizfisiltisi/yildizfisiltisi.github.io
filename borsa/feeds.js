// Binance herkese açık veri: saniyelik fiyat (WebSocket, yedek REST) ve geçmiş mumlar.
import { DIP, FX } from './universe.js';
import { series, M5, H1, SLIP } from './engine.js';
const BN = ['https://data-api.binance.vision', 'https://api.binance.com'];
const WS = ['wss://data-stream.binance.vision/stream', 'wss://stream.binance.com:9443/stream'];
const NEWS = 'https://raw.githubusercontent.com/yildizfisiltisi/yildizfisiltisi.github.io/borsa-veri/live.json';
export const nowS = () => Math.floor(Date.now() / 1000);
export const feed = { raw: { H: {}, M: {} }, data: { H: {}, M: {} }, book: {}, last: 0, mode: 'bekliyor', rate: 0, news: null };

let bn = 0;
async function api(path) {
  let err;
  for (let i = 0; i < BN.length; i++) { const k = (bn + i) % BN.length; try { const r = await fetch(BN[k] + '/api/v3/' + path, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); bn = k; return j; } catch (e) { err = e; if (/418|429/.test(e.message)) break; } }
  throw err;
}
const SEC = { H: H1, M: M5 }, IV = { H: '1h', M: '5m' };
const kl = r => r.map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4]]);
async function pool(items, n, fn) { const q = [...items]; let bad = 0; await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const x = q.shift(); try { await fn(x); } catch { bad++; } } })); return bad; }
function set(K, s, bars) { feed.raw[K][s] = bars; const now = Date.now() / 1000; feed.data[K][s] = series(bars.filter(b => b[0] + SEC[K] <= now)); }

/** Sondaki mumları tazele; yoksa en az `need` mum indir */
async function fresh(K, s, need) {
  const have = feed.raw[K][s], sec = SEC[K], gap = have?.length ? Math.ceil((nowS() - have.at(-1)[0]) / sec) + 1 : need;
  if (gap > 1000 && have) feed.raw[K][s] = undefined;
  const b = kl(await api(`klines?symbol=${s}&interval=${IV[K]}&limit=${Math.min(1000, gap)}`)); if (!b.length) return;
  set(K, s, [...(feed.raw[K][s] ?? []).filter(x => x[0] < b[0][0]), ...b]);
}
/** Geçmişe doğru `from` zamanına kadar uzat */
async function back(K, s, from) {
  for (let k = 0; k < 130; k++) { const b = feed.raw[K][s]; if (!b?.length || b[0][0] <= from) return; const r = kl(await api(`klines?symbol=${s}&interval=${IV[K]}&limit=1000&endTime=${b[0][0] * 1000 - 1}`)); if (!r.length) return; feed.raw[K][s] = [...r, ...b]; if (r.length < 1000) break; }
}
export const hours = syms => pool(syms, 8, s => fresh('H', s, s === 'BTCUSDT' ? 1000 : 520));
export const fives = () => pool(DIP, 8, s => fresh('M', s, 400));
export async function init(syms) {
  await Promise.all([hours(syms), fives()]);
  await back('H', 'BTCUSDT', nowS() - 1300 * H1).catch(() => {}); if (feed.raw.H.BTCUSDT) set('H', 'BTCUSDT', feed.raw.H.BTCUSDT);
}
export async function deep(syms, from, say = () => {}) {
  let n = 0; const jobs = [...syms.map(s => ['H', s, from - 1210 * H1]), ...DIP.map(s => ['M', s, from - 310 * M5])];
  const bad = await pool(jobs, 10, async ([K, s, f]) => { await back(K, s, f); set(K, s, feed.raw[K][s]); say(++n, jobs.length); }); return bad;
}

// ---- saniyelik fiyat ----
let ws, wsn = 0, cnt = 0, want = [], polling = false;
const put = (s, b, a, c, ch) => { if (!(b > 0 && a > 0)) return; const o = feed.book[s]; feed.book[s] = { b, a, c: c ?? (b + a) / 2, ch: ch ?? o?.ch, t: Date.now() }; feed.last = Date.now(); cnt++; };
setInterval(() => { feed.rate = cnt; cnt = 0; }, 1000);
export function stream(syms, on) {
  want = [...syms, FX]; ws?.close(); const w = ws = new WebSocket(WS[wsn % WS.length] + '?streams=' + want.map(s => s.toLowerCase() + '@ticker').join('/'));
  w.onmessage = e => { const d = JSON.parse(e.data).data; if (!d?.s) return; put(d.s, +d.b, +d.a, +d.c, +d.P / 100); feed.mode = 'canlı'; feed.wsT = Date.now(); on(); };
  w.onclose = () => { if (w !== ws) return; wsn++; setTimeout(() => { if (w === ws) stream(syms, on); }, 4000); };
}
/** Az işlem gören varlıklar akışta susabilir: tüm fiyatları toplu eşitle */
export async function sync() { if (want.length) for (const x of await api('ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(want)))) put(x.symbol, +x.bidPrice, +x.askPrice, +x.lastPrice, +x.priceChangePercent / 100); }
/** Akış 5 saniye susarsa 2 saniyede bir REST ile sürdür */
export async function poll(on) {
  if (polling || !want.length || Date.now() - (feed.wsT ?? 0) < 5000) return; polling = true;
  try { for (const x of await api('ticker/bookTicker?symbols=' + encodeURIComponent(JSON.stringify(want)))) put(x.symbol, +x.bidPrice, +x.askPrice); feed.mode = 'yedek (2 sn)'; on(); } catch { if (Date.now() - feed.last > 15000) feed.mode = 'kesildi'; } finally { polling = false; }
}
/** yön: 1 alış emri (satıcı fiyatı), -1 satış emri (alıcı fiyatı), 0 değerleme. Bayat fiyattan emir verilmez. */
export function px(s, d) { const x = feed.book[s]; if (!x) return null; if (!d) return x.b; if (Date.now() - x.t > 150000 || Date.now() - feed.last > 20000) return null; return d > 0 ? x.a : x.b; }
export const fx = () => feed.book[FX]?.b ?? null;
export async function news() { try { const r = await fetch(NEWS, { signal: AbortSignal.timeout(12000) }); if (r.ok) feed.news = await r.json(); } catch { /* haber şart değil */ } }
