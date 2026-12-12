import { NBSP, NNBSP, EN_DASH, EM_DASH } from './chars.js';

/**
 * Per-locale typographic conventions. Number and currency output comes from Intl
 * (Unicode CLDR), so only what Intl cannot tell us is described here.
 */
export const LOCALES = {
  'de-DE': {
    id: 'de-DE',
    lang: 'de',
    name: 'German (Germany)',
    flag: '🇩🇪',
    // „Low-high“ is standard; »guillemets« pointing inward are an accepted alternative in books.
    quoteStyles: {
      '„“': { open: '„', close: '“', innerOpen: '‚', innerClose: '‘' },
      '»«': { open: '»', close: '«', innerOpen: '›', innerClose: '‹' },
    },
    defaultQuotes: '„“',
    // Parenthetical dash: spaced en dash.
    dash: ` ${EN_DASH} `,
    unitSpace: NBSP,
    percentSpace: NBSP,
    abbreviationSpace: NNBSP,
    rangeWords: { from: ['von', 'zwischen'], to: 'bis', and: 'und' },
    months: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
    defaultCurrency: 'EUR',
    sharpS: true,
  },
  'de-CH': {
    id: 'de-CH',
    lang: 'de',
    name: 'German (Switzerland)',
    flag: '🇨🇭',
    // «Guillemets» are the Swiss convention; „low-high“ is not wrong, but reads as German.
    quoteStyles: {
      '«»': { open: '«', close: '»', innerOpen: '‹', innerClose: '›' },
      '„“': { open: '„', close: '“', innerOpen: '‚', innerClose: '‘' },
    },
    defaultQuotes: '«»',
    dash: ` ${EN_DASH} `,
    unitSpace: NBSP,
    percentSpace: '', // CLDR: 15%
    abbreviationSpace: NNBSP,
    rangeWords: { from: ['von', 'zwischen'], to: 'bis', and: 'und' },
    months: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
    defaultCurrency: 'CHF',
    sharpS: false, // Swiss German never uses ß
  },
  'en-US': {
    id: 'en-US',
    lang: 'en',
    name: 'English (US)',
    flag: '🇺🇸',
    // Double first, single inside.
    quoteStyles: {
      '“”': { open: '“', close: '”', innerOpen: '‘', innerClose: '’' },
    },
    defaultQuotes: '“”',
    // Parenthetical dash: closed em dash.
    dash: EM_DASH,
    unitSpace: NBSP,
    percentSpace: '',
    abbreviationSpace: null,
    rangeWords: { from: ['from', 'between'], to: 'to', and: 'and' },
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    defaultCurrency: 'USD',
    sharpS: true,
  },
  'en-GB': {
    id: 'en-GB',
    lang: 'en',
    name: 'English (UK)',
    flag: '🇬🇧',
    // British books prefer ‘single’ first; “double” is common on screen. Both are correct.
    quoteStyles: {
      '“”': { open: '“', close: '”', innerOpen: '‘', innerClose: '’' },
      '‘’': { open: '‘', close: '’', innerOpen: '“', innerClose: '”' },
    },
    defaultQuotes: '“”',
    dash: ` ${EN_DASH} `,
    unitSpace: NBSP,
    percentSpace: '',
    abbreviationSpace: null,
    rangeWords: { from: ['from', 'between'], to: 'to', and: 'and' },
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    defaultCurrency: 'GBP',
    sharpS: true,
  },
  'fr-FR': {
    id: 'fr-FR',
    lang: 'fr',
    name: 'French (France)',
    flag: '🇫🇷',
    // « Guillemets » are the French standard; “ ” only inside them.
    quoteStyles: {
      '«»': { open: '«', close: '»', innerOpen: '“', innerClose: '”' },
    },
    defaultQuotes: '«»',
    quoteInnerSpace: NNBSP, // « texte »
    dash: ` ${EN_DASH} `,
    unitSpace: NBSP,
    percentSpace: NBSP,
    abbreviationSpace: null,
    // Narrow no-break space before ; ! ?, no-break space before :
    punctuationSpace: { ';': NNBSP, '!': NNBSP, '?': NNBSP, ':': NBSP },
    rangeWords: { from: ['de', 'entre'], to: 'à', and: 'et' },
    months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    defaultCurrency: 'EUR',
    sharpS: true,
  },
  'es-ES': {
    id: 'es-ES',
    lang: 'es',
    name: 'Spanish (Spain)',
    flag: '🇪🇸',
    // The RAE recommends «angulares» first, but “inglesas” are just as correct and what most apps use.
    quoteStyles: {
      '“”': { open: '“', close: '”', innerOpen: '‘', innerClose: '’' },
      '«»': { open: '«', close: '»', innerOpen: '“', innerClose: '”' },
    },
    defaultQuotes: '“”',
    // Raya: closed against the aside, spaced outside: texto —inciso— texto
    dash: ' —',
    raya: true,
    unitSpace: NBSP,
    percentSpace: NBSP,
    abbreviationSpace: null,
    invertedMarks: true, // ¿…? ¡…!
    rangeWords: { from: ['de', 'entre'], to: 'a', and: 'y' },
    months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    defaultCurrency: 'EUR',
    sharpS: true,
  },
  'it-IT': {
    id: 'it-IT',
    lang: 'it',
    name: 'Italian (Italy)',
    flag: '🇮🇹',
    // No official rule: «caporali» are common in print, “alte” online. Both are correct.
    quoteStyles: {
      '“”': { open: '“', close: '”', innerOpen: '‘', innerClose: '’' },
      '«»': { open: '«', close: '»', innerOpen: '“', innerClose: '”' },
    },
    defaultQuotes: '“”',
    dash: ` ${EN_DASH} `,
    unitSpace: NBSP,
    percentSpace: '', // CLDR: 15%
    abbreviationSpace: null,
    rangeWords: { from: ['da', 'tra', 'fra'], to: 'a', and: 'e' },
    months: ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'],
    defaultCurrency: 'EUR',
    sharpS: true,
  },
  'hr-HR': {
    id: 'hr-HR',
    lang: 'hr',
    name: 'Croatian (Croatia)',
    flag: '🇭🇷',
    // Hrvatski pravopis (IHJJ): „dolje-gore“ first; »guillemets« pointing inward are also correct.
    quoteStyles: {
      '„“': { open: '„', close: '“', innerOpen: '‚', innerClose: '‘' },
      '»«': { open: '»', close: '«', innerOpen: '›', innerClose: '‹' },
    },
    defaultQuotes: '„“',
    dash: ` ${EN_DASH} `,
    unitSpace: NBSP,
    percentSpace: NBSP, // 15 %
    abbreviationSpace: NBSP,
    abbreviations: [['d', 'o', 'o'], ['j', 'd', 'o', 'o']],
    // 12. 12. 2026. — spaced, with a period after the year too.
    dateYearPeriod: true,
    rangeWords: { from: ['od', 'između'], to: 'do', and: 'i' },
    // Genitive, as dates write them: 9. prosinca
    months: ['siječnja', 'veljače', 'ožujka', 'travnja', 'svibnja', 'lipnja', 'srpnja', 'kolovoza', 'rujna', 'listopada', 'studenoga', 'studenog', 'prosinca'],
    keepTogether: ['br\\.', 'str\\.', 'čl\\.', 'sv\\.', '§§?'],
    defaultCurrency: 'EUR',
    sharpS: true,
  },
  'sl-SI': {
    id: 'sl-SI',
    lang: 'sl',
    name: 'Slovenian (Slovenia)',
    flag: '🇸🇮',
    // Slovenski pravopis: „spodnji-zgornji“ and »guillemets« pointing inward are both correct; print often uses » «.
    quoteStyles: {
      '„“': { open: '„', close: '“', innerOpen: '‚', innerClose: '‘' },
      '»«': { open: '»', close: '«', innerOpen: '›', innerClose: '‹' },
    },
    defaultQuotes: '„“',
    dash: ` ${EN_DASH} `,
    unitSpace: NBSP,
    percentSpace: NBSP, // 15 %
    abbreviationSpace: NBSP,
    abbreviations: [['d', 'o', 'o'], ['t', 'i'], ['s', 'p']],
    // 12. 12. 2026 — spaced, no period after the year.
    dateYearPeriod: false,
    rangeWords: { from: ['od', 'med'], to: 'do', and: 'in' },
    // Genitive, as dates write them: 9. decembra
    months: ['januarja', 'februarja', 'marca', 'aprila', 'maja', 'junija', 'julija', 'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra'],
    keepTogether: ['št\\.', 'str\\.', 'čl\\.', '§§?'],
    defaultCurrency: 'EUR',
    sharpS: true,
  },
};

