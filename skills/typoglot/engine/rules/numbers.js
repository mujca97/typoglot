import { NBSP, TIMES } from '../chars.js';
import { scan } from './util.js';

const SP = '[ \\t\\u00A0\\u202F]';
// 1299 · 1299.00 · 1,299.00 · 1.299,00 · 1 299,00 · 1'299.50
const AMOUNT = "\\d{1,3}(?:[.,'’ \\u00A0\\u202F]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?";
const SYMBOLS = { '€': 'EUR', EUR: 'EUR', $: 'USD', USD: 'USD', '£': 'GBP', GBP: 'GBP', CHF: 'CHF' };
const SYMBOL_RE = 'CHF|EUR|USD|GBP|€|\\$|£';

/** Parse an amount written in any of the common conventions. Returns { value, decimals } or null. */
export function parseAmount(raw) {
  const s = raw.replace(/[ '’\u00A0\u202F]/g, '');
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let intPart = s;
  let frac = '';
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = Math.max(lastDot, lastComma);
    intPart = s.slice(0, dec);
    frac = s.slice(dec + 1);
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ',';
    const count = s.split(sep).length - 1;
    const after = s.length - Math.max(lastDot, lastComma) - 1;
    if (count === 1 && after !== 3) {
      intPart = s.slice(0, Math.max(lastDot, lastComma));
      frac = s.slice(Math.max(lastDot, lastComma) + 1);
    }
  }
  const digits = intPart.replace(/[.,]/g, '');
  if (!/^\d+$/.test(digits) || (frac && !/^\d+$/.test(frac))) return null;
  return { value: Number(`${digits}.${frac || 0}`), decimals: frac.length };
}

/**
 * Intl.NumberFormat, with the result made typographic. Newer CLDR data writes the Swiss thousands
 * separator as a typewriter apostrophe (1'299.00), older data as ’ (1’299.00). The apostrophe rule
 * would turn ' into ’ after us and this rule would ask for ' again, so always give ’.
 */
function formatNumber(value, localeId, options) {
  return new Intl.NumberFormat(localeId, options).format(value).replace(/'/g, '’');
}

function formatCurrency(value, decimals, currency, localeId, useGrouping) {
  const options = { style: 'currency', currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  if (useGrouping) options.useGrouping = useGrouping;
  return formatNumber(value, localeId, options);
}

/**
 * Other correct ways to write the same price. Outside English, a four-digit amount may be written with
 * or without a thousands separator (Duden/DIN 5008, RAE, Italian and French practice): 1299,00 € and
 * 1.299,00 €. Spanish may also group with a no-break space, as the RAE recommends: 12 345,00 €.
 */
function acceptedPrices(parsed, currency, localeId, want) {
  const out = [want];
  if (localeId.startsWith('en')) return out;
  if (Math.trunc(Math.abs(parsed.value)).toString().length === 4) {
    for (const g of ['always', 'min2']) out.push(formatCurrency(parsed.value, parsed.decimals, currency, localeId, g));
  }
  if (localeId === 'es-ES') {
    for (const p of [...out]) for (const sp of ['\u00A0', '\u202F']) out.push(p.replace(/(\d)\.(?=\d{3}(?:\D|$))/g, `$1${sp}`));
  }
  return out;
}

export const currency = {
  id: 'currency',
  category: 'numbers',
  severity: 'error',
  fixable: true,
  title: 'Prices',
  summary: 'Each locale writes money its own way: symbol position, separators and spacing.',
  examples: {
    'de-DE': ['EUR 1299.00', '1.299,00 €'],
    'de-CH': ['1299.00 CHF', 'CHF 1’299.00'],
    'en-US': ['1299.00 USD', '$1,299.00'],
    'en-GB': ['GBP 1299', '£1,299'],
    'fr-FR': ['1,299.00 €', '1 299,00 €'],
    'es-ES': ['€1,299.00', '1299,00 €'],
    'it-IT': ['EUR 1299.00', '1299,00 €'],
    'hr-HR': ['EUR 1299.00', '1.299,00 €'],
    'sl-SI': ['€1,299.00', '1299,00 €'],
  },
  find(text, { locale }) {
    const before = new RegExp(`(?<![\\p{L}\\p{N}])(${SYMBOL_RE})${SP}?(${AMOUNT})(?![\\p{N}]|[.,][\\p{N}–-]|[.,]?[–-])`, 'gu');
    const after = new RegExp(`(?<![\\p{L}\\p{N}.,'’])(${AMOUNT})${SP}?(${SYMBOL_RE})(?![\\p{L}\\p{N}])`, 'gu');
    const issues = [];
    const check = (m, sym, amount) => {
      const parsed = parseAmount(amount);
      if (!parsed) return;
      const want = formatCurrency(parsed.value, parsed.decimals, SYMBOLS[sym], locale.id);
      const accepted = acceptedPrices(parsed, SYMBOLS[sym], locale.id, want);
      if (accepted.includes(m[0])) return;
      // Keep the writer's accepted form (1299,00 € stays ungrouped) and fix only its spacing.
      const bare = (x) => x.replace(/[\s\u00A0\u202F]/g, '');
      const target = accepted.find((v) => bare(v) === bare(m[0])) || want;
      issues.push({ start: m.index, end: m.index + m[0].length, replacement: target, message: `Write prices as “${target.replace(/[\u00A0\u202F]/g, ' ')}” in ${locale.name}.` });
    };
    for (const m of text.matchAll(before)) check(m, m[1], m[2]);
    for (const m of text.matchAll(after)) {
      if (issues.some((i) => m.index < i.end && m.index + m[0].length > i.start)) continue;
      check(m, m[2], m[1]);
    }
    return issues;
  },
};

const UNITS_AHEAD = '(?=[ \\t\\u00A0\\u202F]?(?:%|km|cm|mm|kg|mg|ml|min|GB|MB|TB|°C|°F|m|g|l|h|s)(?![\\p{L}]))';

export const decimalSeparator = {
  id: 'decimal-separator',
  category: 'numbers',
  severity: 'error',
  fixable: true,
  title: 'Decimal separator',
  summary: 'German, French, Spanish, Italian, Croatian and Slovenian use a decimal comma (3,5 km), English a decimal point (3.5 km).',
  locales: ['de-DE', 'fr-FR', 'es-ES', 'it-IT', 'hr-HR', 'sl-SI', 'en-US', 'en-GB'],
  examples: { 'de-DE': ['3.5 km', '3,5 km'], 'fr-FR': ['3.5 km', '3,5 km'], 'en-US': ['3,5 km', '3.5 km'] },
  find(text, { locale }) {
    const comma = locale.lang !== 'en';
    const wrong = comma ? '\\.' : ',';
    const right = comma ? ',' : '.';
    const issues = scan(new RegExp(`(?<![\\p{N}.,'’])\\d+(${wrong})\\d{1,2}${UNITS_AHEAD}`, 'gud'), text, (m) => ({
      start: m.indices[1][0],
      end: m.indices[1][1],
      replacement: right,
      message: `Use a decimal ${comma ? 'comma' : 'point'} in ${locale.name}.`,
    }));
    // 1,234.5 in German / French, or 1.234,5 in English: re-group the whole number.
    const mixed = comma ? /(?<![\p{N}.,])\d{1,3}(?:,\d{3})+\.\d+(?![\p{N}])/gu : /(?<![\p{N}.,])\d{1,3}(?:\.\d{3})+,\d+(?![\p{N}])/gu;
    for (const m of text.matchAll(mixed)) {
      const p = parseAmount(m[0]);
      if (!p) continue;
      const want = formatNumber(p.value, locale.id, { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals });
      issues.push({ start: m.index, end: m.index + m[0].length, replacement: want, message: `Write this number as ${want} in ${locale.name}.` });
    }
    return issues;
  },
};

export const multiplication = {
  id: 'multiplication',
  category: 'numbers',
  severity: 'warning',
  fixable: true,
  title: 'Multiplication sign',
  summary: 'Dimensions use the multiplication sign ×, not the letter x.',
  examples: { '*': ['50x70 cm', '50 × 70 cm'] },
  find(text) {
    return scan(/(?<![\p{L}\p{N}.,])(\d+(?:[.,]\d+)?)[ \t\u00A0\u202F]?[xX][ \t\u00A0\u202F]?(\d+(?:[.,]\d+)?)(?![\p{N}])/gu, text, (m) => {
      if (m[1] === '0') return null; // 0x1F
      // Drive layouts are names: a 4x4, 6x6 truck
      const near = text.slice(Math.max(0, m.index - 24), m.index).match(/(\p{L}+)[\s\u00A0-]*$/u)?.[1] + ' ' + text.slice(m.index + m[0].length).match(/^[\s\u00A0-]*(\p{L}+)/u)?.[1];
      if (/^\d$/.test(m[1]) && /^\d$/.test(m[2]) && VEHICLE.test(near)) return null;
      const want = `${m[1]}${NBSP}${TIMES}${NBSP}${m[2]}`;
      return { start: m.index, end: m.index + m[0].length, replacement: want, message: `Use the multiplication sign: ${m[1]} × ${m[2]}.` };
    });
  },
};

/**
 * Croatian and Slovenian dates: a space after each period, 12. 12. 2026. Croatian also puts a period
 * after the year (it is an ordinal), Slovenian does not.
 */
export const dateFormat = {
  id: 'date-format',
  category: 'numbers',
  severity: 'warning',
  fixable: true,
  title: 'Dates',
  summary: 'Croatian and Slovenian write dates with a space after each period: 12. 12. 2026. in Croatian (with a period after the year), 12. 12. 2026 in Slovenian.',
  locales: ['hr-HR', 'sl-SI'],
  examples: { 'hr-HR': ['12.12.2026', '12. 12. 2026.'], 'sl-SI': ['12.12.2026', '12. 12. 2026'] },
  find(text, { locale }) {
    return scan(/(?<![\p{N}.,])(\d{1,2})\.([ \u00A0\u202F]?)(\d{1,2})\.([ \u00A0\u202F]?)(\d{4})(?![\p{N}]|[.,]\d)/gu, text, (m) => {
      const [, d, s1, mo, s2, y] = m;
      if (+d < 1 || +d > 31 || +mo < 1 || +mo > 12) return null;
      const end = m.index + m[0].length;
      // Croatian: add the period after the year (it stays before , ; : and brackets), unless a sentence ends there.
      const addPeriod = locale.dateYearPeriod && !/^[.?!…]/.test(text.slice(end));
      if (s1 && s2 && !addPeriod) return null;
      const want = `${d}.${s1 || NBSP}${mo}.${s2 || NBSP}${y}${addPeriod ? '.' : ''}`;
      const shown = want.replace(/[\u00A0\u202F]/g, ' ');
      return { start: m.index, end, replacement: want, message: `Write the date as ${shown} in ${locale.name}.` };
    });
  },
};

const VEHICLE = /\b(?:car|cars|truck|trucks|vehicle|vehicles|SUV|pickup|jeep|drive|offroad|off-road|Auto|Autos|Fahrzeug|Fahrzeuge|Geländewagen|Antrieb|voiture|véhicule|coche|vehículo|tracción|auto|veicolo|trazione)\b/iu;

const FRACTIONS = { '1/2': '½', '1/4': '¼', '3/4': '¾', '1/3': '⅓', '2/3': '⅔' };

export const fractions = {
  id: 'fractions',
  category: 'numbers',
  severity: 'info',
  fixable: false, // "Seite 1/2" is not a half: only suggest.
  title: 'Fractions',
  summary: 'Use real fraction characters like ½ where the font has them.',
  examples: { '*': ['1/2 cup', '½ cup'] },
  find(text) {
    return scan(/(?<![\p{N}/.,])(1\/2|1\/4|3\/4|1\/3|2\/3)(?![\p{N}/])/gu, text, (m) => ({
      start: m.index,
      end: m.index + m[0].length,
      replacement: FRACTIONS[m[1]],
      message: `If this is a fraction, use ${FRACTIONS[m[1]]}.`,
    }));
  },
};

export default [currency, decimalSeparator, dateFormat, multiplication, fractions];
