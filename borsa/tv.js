// Hisse fiyatı + gösterge + şirket verisi: TradingView'in herkese açık tarama ucu (resmî bir API değildir).
import { UNIVERSE } from './universe.js';
const M = { 'BIST:XU100': 'XU100.IS', 'SP:SPX': '^GSPC', 'FX_IDC:USDTRY': 'USDTRY=X' };
const MAP = { ...Object.fromEntries(UNIVERSE.filter(u => u.tv).map(u => [u.tv, u.s])), ...M };
const COLS = ['close', 'update_mode', 'time|15', 'open|15', 'high|15', 'low|15', 'close|15', 'volume|15', 'time[1]|15', 'open[1]|15', 'high[1]|15', 'low[1]|15', 'close[1]|15', 'volume[1]|15',
  'EMA20|15', 'EMA50|15', 'RSI|15', 'ATR|15', 'SMA50', 'SMA200', 'Perf.1M', 'Volatility.M', 'price_earnings_ttm', 'return_on_equity', 'debt_to_equity', 'total_revenue_yoy_growth_ttm', 'recommendation_mark', 'close[1]|5'];
export async function quotes(opt = {}) {
  // Düz metin gövde: tarayıcıda ön-istek (preflight) gerektirmez
  const r = await fetch('https://scanner.tradingview.com/global/scan', { method: 'POST', body: JSON.stringify({ symbols: { tickers: Object.keys(MAP) }, columns: COLS }), signal: AbortSignal.timeout(15000), ...opt });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const now = Math.floor(Date.now() / 1000), out = {};
  for (const { s, d } of (await r.json()).data ?? []) {
    const [p, mode, t, o, h, l, c, v, t1, o1, h1, l1, c1, v1, e20, e50, rsi, atr, s50, s200, m1, vol, pe, roe, de, rg, rec, p5] = d;
    if (!(p > 0) || !t) continue;
    const delay = +(/_(\d+)$/.exec(mode)?.[1] ?? 0);
    out[MAP[s]] = { p, p5, pt: Math.min(now - delay, t + 900), delay, bars: [t1 && [t1, o1, h1, l1, c1, v1 ?? 0], [t, o, h, l, c, v ?? 0]].filter(b => b && b[4] > 0),
      q: { p, e20, e50, rsi, atr, s50, s200, m1, vol }, fund: pe != null || roe != null || rec != null ? { pe, roe, de, rg, rec } : null };
  }
  if (!Object.keys(out).length) throw new Error('boş yanıt');
  return out;
}
