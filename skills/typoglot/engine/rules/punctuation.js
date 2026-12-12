import { EN_DASH, EM_DASH, MINUS, ELLIPSIS, ARROW } from '../chars.js';
import { scan, escapeRe } from './util.js';

const SP = '[ \\t\\u00A0\\u202F\\u2009]';
const NUM = '\\d+(?:[.,:]\\d+)?';

export const ellipsis = {
  id: 'ellipsis',
  category: 'punctuation',
  severity: 'warning',
  fixable: true,
  title: 'Ellipsis',
  summary: 'Three periods are not an ellipsis. Use the single character …',
  examples: { '*': ['Wait...', 'Wait…'] },
  find(text) {
    return scan(/(?<!\.)(?:\.{3}|\. \. \.)(?!\.)/g, text, (m) => ({
      start: m.index,
      end: m.index + m[0].length,
      replacement: ELLIPSIS,
      message: 'Use the ellipsis character … instead of three periods.',
    }));
  },
};

export const arrow = {
  id: 'arrow',
  category: 'punctuation',
  severity: 'info',
  fixable: true,
  title: 'Arrows',
  summary: 'Write a real arrow → instead of ->.',
  examples: { '*': ['Settings -> Privacy', 'Settings → Privacy'] },
  find(text) {
    return scan(/(?<=[\s\p{L}\p{N}])->(?=[\s\p{L}\p{N}])/gu, text, (m) => ({
      start: m.index,
      end: m.index + 2,
      replacement: ARROW,
      message: 'Use the arrow → instead of ->.',
    }));
  },
};

