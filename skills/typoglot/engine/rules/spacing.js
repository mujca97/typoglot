import { NBSP, NNBSP } from '../chars.js';
import { scan, escapeRe } from './util.js';

const SP = '[ \\t\\u00A0\\u202F\\u2009]';
const NUMBER = "\\d(?:[\\d.,'’]*\\d)?";
// Multi-letter units get a space inserted; single-letter units only have an existing space made non-breaking.
const MULTI_UNITS = ['km/h', 'kWh', 'mAh', 'kHz', 'MHz', 'GHz', 'km²', 'm²', 'm³', 'cm²', 'km', 'cm', 'mm', 'µm', 'nm', 'kg', 'mg', 'ml', 'cl', 'dl', 'min', 'ms', 'Hz', 'kB', 'KB', 'MB', 'GB', 'TB', 'px', 'pt', '°C', '°F', 'kW', 'mph', 'Std.', 'Min.', 'Sek.'];
const SINGLE_UNITS = ['m', 'g', 't', 'l', 'h', 's', 'W', 'V', 'A', 'J'];
const unitAlt = (list) => list.map(escapeRe).join('|');

export const doubleSpace = {
  id: 'double-space',
  category: 'spacing',
  severity: 'warning',
  fixable: true,
  title: 'Double spaces',
  summary: 'One space between words and after a sentence. The double space is a typewriter habit.',
  examples: { '*': ['End.  Start', 'End. Start'] },
  find(text) {
    return scan(/(?<=\S) {2,}(?=\S)/g, text, (m) => ({
      start: m.index,
      end: m.index + m[0].length,
      replacement: ' ',
      message: 'Use a single space.',
    }));
  },
};

export const spaceBeforePunctuation = {
  id: 'space-before-punctuation',
  category: 'spacing',
  severity: 'error',
  fixable: true,
  title: 'Space before punctuation',
  summary: 'Outside French, no space before , . ; : ! ? (and none after ¿ ¡).',
  locales: ['de-DE', 'de-CH', 'en-US', 'en-GB', 'es-ES', 'it-IT', 'hr-HR', 'sl-SI'],
  examples: { 'de-DE': ['Fertig !', 'Fertig!'], 'en-US': ['Done !', 'Done!'] },
  find(text) {
    return [
      ...scan(/(?<=[\p{L}\p{N})\]”“»«’])[ \t\u00A0\u202F]+(?=[,.;:!?](?:[\s"“”„«»’)\]]|$))/gu, text, (m) => ({
        start: m.index,
        end: m.index + m[0].length,
        replacement: '',
        message: 'No space before punctuation.',
      })),
      ...scan(/(?<=[¿¡])[ \t\u00A0\u202F]+(?=\p{L})/gu, text, (m) => ({
        start: m.index,
        end: m.index + m[0].length,
        replacement: '',
        message: 'No space after ¿ or ¡.',
      })),
    ];
  },
};

export const frenchPunctuationSpace = {
  id: 'fr-punctuation-space',
  category: 'spacing',
  severity: 'error',
  fixable: true,
  title: 'French spacing',
  summary: 'French puts a narrow no-break space before ; ! ? and a no-break space before :',
  locales: ['fr-FR'],
  examples: { 'fr-FR': ['Merci!', 'Merci !'] },
  find(text, { locale }) {
    return scan(/(?<=[\p{L}\p{N})\]»…’”%])([ \t\u00A0\u202F]?)([;:!?])/gdu, text, (m) => {
      const mark = m[2];
      const next = text[m.indices[2][1]];
      if (mark === ':' && /\d/.test(next || '') && /\d/.test(text[m.index - 1] || '')) return null; // 12:30
      if (mark === ':' && next === '/') return null;
      const want = locale.punctuationSpace[mark];
      if (m[1] === want) return null;
      const [s, e] = m.indices[1];
      return {
        start: s,
        end: e,
        replacement: want,
        message: want === NNBSP ? `Put a narrow no-break space before “${mark}”.` : `Put a no-break space before “${mark}”.`,
      };
    });
  },
};