export const LOCALE_IDS = Object.keys(LOCALES);

// Friendlier names for quote styles in .typoglot.json and --quotes.
const QUOTE_ALIASES = { guillemets: '«»', double: '“”', single: '‘’', 'low-high': '„“', german: '„“', 'inward-guillemets': '»«', '<<>>': '«»', '""': '“”', "''": '‘’' };

/**
 * Resolve a quote style for a locale: a key like "«»" or an alias like "guillemets".
 * Returns the key, or throws with the allowed styles.
 */
export function resolveQuoteStyle(locale, style) {
  if (!style) return locale.defaultQuotes;
  const key = QUOTE_ALIASES[String(style).toLowerCase()] || style;
  if (locale.quoteStyles[key]) return key;
  const allowed = Object.keys(locale.quoteStyles).join(', ');
  throw new Error(`Quote style "${style}" is not used in ${locale.name}. Use one of: ${allowed}`);
}

/** Resolve "de", "de_CH", "en-gb", "fr-FR" … to a supported locale id, or null. */
export function resolveLocale(input) {
  if (!input) return null;
  const norm = String(input).trim().replace('_', '-').replace(/-r([A-Z]{2})$/i, '-$1');
  const [lang, region] = norm.split('-');
  const l = (lang || '').toLowerCase();
  const r = (region || '').toUpperCase();
  const exact = `${l}-${r}`;
  if (LOCALES[exact]) return exact;
  if (!r) {
    const fallback = { de: 'de-DE', en: 'en-US', fr: 'fr-FR', es: 'es-ES', it: 'it-IT', hr: 'hr-HR', sl: 'sl-SI' }[l];
    return fallback || null;
  }
  // Same language, other region: only fall back where the rules really are the same.
  if (l === 'de' && ['DE', 'LU', 'BE'].includes(r)) return 'de-DE';
  if (l === 'de' && r === 'LI') return 'de-CH';
  if (l === 'en' && ['IE', 'AU', 'NZ'].includes(r)) return 'en-GB';
  if (l === 'fr' && ['BE', 'LU', 'MC'].includes(r)) return 'fr-FR';
  if (l === 'it' && ['SM', 'VA'].includes(r)) return 'it-IT';
  return null; // e.g. de-AT, fr-CA, fr-CH, es-MX, it-CH: different rules, not supported yet
}

export function getLocale(id) {
  const resolved = resolveLocale(id);
  if (!resolved) throw new Error(`Unsupported locale "${id}". Supported: ${LOCALE_IDS.join(', ')}`);
  return LOCALES[resolved];
}
