// GitHub Actions'ta çalışır: haber başlıklarını toplayıp <klasör>/live.json yazar.
import { writeFile, mkdir } from 'node:fs/promises';
import { UNIVERSE, STOCK } from '../universe.js';
import { scoreHeadline } from '../news.js';
const OUT = process.argv[2] ?? 'veri', now = Math.floor(Date.now() / 1000), errors = [], seen = new Set(), news = [];
const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();
const TR = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=tr&gl=TR&ceid=TR:tr`;
const EN = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=en-US&gl=US&ceid=US:en`;
const names = STOCK.slice(0, 16).map(u => `"${u.name}"`);
for (const u of [TR('bitcoin kripto'), TR('kripto para piyasası yorum'), TR('ons altın'), EN('bitcoin OR ethereum OR solana OR XRP price'), EN('crypto market'), EN('gold price'), EN(`(${names.slice(0, 8).join(' OR ')}) stock`), EN(`(${names.slice(8).join(' OR ')}) stock`)]) {
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
    for (const it of (await r.text()).match(/<item>[\s\S]*?<\/item>/g) ?? []) {
      const f = k => dec(it.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`))?.[1] ?? '');
      const src = f('source'), title = f('title').replace(src ? ' - ' + src : '\0', ''), t = Math.floor(Date.parse(f('pubDate')) / 1000), url = f('link');
      if (!title || !(t <= now) || now - t > 48 * 3600 || seen.has(title) || !url.startsWith('https://')) continue;
      seen.add(title); news.push({ t, title, src, url, ...scoreHeadline(title) });
    }
  } catch (e) { errors.push(e.message); }
}
if (!news.length) { console.error('Haber alınamadı', errors); process.exit(1); }
await mkdir(OUT, { recursive: true });
await writeFile(OUT + '/live.json', JSON.stringify({ t: now, news: news.sort((a, b) => b.t - a.t).slice(0, 120) }));
console.log(`haber ${news.length}, hata ${errors.length}`, errors);
