import { APOSTROPHE } from '../chars.js';
import { scan } from './util.js';

export const sharpSCaps = {
  id: 'sharp-s-caps',
  category: 'styles',
  severity: 'error',
  fixable: true,
  title: 'ß in capitals',
  summary: 'No ß in all-caps text: STRASSE, not STRAßE.',
  locales: ['de-DE', 'en-US', 'en-GB', 'fr-FR', 'es-ES', 'it-IT', 'hr-HR', 'sl-SI'],
  examples: { 'de-DE': ['GROßE PREISE', 'GROSSE PREISE'] },
  find(text) {
    return scan(/\p{L}*ß\p{L}*/gu, text, (m) => {
      const others = m[0].replace(/ß/g, '');
      if (others.length < 2 || others !== others.toUpperCase() || others === others.toLowerCase()) return null;
      const want = m[0].replace(/ß/g, 'SS');
      return { start: m.index, end: m.index + m[0].length, replacement: want, message: `No ß in capitals: ${want}.` };
    });
  },
};

export const swissSharpS = {
  id: 'swiss-sharp-s',
  category: 'styles',
  severity: 'error',
  fixable: true,
  title: 'No ß in Switzerland',
  summary: 'Swiss German always writes ss: Strasse, Grüsse.',
  locales: ['de-CH'],
  examples: { 'de-CH': ['Grüße', 'Grüsse'] },
  find(text) {
    return scan(/\p{L}*ß\p{L}*/gu, text, (m) => {
      const caps = m[0].replace(/ß/g, '') === m[0].replace(/ß/g, '').toUpperCase() && /\p{Lu}{2}/u.test(m[0]);
      const want = m[0].replace(/ß/g, caps ? 'SS' : 'ss');
      return { start: m.index, end: m.index + m[0].length, replacement: want, message: `Swiss German uses ss instead of ß: ${want}.` };
    });
  },
};