export const guillemetSpace = {
  id: 'guillemet-space',
  category: 'spacing',
  severity: 'error',
  fixable: true,
  title: 'Space inside « »',
  summary: 'French guillemets take a no-break space inside (narrow preferred); Swiss German, Spanish and Italian ones take none.',
  locales: ['fr-FR', 'de-CH', 'es-ES', 'it-IT'],
  examples: { 'fr-FR': ['«Bonjour»', '« Bonjour »'], 'de-CH': ['« Grüezi »', '«Grüezi»'], 'es-ES': ['« Hola »', '«Hola»'] },
  find(text, { locale }) {
    const want = locale.quoteInnerSpace || '';
    // French: the narrow no-break space is preferred, a regular no-break space is also correct.
    const ok = (s) => s === want || (want && s === '\u00A0');
    const issues = [];
    issues.push(
      ...scan(/«([ \t\u00A0\u202F]*)(?=\S)/gd, text, (m) =>
        ok(m[1]) ? null : { start: m.indices[1][0], end: m.indices[1][1], replacement: want, message: want ? 'Put a narrow no-break space after «.' : 'No space after «.' },
      ),
      ...scan(/(?<=\S)([ \t\u00A0\u202F]*)»/gd, text, (m) =>
        ok(m[1]) ? null : { start: m.indices[1][0], end: m.indices[1][1], replacement: want, message: want ? 'Put a narrow no-break space before ».' : 'No space before ».' },
      ),
    );
    return issues;
  },
};

export const unitSpace = {
  id: 'unit-space',
  category: 'spacing',
  severity: 'warning',
  fixable: true,
  title: 'Numbers and units',
  summary: 'A no-break space between a number and its unit, so “5 km” never breaks across lines.',
  examples: { '*': ['5km', '5 km'] },
  find(text, { locale }) {
    const re = new RegExp(
      `(?<![\\p{L}\\p{N}.,'’])(${NUMBER})([ \\t\\u2009\\u00A0\\u202F]?)(${unitAlt(MULTI_UNITS)}|${unitAlt(SINGLE_UNITS)})(?![\\p{L}\\p{N}²³])`,
      'gud',
    );
    return scan(re, text, (m) => {
      const space = m[2];
      if (space === NBSP || space === NNBSP) return null;
      // "24h" → "24 h" in German and French; other single letters are too ambiguous to split.
      if (!space && SINGLE_UNITS.includes(m[3]) && !(m[3] === 'h' && locale.lang !== 'en')) return null;
      const [s, e] = m.indices[2];
      return { start: s, end: e, replacement: locale.unitSpace, message: `Use a no-break space between number and unit: ${m[1]} ${m[3]}.` };
    });
  },
};

export const percentSpace = {
  id: 'percent-space',
  category: 'spacing',
  severity: 'warning',
  fixable: true,
  title: 'Percent sign',
  summary: 'German, French, Spanish, Croatian and Slovenian put a no-break space before %; English, Swiss German and Italian none.',
  examples: { 'de-DE': ['15%', '15 %'], 'de-CH': ['15 %', '15%'], 'en-US': ['15 %', '15%'], 'en-GB': ['15 %', '15%'], 'fr-FR': ['15%', '15 %'], 'es-ES': ['15%', '15 %'], 'it-IT': ['15 %', '15%'], 'hr-HR': ['15%', '15 %'], 'sl-SI': ['15%', '15 %'] },
  find(text, { locale }) {
    return scan(/(?<=\d)([ \t\u00A0\u202F\u2009]?)%/gd, text, (m) => {
      const want = locale.percentSpace;
      const ok = want ? m[1] === NBSP || m[1] === NNBSP : m[1] === '';
      if (ok) return null;
      const [s, e] = m.indices[1];
      return { start: s, end: e, replacement: want, message: want ? 'Put a no-break space before %.' : 'No space before % in this language.' };
    });
  },
};

const DE_ABBREVIATIONS = [['z', 'B'], ['d', 'h'], ['u', 'a'], ['o', 'ä'], ['u', 'U'], ['z', 'T'], ['v', 'a'], ['s', 'o'], ['s', 'u'], ['m', 'E'], ['i', 'd', 'R'], ['u', 'v', 'm'], ['z', 'Hd']];

