// İzlenen varlıklar. alias: haber başlığında aranacak adlar.
const B = (s, name, ...alias) => ({ s: s + '.IS', code: s, name, m: 'BIST', tv: 'BIST:' + s, alias: [s, name, ...alias] });
const U = (s, name, ex, ...alias) => ({ s, code: s, name, m: 'US', tv: ex + ':' + s, alias: [name, ...alias] });
const K = (c, name, ...alias) => ({ s: c + 'TRY', code: c, name, m: 'CRYPTO', alias: [name, ...alias] });

export const UNIVERSE = [
  B('THYAO', 'Türk Hava Yolları', 'THY', 'Turkish Airlines'), B('PGSUS', 'Pegasus'), B('ASELS', 'Aselsan'),
  B('GARAN', 'Garanti BBVA', 'Garanti'), B('AKBNK', 'Akbank'), B('YKBNK', 'Yapı Kredi'), B('ISCTR', 'İş Bankası'),
  B('KCHOL', 'Koç Holding'), B('SAHOL', 'Sabancı Holding', 'Sabancı'), B('SISE', 'Şişecam'),
  B('EREGL', 'Ereğli Demir Çelik', 'Erdemir', 'Oyak'), B('TUPRS', 'Tüpraş'), B('PETKM', 'Petkim'),
  B('BIMAS', 'BİM', 'BIM Birleşik'), B('MGROS', 'Migros'), B('FROTO', 'Ford Otosan'), B('TOASO', 'Tofaş'),
  B('TCELL', 'Turkcell'), B('TTKOM', 'Türk Telekom'), B('ENKAI', 'Enka İnşaat', 'Enka'), B('EKGYO', 'Emlak Konut'),
  { ...B('GLDTR', 'Altın fonu (BYF)'), fund: true, alias: ['gram altın', 'ons altın', 'altın fiyat'] },
  { ...B('GMSTR', 'Gümüş fonu (BYF)'), fund: true, alias: ['gümüş fiyat', 'gram gümüş'] },
  U('AAPL', 'Apple', 'NASDAQ'), U('MSFT', 'Microsoft', 'NASDAQ'), U('NVDA', 'Nvidia', 'NASDAQ'),
  U('AMZN', 'Amazon', 'NASDAQ'), U('GOOGL', 'Alphabet', 'NASDAQ', 'Google'), U('META', 'Meta Platforms', 'NASDAQ', 'Facebook'),
  U('TSLA', 'Tesla', 'NASDAQ'), U('AMD', 'AMD', 'NASDAQ'), U('AVGO', 'Broadcom', 'NASDAQ'), U('NFLX', 'Netflix', 'NASDAQ'),
  U('PLTR', 'Palantir', 'NASDAQ'), U('JPM', 'JPMorgan', 'NYSE'),
  { ...U('SPY', 'S&P 500 fonu', 'AMEX'), fund: true, alias: ['S&P 500', 'Wall Street'] },
  { ...U('QQQ', 'Nasdaq 100 fonu', 'NASDAQ'), fund: true, alias: ['Nasdaq'] },
  K('BTC', 'Bitcoin'), K('ETH', 'Ethereum'), K('SOL', 'Solana'), K('XRP', 'XRP', 'Ripple'), K('BNB', 'BNB'),
  K('AVAX', 'Avalanche'), K('DOGE', 'Dogecoin'), K('LINK', 'Chainlink'),
];
export const BYSYM = Object.fromEntries(UNIVERSE.map(u => [u.s, u]));
export const MACRO = ['XU100.IS', '^GSPC', 'USDTRY=X'];
export const MARKET_NAME = { BIST: 'Borsa İstanbul', US: 'ABD borsaları', CRYPTO: 'Kripto' };
