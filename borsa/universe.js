// Binance spot (USDT) çiftleri. Hepsi 7/24 işlem görür.
const mk = (g, s) => s.trim().split('\n').map(l => { const [c, name, ...alias] = l.trim().split('|'); return { s: c + 'USDT', code: c, name, g, alias: [name, ...alias] }; });
export const CORE = mk('CORE', `BTC|Bitcoin
ETH|Ethereum
BNB|BNB
SOL|Solana
XRP|XRP|Ripple
DOGE|Dogecoin
ADA|Cardano
TRX|Tron
LINK|Chainlink
AVAX|Avalanche
LTC|Litecoin
BCH|Bitcoin Cash
DOT|Polkadot
UNI|Uniswap
NEAR|NEAR Protocol
ATOM|Cosmos
FIL|Filecoin
ETC|Ethereum Classic
XLM|Stellar
AAVE|Aave
ARB|Arbitrum
OP|Optimism
INJ|Injective
APT|Aptos
SUI|Sui
ALGO|Algorand
PAXG|Altın (PAX Gold)|ons altın|gold price`);
export const STOCK = mk('STOCK', `NVDAB|Nvidia
TSLAB|Tesla
AAPLB|Apple
GOOGLB|Alphabet|Google
MSFTB|Microsoft
AMZNB|Amazon
METAB|Meta Platforms
AMDB|AMD
AVGOB|Broadcom
MUB|Micron
INTCB|Intel
PLTRB|Palantir
MSTRB|MicroStrategy
COINB|Coinbase
HOODB|Robinhood
NFLXB|Netflix
SPYB|S&P 500 fonu|S&P 500
QQQB|Nasdaq 100 fonu|Nasdaq`);
export const UNIVERSE = [...CORE, ...STOCK];
export const BYSYM = Object.fromEntries(UNIVERSE.map(u => [u.s, u]));
export const DIP = 'BTC ETH SOL XRP DOGE BNB ADA LINK'.split(' ').map(x => x + 'USDT');
export const FX = 'USDTTRY';