export const germanGenitive = {
  id: 'genitive-apostrophe',
  category: 'styles',
  severity: 'warning',
  fixable: true,
  title: 'Genitive apostrophe',
  summary: 'German genitive takes no apostrophe: Annas Café, not Anna’s Café.',
  locales: ['de-DE', 'de-CH'],
  examples: { 'de-DE': ['Anna’s Café', 'Annas Café'] },
  find(text) {
    return scan(/(?<![\p{L}])(\p{Lu}\p{Ll}+)(['’])s(?![\p{L}])/gu, text, (m) => {
      // At the start of a sentence this is usually a contraction: "Geht's"
      const before = text.slice(0, m.index).trimEnd();
      if (!before || /[.!?:»«„“"]$/.test(before)) return null;
      const name = m[1];
      const sibilant = /(s|ß|x|z|tz|ce)$/.test(name);
      const want = sibilant ? `${name}${APOSTROPHE}` : `${name}s`;
      return { start: m.index, end: m.index + m[0].length, replacement: want, message: `German genitive: write “${want}” without the apostrophe-s.` };
    });
  },
};

// Final accented vowels typed as vowel + apostrophe: perche' → perché, E' → È.
const IT_ACCENTS = {
  perche: 'perché', poiche: 'poiché', affinche: 'affinché', benche: 'benché', finche: 'finché', giacche: 'giacché', purche: 'purché', nonche: 'nonché',
  pero: 'però', percio: 'perciò', cioe: 'cioè', piu: 'più', gia: 'già', cosi: 'così', puo: 'può', giu: 'giù', cio: 'ciò', laggiu: 'laggiù', lassu: 'lassù',
  citta: 'città', universita: 'università', eta: 'età', verita: 'verità', novita: 'novità', qualita: 'qualità', quantita: 'quantità', attivita: 'attività',
  possibilita: 'possibilità', disponibilita: 'disponibilità', liberta: 'libertà', societa: 'società', identita: 'identità', priorita: 'priorità',
  caffe: 'caffè', venerdi: 'venerdì', lunedi: 'lunedì', martedi: 'martedì', mercoledi: 'mercoledì', giovedi: 'giovedì',
  e: 'è', E: 'È',
};

export const italianAccents = {
  id: 'italian-accent',
  category: 'styles',
  severity: 'error',
  fixable: true,
  title: 'Accents, not apostrophes',
  summary: 'Italian final accents are letters, not apostrophes: perché, più, È — never perche’, piu’, E’.',
  locales: ['it-IT'],
  examples: { 'it-IT': ["E' pronto perche' funziona", 'È pronto perché funziona'] },
  find(text) {
    return scan(/(?<![\p{L}])(\p{L}+)['’`´](?![\p{L}])/gu, text, (m) => {
      const word = m[1];
      const lower = word.toLowerCase();
      // A closing single quote ('ciao') is not an accent: skip when a quote is still open on this line.
      const line = text.slice(text.lastIndexOf('\n', m.index) + 1, m.index + 1);
      if (((line.match(/(?:^|[\s(«“])['‘]\p{L}/gu) || []).length) % 2 === 1) return null;
      let want = IT_ACCENTS[word] ?? IT_ACCENTS[lower];
      // Otherwise any longer word ending in vowel + apostrophe: arrivera' → arriverà, lunedi' → lunedì.
      // Short truncations keep the apostrophe: po’, mo’, be’, di’, fa’, va’, sta’.
      if (!want && lower.length >= 3 && !['sta', 'bè'].includes(lower) && /[aeiou]$/.test(lower)) {
        const last = lower.slice(-1);
        const acc = lower.endsWith('che') ? 'é' : { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù' }[last];
        want = word.slice(0, -1) + (word.slice(-1) === last ? acc : acc.toUpperCase());
      }
      if (!want) return null;
      // "e'" only as a word on its own before a space (not "l'e'")
      if (lower === 'e' && !/^\s/.test(text.slice(m.index + m[0].length))) return null;
      if (word[0] !== word[0].toLowerCase() && want[0] === want[0].toLowerCase()) want = want[0].toUpperCase() + want.slice(1);
      if (word === word.toUpperCase() && word.length > 1) want = want.toUpperCase();
      return { start: m.index, end: m.index + m[0].length, replacement: want, message: `Write the accented letter: ${want}.` };
    });
  },
};

// Mr, Mrs, Ms, Mx, Dr before a name. "St" is left alone: it can be Saint or Street.
const HONORIFIC = '(?<![\\p{L}.])(Mr|Mrs|Ms|Mx|Dr)';
const BEFORE_NAME = '(?=[ \\u00A0]\\p{Lu})';

export const honorificPeriod = {
  id: 'honorific-period',
  category: 'styles',
  severity: 'warning',
  fixable: true,
  title: 'Mr. and Mr',
  summary: 'US English writes Mr., Mrs., Dr. with a period; British English writes Mr, Mrs, Dr without one.',
  locales: ['en-US', 'en-GB'],
  examples: { 'en-US': ['Write to Ms Lee', 'Write to Ms. Lee'], 'en-GB': ['Write to Ms. Lee', 'Write to Ms Lee'] },
  find(text, { locale }) {
    if (locale.id === 'en-GB') {
      return scan(new RegExp(`${HONORIFIC}\\.${BEFORE_NAME}`, 'gu'), text, (m) => ({
        start: m.index, end: m.index + m[0].length, replacement: m[1], severity: 'info', fixable: false,
        message: `British style usually writes “${m[1]}” without a period (a house-style choice).`,
      }));
    }
    return scan(new RegExp(`${HONORIFIC}${BEFORE_NAME}`, 'gu'), text, (m) => ({
      start: m.index, end: m.index + m[0].length, replacement: `${m[1]}.`,
      message: `US English writes “${m[1]}.” with a period.`,
    }));
  },
};

export const frenchOrdinal = {
  id: 'french-ordinal',
  category: 'styles',
  severity: 'error',
  fixable: true,
  title: 'Ordinals: 2e, 1er',
  summary: 'French ordinals end in e, er or re: 2e étage, 1er mai, 1re fois, never 2ème, 2è or 1ère.',
  locales: ['fr-FR'],
  examples: { 'fr-FR': ['au 2ème étage', 'au 2e étage'] },
  find(text) {
    return scan(/(?<![\p{N}\p{L}])(\d+)(ièmes?|iemes?|èmes?|emes?|émes?|è|ère|ere|ière|iere|ier)(?![\p{L}])/gu, text, (m) => {
      const n = m[1];
      const plural = /s$/.test(m[2]) ? 's' : '';
      let want;
      if (n === '1') want = /^i?er$/.test(m[2]) ? '1er' : /r/.test(m[2]) ? '1re' : null;
      else want = /r/.test(m[2]) ? null : `${n}e${plural}`;
      if (!want || want === m[0]) return null;
      return { start: m.index, end: m.index + m[0].length, replacement: want, message: `French ordinal: ${want}.` };
    });
  },
};

export const spanishOrdinal = {
  id: 'spanish-ordinal',
  category: 'styles',
  severity: 'error',
  fixable: true,
  title: 'Ordinals: 1.º, 2.ª',
  summary: 'Spanish ordinals take a period and a raised o or a: 1.º, 2.ª. Never the degree sign (2°) and never without the period (2º).',
  locales: ['es-ES'],
  examples: { 'es-ES': ['el 2° piso', 'el 2.º piso'] },
  find(text) {
    // Not temperatures: 20°C, 20° C, 20 °F
    return scan(/(?<![\p{N}.,])(\d+)(\.?)([°ºª])(?![ \u00A0]?[CF](?![\p{L}]))/gu, text, (m) => {
      if (m[2] && m[3] !== '°') return null;
      const want = `${m[1]}.${m[3] === 'ª' ? 'ª' : 'º'}`;
      return { start: m.index, end: m.index + m[0].length, replacement: want, message: `Spanish ordinal: ${want}, with a period and º or ª.` };
    });
  },
};

export default [sharpSCaps, swissSharpS, germanGenitive, italianAccents, honorificPeriod, frenchOrdinal, spanishOrdinal];