const PHONE_WORDS = /(?:^|[^\p{L}])(?:tel|tél|phone|telephone|téléphone|telefon|teléfono|telefono|call|fax|mobil|mobile|cell|handy|hotline|whatsapp|ruf|chiama|llama|appelez)\.?[:\s\u00A0]+(?:[+(\d][\d\s\u00A0()/.+]*)?$|[☎📞]\s*(?:[+(\d][\d\s()/.+]*)?$/iu;

/** "3-5", "1990 - 2000", "9:00-17:00" → en dash, no spaces. */
export const numberRange = {
  id: 'number-range',
  category: 'punctuation',
  severity: 'error',
  fixable: true,
  title: 'Ranges',
  summary: 'Ranges take an en dash without spaces, never a hyphen.',
  examples: { 'de-DE': ['3-5 Tage', '3–5 Tage'], 'en-US': ['pages 10-20', 'pages 10–20'], 'fr-FR': ['9h-17h', '9h–17h'] },
  find(text, { locale }) {
    const from = locale.rangeWords.from.map(escapeRe).join('|');
    const re = new RegExp(
      `(?<![\\p{L}\\p{N}.,:/+\\-–])(?<!(?:^|[^\\p{L}])(?:${from})${SP}+)(?<!\\+\\d[\\d \\u00A0]*)(${NUM})(${SP}?(?:-|–|—)${SP}?)(${NUM})(?![\\p{N}/\\-–]|[.,]\\d|${SP}*=)`,
      'giud',
    );
    return scan(re, text, (m) => {
      const [a, sep, b] = [m[1], m[2], m[3]];
      if (sep === EN_DASH) return null;
      // Phone numbers and IDs, not ranges: 0316-12345, 123-4567
      if ((a.length > 1 && a.startsWith('0')) || b.replace(/\D/g, '').length > 4) return null;
      const lead = text.slice(Math.max(0, m.index - 32), m.index);
      // …after a phone word: "Call 555-1234", "Tel. 030 1234-5678"
      if (PHONE_WORDS.test(lead)) return null;
      // …inside a longer group of digits: "(555) 123-4567", "+1 555 123-4567"
      if (/(?:\d|\))[ \u00A0]$/.test(lead)) return null;
      // …or an ID: "#12-34", "No. 12-34", "Nr. 12-34"
      if (/(?:#|\b(?:No|Nr|Art|ID|Ref)\.?[ \u00A0]?)$/i.test(lead)) return null;
      const [s, e] = m.indices[2];
      return { start: s, end: e, replacement: EN_DASH, message: `Use an en dash without spaces for ranges: ${a}${EN_DASH}${b}.` };
    });
  },
};

/** "von 3–5" → "von 3 bis 5": a dash cannot follow "von", "from", "de". */
export const rangeWithWord = {
  id: 'range-with-word',
  category: 'punctuation',
  severity: 'warning',
  fixable: true,
  title: 'Ranges after "from"',
  summary: 'After from/von/de/da, write the word (to/bis/à/a), not a dash.',
  examples: { 'de-DE': ['von 9–17 Uhr', 'von 9 bis 17 Uhr'], 'en-US': ['from 9-5', 'from 9 to 5'], 'fr-FR': ['de 9-17 h', 'de 9 à 17 h'], 'es-ES': ['de 9-17 h', 'de 9 a 17 h'], 'it-IT': ['da 3-5 giorni', 'da 3 a 5 giorni'], 'hr-HR': ['od 3-5 dana', 'od 3 do 5 dana'], 'sl-SI': ['od 3-5 dni', 'od 3 do 5 dni'] },
  find(text, { locale }) {
    const { from, to, and } = locale.rangeWords;
    const re = new RegExp(`(?<![\\p{L}])(${from.map(escapeRe).join('|')})(${SP}+${NUM})(${SP}?[-–—]${SP}?)(?=${NUM})`, 'giud');
    return scan(re, text, (m) => {
      const word = m[1].toLowerCase();
      const joiner = word === from[0] ? to : and;
      const [s, e] = m.indices[3];
      return { start: s, end: e, replacement: ` ${joiner} `, message: `After “${m[1]}”, write “${joiner}” instead of a dash.` };
    });
  },
};

/** " - " between words → the locale's parenthetical dash. */
export const parentheticalDash = {
  id: 'dash',
  category: 'punctuation',
  severity: 'error',
  fixable: true,
  title: 'Dashes',
  summary: 'A hyphen is not a dash. German, French, Italian, Croatian, Slovenian and British English use a spaced en dash ( – ), American English a closed em dash (—), Spanish the raya closed against the aside (—así—).',
  examples: {
    'de-DE': ['Wir antworten - versprochen', 'Wir antworten – versprochen'],
    'de-CH': ['Wir antworten - versprochen', 'Wir antworten – versprochen'],
    'en-US': ['We reply - promise', 'We reply—promise'],
    'en-GB': ['We reply - promise', 'We reply – promise'],
    'fr-FR': ['Nous répondons - promis', 'Nous répondons – promis'],
    'es-ES': ['Escríbenos - respondemos hoy', 'Escríbenos —respondemos hoy'],
    'it-IT': ['Scrivici - rispondiamo subito', 'Scrivici – rispondiamo subito'],
    'hr-HR': ['Pišite nam - odgovaramo brzo', 'Pišite nam – odgovaramo brzo'],
    'sl-SI': ['Pišite nam - odgovorimo hitro', 'Pišite nam – odgovorimo hitro'],
  },
  find(text, { locale }) {
    const german = locale.lang === 'de';
    const issues = [];
    // Spaced hyphen or double hyphen (any spacing), and for German a misused em dash.
    const dashes = german ? '--|-|—' : '--|-';
    const re = new RegExp(
      `(?<=[\\p{L}\\p{N}.,;:!?…"“”„«»'’)\\]%])(${SP}+(?:${dashes})${SP}+|--|${german ? '—' : '(?!)'})(?=[\\p{L}\\p{N}"“”„«»‚‘(\\[])`,
      'gu',
    );
    let opened = false; // Spanish raya: alternate opening ( —inciso) and closing (inciso— )
    let lastEnd = 0;
    for (const m of text.matchAll(re)) {
      // Between two numbers it is a range, handled by number-range.
      if (/\d/.test(text[m.index - 1] || '') && /\d/.test(text[m.index + m[0].length] || '')) continue;
      if (/[.!?…\n]/.test(text.slice(lastEnd, m.index))) opened = false;
      lastEnd = m.index + m[0].length;
      let replacement = locale.dash;
      if (locale.raya) {
        replacement = opened ? '— ' : ' —';
        opened = !opened;
      }
      issues.push({
        start: m.index,
        end: m.index + m[0].length,
        replacement,
        message: locale.raya
          ? 'Use the raya (—) in Spanish, closed against the aside: texto —inciso— texto.'
          : german
          ? 'Use a spaced en dash ( – ) as a dash in German, not a hyphen or em dash.'
          : locale.dash === EM_DASH
            ? 'Use a closed em dash (—) as a dash in American English, not a hyphen.'
            : 'Use a spaced en dash ( – ) as a dash, not a hyphen.',
      });
    }
    if (locale.raya) {
      // Spanish asides typed with hyphens against the words: " -como dije- " → " —como dije— "
      for (const m of text.matchAll(/(?<=^|[\s(])-(?=\p{L})[^-\n]{1,120}?(?<=[\p{L}\p{N}])-(?=[\s.,;:!?)]|$)/gu)) {
        const end = m.index + m[0].length - 1;
        if (issues.some((i) => i.start <= end && i.end > m.index)) continue;
        const message = 'Use the raya (—) in Spanish, closed against the aside: texto —inciso— texto.';
        issues.push({ start: m.index, end: m.index + 1, replacement: '—', message }, { start: end, end: end + 1, replacement: '—', message });
      }
    }
    return issues;
  },
};

/** "-15 %" "−17 °C": a minus sign, not a hyphen. */
export const minus = {
  id: 'minus',
  category: 'punctuation',
  severity: 'warning',
  fixable: true,
  title: 'Minus sign',
  summary: 'Negative numbers take the minus sign −, which is as wide as the plus sign.',
  examples: { '*': ['-15 %', '−15 %'] },
  find(text) {
    return scan(/(?<=^|[\s(\u00A0\u202F:=])-(?=\d)/gu, text, (m) => ({
      start: m.index,
      end: m.index + 1,
      replacement: MINUS,
      message: 'Use the minus sign − for negative numbers, not a hyphen.',
    }));
  },
};

/** Spanish questions and exclamations open with ¿ and ¡. */
export const invertedMarks = {
  id: 'inverted-marks',
  category: 'punctuation',
  severity: 'error',
  fixable: true,
  title: 'Opening ¿ and ¡',
  summary: 'Spanish questions and exclamations open with ¿ and ¡, where the question or exclamation begins.',
  locales: ['es-ES'],
  examples: { 'es-ES': ['Preguntas?', '¿Preguntas?'] },
  find(text) {
    const issues = [];
    for (const m of text.matchAll(/[?!]+/g)) {
      const closers = m[0];
      // The sentence: from the last sentence end (or line start) to this mark.
      let start = m.index;
      // A period ends a sentence only before whitespace: "1299.50" or "z.B." are not sentence ends.
      while (start > 0 && !/[?!…\n]/.test(text[start - 1]) && !(text[start - 1] === '.' && /\s/.test(text[start] ?? ' '))) start--;
      const sentence = text.slice(start, m.index);
      for (const [close, open] of [['?', '¿'], ['!', '¡']]) {
        if (!closers.includes(close) || sentence.includes(open)) continue;
        const first = sentence.search(/[\p{L}\p{N}«“"'(]/u);
        if (first < 0) continue;
        const at = start + first;
        // Only fix when the whole sentence is the question; "Hola, qué tal?" needs a human: "Hola, ¿qué tal?"
        const whole = !/[,;:—–]/.test(sentence);
        issues.push({
          start: at,
          end: at,
          replacement: open,
          fixable: whole,
          severity: whole ? 'error' : 'warning',
          message: whole ? `Open the ${close === '?' ? 'question' : 'exclamation'} with ${open}.` : `Add ${open} where the ${close === '?' ? 'question' : 'exclamation'} begins (e.g. “Hola, ${open}qué tal${close}”).`,
        });
      }
    }
    return issues;
  },
};

export default [ellipsis, arrow, numberRange, rangeWithWord, parentheticalDash, minus, invertedMarks];
