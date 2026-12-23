// GitHub Actions'ta çalışır: hisse, haber ve şirket verilerini toplayıp OUT klasörüne JSON yazar.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { UNIVERSE, MACRO } from '../universe.js';
import { quotes } from '../tv.js';
import { scoreHeadline } from '../news.js';

const OUT = process.argv[2] ?? 'veri';
const now = Math.floor(Date.now() / 1000), errors = [];
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, opt = {}, tries = 2) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { ...opt, headers: { ...UA, ...opt.headers }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r;
    } catch (e) { if (i >= tries || /429|403/.test(e.message)) throw e; await sleep(1500 * i); }
  }
}
async function pool(items, n, fn) { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const x = q.shift(); try { await fn(x); } catch (e) { errors.push(`${x.s ?? x}: ${e.message}`); } } })); }
const r4 = x => x == null ? null : +x.toPrecision(7);

async function yahoo(sym, interval, range) {
  const r = await (await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=${interval}&range=${range}`)).json();
  const c = r.chart?.result?.[0]; if (!c?.timestamp) throw new Error('boş yanıt');
  const q = c.indicators.quote[0], b = [];
  c.timestamp.forEach((t, i) => { if (q.close[i] != null && q.open[i] != null) b.push([t, r4(q.open[i]), r4(q.high[i]), r4(q.low[i]), r4(q.close[i]), q.volume[i] ?? 0]); });
  // Yahoo'nun son satırı 15 dk ızgarasına oturmayan anlık fiyattır; mum sayma.
  if (interval === '15m' && b.length && b.at(-1)[0] % 900) b.pop();
  return b;
}

const stocks = UNIVERSE.filter(u => u.m !== 'CRYPTO').map(u => u.s), macro = MACRO;
await mkdir(OUT, { recursive: true });
const old = await readFile(OUT + '/hist.json', 'utf8').then(JSON.parse).catch(() => null);
const prev = await readFile(OUT + '/live.json', 'utf8').then(JSON.parse).catch(() => null);

// Uzun geçmiş: 12 saatte bir, tek tek ve yavaşça. Yahoo sınır koyarsa ısrar etmeden bırakır, bir saat sonra dener.
let histT = old?.t ?? 0, tryT = prev?.tryT ?? 0;
const hist = { t: histT, sym: { ...old?.sym } };
if (now - histT > 12 * 3600 && now - tryT > 3600) {
  tryT = now; let got = 0;
  for (const s of [...macro, ...stocks]) {
    try { const a = await yahoo(s, '15m', '60d'); await sleep(700); const d = await yahoo(s, '1d', '1y'); await sleep(700); hist.sym[s] = { b: a, d: d.map(x => [x[0], x[4]]) }; got++; }
    catch (e) { errors.push(`geçmiş ${s}: ${e.message}`); if (/429|403/.test(e.message)) break; }
  }
  if (got) { hist.t = got > stocks.length / 2 ? now : histT || 1; histT = hist.t; await writeFile(OUT + '/hist.json', JSON.stringify(hist)); }
  console.log('geçmiş:', got, 'varlık');
}

// Güncel mumlar: her çalışmada son iki mum eklenir, 15 gün saklanır
const live = { t: now, histT, tryT, newsT: prev?.newsT ?? 0, bars: prev?.bars ?? {}, news: [], errors };
let nQ = 0;
try {
  for (const [s, x] of Object.entries(await quotes({ headers: UA }))) {
    const done = x.bars.filter(b => b[0] + 900 <= x.pt), f = done[0]?.[0]; nQ++; if (!done.length) continue;
    live.bars[s] = [...(live.bars[s] ?? []).filter(b => b[0] < f && b[0] > now - 15 * 86400), ...done.map(b => b.map((v, i) => i ? r4(v) : v))];
  }
} catch (e) { errors.push('fiyat: ' + e.message); }

// Haberler
const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();
const TR = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=tr&gl=TR&ceid=TR:tr`;
const EN = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=en-US&gl=US&ceid=US:en`;
const byName = (m, k) => { const n = UNIVERSE.filter(u => u.m === m && !u.fund).map(u => `"${u.name}"`), o = []; while (n.length) o.push(n.splice(0, k).join(' OR ')); return o; };
const seen = new Set();
await pool([TR('borsa istanbul hisse'), TR('BIST 100 yorum analiz'), TR('altın fiyatları'), ...byName('BIST', 7).map(q => TR(`(${q}) hisse`)), EN('stock market wall street'), ...byName('US', 6).map(q => EN(`(${q}) stock`)), EN('bitcoin OR ethereum OR solana OR XRP price')], 3, async u => {
  const x = await (await get(u)).text();
  for (const it of x.match(/<item>[\s\S]*?<\/item>/g) ?? []) {
    const f = k => dec(it.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`))?.[1] ?? '');
    const src = f('source'), title = f('title').replace(src ? ' - ' + src : '\0', ''), t = Math.floor(Date.parse(f('pubDate')) / 1000), url = f('link');
    if (!title || !(t <= now) || now - t > 48 * 3600 || seen.has(title) || !url.startsWith('https://')) continue;
    seen.add(title); live.news.push({ t, title, src, url, ...scoreHeadline(title) });
  }
});
if (!live.news.length) live.news = prev?.news ?? []; else live.newsT = now;
live.news = live.news.sort((a, b) => b.t - a.t).filter((n, i) => i < 60 || n.syms.length).slice(0, 220);

if (!nQ && !live.newsT) { console.error('Hiç veri alınamadı', errors); process.exit(1); }
await writeFile(OUT + '/live.json', JSON.stringify(live));
console.log(`fiyat ${nQ}, haber ${live.news.length}, hata ${errors.length}`, errors.slice(0, 8));