export const abbreviationSpace = {
  id: 'abbreviation-space',
  category: 'spacing',
  severity: 'warning',
  fixable: true,
  title: 'Abbreviations',
  summary: 'Abbreviations of several words take a space after each period: z. B. in German (narrow), d. o. o. in Croatian and Slovenian.',
  locales: ['de-DE', 'de-CH', 'hr-HR', 'sl-SI'],
  examples: { 'de-DE': ['z.B.', 'z. B.'], 'de-CH': ['d.h.', 'd. h.'], 'hr-HR': ['Firma d.o.o.', 'Firma d. o. o.'], 'sl-SI': ['Podjetje d.o.o.', 'Podjetje d. o. o.'] },
  find(text, { locale }) {
    const issues = [];
    for (const parts of locale.abbreviations || DE_ABBREVIATIONS) {
      const src = parts.map((p, i) => (i === 0 ? `([${p.toLowerCase()}${p.toUpperCase()}])` : escapeRe(p))).join(`\\.${SP}?`) + '\\.';
      const re = new RegExp(`(?<![\\p{L}])${src}`, 'gu');
      for (const m of text.matchAll(re)) {
        const want = [m[1], ...parts.slice(1)].join(`.${locale.abbreviationSpace}`) + '.';
        if (m[0] === want) continue;
        // Any space is right outside German, where a no-break space is only nicer: d. o. o.
        if (locale.lang !== 'de' && m[0].replace(/[ \u00A0\u202F]/g, ' ') === want.replace(/\u00A0/g, ' ')) continue;
        const shown = want.replace(/[\u00A0\u202F]/g, ' ');
        issues.push({ start: m.index, end: m.index + m[0].length, replacement: want, message: locale.lang === 'de' ? `Write “${shown}” with a narrow no-break space.` : `Write “${shown}” with a space after each period.` });
      }
    }
    return issues;
  },
};

export const noBreakSpace = {
  id: 'no-break-space',
  category: 'spacing',
  severity: 'info',
  fixable: true,
  title: 'Keep together',
  summary: 'A no-break space keeps “8. Mai”, “May 8”, “Nr. 5” and “§ 3” on one line.',
  examples: { 'de-DE': ['8. Mai', '8. Mai (no break)'], 'en-US': ['May 8', 'May 8 (no break)'] },
  find(text, { locale }) {
    const months = locale.months.map(escapeRe).join('|');
    const pats = [];
    if (locale.lang === 'de') {
      pats.push(new RegExp(`(?<![\\p{N}])\\d{1,2}\\.( )(?:${months})(?![\\p{L}])`, 'gud'));
      pats.push(new RegExp(`(?<![\\p{L}])(?:Nr\\.|S\\.|Abs\\.|Art\\.|Bd\\.|Kap\\.|Abb\\.|§§?)( )(?=\\d)`, 'gud'));
    } else if (locale.lang === 'en') {
      pats.push(new RegExp(`(?<![\\p{L}])(?:${months})( )\\d{1,2}(?![\\p{N}])`, 'gud'));
      pats.push(new RegExp(`(?<![\\p{L}])(?:No\\.|p\\.|pp\\.|Fig\\.|Vol\\.|§§?)( )(?=\\d)`, 'gud'));
    } else if (locale.lang === 'es') {
      pats.push(new RegExp(`(?<![\\p{N}])\\d{1,2}( )de (?:${months})(?![\\p{L}])`, 'gud'));
      pats.push(new RegExp(`(?<![\\p{L}])(?:n\\.º|núm\\.|pág\\.|art\\.|§§?)( )(?=\\d)`, 'gud'));
    } else if (locale.lang === 'it') {
      pats.push(new RegExp(`(?<![\\p{N}])(?:\\d{1,2}|1º)( )(?:${months})(?![\\p{L}])`, 'gud'));
      pats.push(new RegExp(`(?<![\\p{L}])(?:n\\.|p\\.|pag\\.|art\\.|§§?)( )(?=\\d)`, 'gud'));
    } else if (locale.lang === 'fr') {
      pats.push(new RegExp(`(?<![\\p{N}])(?:\\d{1,2}|1er)( )(?:${months})(?![\\p{L}])`, 'gud'));
      pats.push(new RegExp(`(?<![\\p{L}])(?:n°|N°|p\\.|§§?)( )(?=\\d)`, 'gud'));
    } else if (locale.keepTogether) {
      // Croatian, Slovenian: 9. prosinca, br. 5
      pats.push(new RegExp(`(?<![\\p{N}])\\d{1,2}\\.( )(?:${months})(?![\\p{L}])`, 'gud'));
      pats.push(new RegExp(`(?<![\\p{L}])(?:${locale.keepTogether.join('|')})( )(?=\\d)`, 'giud'));
    }
    const issues = [];
    for (const re of pats) {
      issues.push(...scan(re, text, (m) => ({ start: m.indices[1][0], end: m.indices[1][1], replacement: NBSP, message: 'Use a no-break space so these stay on one line.' })));
    }
    return issues;
  },
};

export default [doubleSpace, spaceBeforePunctuation, frenchPunctuationSpace, guillemetSpace, unitSpace, percentSpace, abbreviationSpace, noBreakSpace];
