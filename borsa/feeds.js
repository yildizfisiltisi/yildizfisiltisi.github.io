// Binance herkese açık veri: 1 saniyelik mumlar + saniyede 10 kez alıcı/satıcı fiyatı.
import { COINS, KEEP } from './engine.js';
const REST = ['https://data-api.binance.vision', 'https://api.binance.com'], WS = ['wss://data-stream.binance.vision/stream', 'wss://stream.binance.com:9443/stream'];
const IDX = Object.fromEntries(COINS.map((c, i) => [c.s.toLowerCase(), i])), FX = 'usdttry';
export const net = { book: COINS.map(() => null), fx: null, at: 0, msgs: 0, rate: 0, state: 'bağlanıyor' };
let r = 0, w = 0, ws, brain, buf = null;
async function api(path) { let err; for (let i = 0; i < REST.length; i++) { const k = (r + i) % REST.length; try { const x = await fetch(REST[k] + '/api/v3/' + path, { signal: AbortSignal.timeout(10000) }); if (!x.ok) throw new Error('HTTP ' + x.status); r = k; return await x.json(); } catch (e) { err = e; } } throw err; }

async function fill() { // eksik saniyeleri REST ile tamamla, sonra akıştan bekleyenleri ekle
  const now = Math.floor(Date.now() / 1000);
  await Promise.all(COINS.map(async (c, i) => {
    const T = brain.tape[i]; let t = Math.max(T.t.at(-1) + 1 || 0, now - KEEP);
    if (T.t.length && T.t.at(-1) < now - KEEP) for (const k of ['t', 'c', 'v', 'f']) T[k].length = 0;
    for (; t < now; t += 1000) for (const k of await api(`klines?symbol=${c.s}&interval=1s&limit=1000&startTime=${t * 1000}`)) if (k[6] < Date.now()) T.push(k[0] / 1000, +k[4], +k[7], +k[10]);
  }));
  const b = buf; buf = null; for (const x of b ?? []) brain.tape[x[0]].push(...x.slice(1));
}
export function connect(b, onMsg) {
  brain = b; buf = []; const s = ws = new WebSocket(WS[w++ % WS.length] + '?streams=' + [...Object.keys(IDX).flatMap(x => [x + '@kline_1s', x + '@depth5@100ms']), FX + '@bookTicker'].join('/'));
  s.onopen = () => fill().catch(e => { net.state = 'geçmiş alınamadı'; console.error(e); s.close(); });
  s.onmessage = e => {
    const m = JSON.parse(e.data), [sym, kind] = m.stream.split('@'), d = m.data, i = IDX[sym]; net.at = Date.now(); net.msgs++; net.state = 'canlı';
    if (sym === FX) net.fx = { b: +d.b, a: +d.a };
    else if (kind === 'kline_1s') { if (d.k.x) { const x = [i, d.k.t / 1000, +d.k.c, +d.k.q, +d.k.Q]; if (buf) buf.push(x); else brain.tape[i].push(...x.slice(1)); } }
    else if (d.bids?.[0] && d.asks?.[0]) net.book[i] = [+d.bids[0][0], +d.asks[0][0], +d.bids[0][1], +d.asks[0][1]];
    onMsg();
  };
  s.onclose = () => { if (s === ws) { net.state = 'yeniden bağlanıyor'; setTimeout(() => connect(b, onMsg), 1500); } };
}
setInterval(() => { net.rate = net.msgs; net.msgs = 0; if (net.at && Date.now() - net.at > 8000) { net.at = Date.now(); ws?.close(); } }, 1000);
export async function rate() { const x = await api('ticker/bookTicker?symbol=USDTTRY'); net.fx ??= { b: +x.bidPrice, a: +x.askPrice }; }
export const ready = () => !buf && net.fx && net.book.every(Boolean) && brain?.ok && Date.now() - net.at < 3000;
