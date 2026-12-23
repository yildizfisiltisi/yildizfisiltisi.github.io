// Haber başlığını kelime listesiyle olumlu/olumsuz işaretler. Yalnız bilgi amaçlıdır, alım satıma girmez.
import { UNIVERSE } from './universe.js';
const POS = ['rekor kâr', 'rekor kar', 'net kâr', 'kâr açıkladı', 'kârını artırdı', 'yükseldi', 'yükseliş', 'yükseliyor', 'arttı', 'artış', 'rekor', 'sözleşme imzala', 'anlaşma imzala', 'ihale kazan', 'yeni sipariş', 'temettü', 'geri alım', 'hedef fiyatını yükselt', 'hedef yükselt', 'not artır', 'olumlu', 'pozitif', 'güçlü', 'ralli', 'toparlan', 'faiz indir',
  'beats', 'surge', 'soar', 'jump', 'rally', 'rallies', 'record high', 'upgrade', 'raises', 'gains', 'rises', 'climbs', 'strong', 'buyback', 'outperform', 'tops estimates', 'rate cut', 'approval'];
const NEG = ['zarar', 'düştü', 'düşüş', 'düşüyor', 'geriledi', 'geriliyor', 'kayıp', 'çakıl', 'çöküş', 'soruşturma', 'dava', 'ceza', 'iflas', 'konkordato', 'grev', 'hedef düşür', 'hedef fiyatını düşür', 'not indir', 'olumsuz', 'negatif', 'zayıf', 'satış baskısı', 'kriz', 'savaş', 'saldırı', 'yaptırım', 'hack', 'faiz artır', 'tedbir',
  'miss', 'plunge', 'slump', 'tumble', 'falls', 'drops', 'sinks', 'slides', 'downgrade', 'cuts', 'lawsuit', 'probe', 'investigation', 'fraud', 'bankrupt', 'weak', 'recall', 'selloff', 'sell-off', 'layoffs', 'tariff', 'crash', 'fears', 'warning'];
const low = s => s.toLocaleLowerCase('tr').replace(/i̇/g, 'i');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const starts = w => new RegExp('(^|[^\\p{L}\\p{N}])' + esc(low(w)), 'u');
// Kısa adlar (AMD, BIM, THY) tam sözcük; uzunlar Türkçe ek alabilir.
const whole = w => new RegExp('(^|[^\\p{L}\\p{N}])' + esc(low(w)) + (w.length <= 5 ? '(?![\\p{L}\\p{N}])' : ''), 'u');
const P = POS.map(starts), N = NEG.map(starts);
const A = UNIVERSE.map(u => [u.s, u.alias.map(whole)]);

export function scoreHeadline(title) {
  // Hem Türkçe hem İngilizce küçültme: "INTEL" / "I" sorunu için ikisi de denenir.
  const forms = [low(title), title.toLowerCase()];
  const hit = r => forms.some(f => r.test(f));
  const p = P.filter(hit).length, n = N.filter(hit).length;
  const syms = A.filter(([, rs]) => rs.some(hit)).map(([s]) => s);
  return { s: p + n ? +((p - n) / (p + n)).toFixed(2) : 0, syms };
}
