import { APOSTROPHE, PRIME, DOUBLE_PRIME } from '../chars.js';
import { overlaps } from '../protect.js';

const DOUBLE = new Set(['"', '“', '”', '„', '«', '»']);
const SINGLE = new Set(["'", '‘', '’', '‚']);
const OPENERS = '„‚«»“‘(\\[{';
const CLOSERS = '“”’‘»«)\\]}';
const BEFORE_BOUNDARY = new RegExp(`[\\s\\u00A0\\u202F/\\u2013\\u2014-${OPENERS}]`);
const AFTER_BOUNDARY = new RegExp(`[\\s\\u00A0\\u202F.,;:!?\\u2026/\\u2013\\u2014-${CLOSERS}]`);
const WORD = /[\p{L}\p{N}]/u;

function hasStyleWith(locale, field, ch) {
  return Object.values(locale.quoteStyles).some((st) => st[field] === ch);
}

function inherentRole(ch, locale, stackTop) {
  switch (ch) {
    case '„':
    case '‚':
      return 'open';
    case '”':
      return 'close';
    case '“':
      // Only German and Swiss use “ as a closing mark.
      return hasStyleWith(locale, 'close', '“') ? 'close' : 'open';
    case '«':
      return hasStyleWith(locale, 'open', '«') ? 'open' : 'close';
    case '»':
      return hasStyleWith(locale, 'open', '«') ? 'close' : 'open';
    default:
      return stackTop ? 'close' : 'open';
  }
}

/** Finds the next plausible closing single quote on the same line. */
function hasClosingSingle(text, from) {
  for (let j = from + 1; j < text.length; j++) {
    const c = text[j];
    if (c === '\n') return false;
    if ((c === "'" || c === '’' || c === '‘') && j > 0 && !/\s/.test(text[j - 1])) {
      const next = text[j + 1];
      if (next === undefined || !WORD.test(next)) return true;
    }
  }
  return false;
}

export const quotes = {
  id: 'quotes',
  category: 'punctuation',
  severity: 'error',
  fixable: true,
  title: 'Quotation marks',
  summary: 'Use the quotation marks of the language, never straight "typewriter" quotes, and one style per text.',
  examples: {
    'de-DE': ['"Hallo"', '„Hallo“'],
    'de-CH': ['"Grüezi"', '«Grüezi»'],
    'en-US': ['"Hello"', '“Hello”'],
    'en-GB': ['"Hello"', '“Hello”'],
    'fr-FR': ['"Bonjour"', '« Bonjour »'],
    'es-ES': ['"Hola"', '“Hola”'],
    'it-IT': ['"Ciao"', '“Ciao”'],
    'hr-HR': ['"Bok"', '„Bok“'],
    'sl-SI': ['"Živjo"', '„Živjo“'],
  },
  find(text, ctx) {
    const { locale } = ctx;
    const { marks, issues } = scanMarks(text, ctx);
    const { key, source } = ctx.quotes ? { key: ctx.quotes, source: 'config' } : pickStyle(locale, styleVotes(marks, locale));
    const style = locale.quoteStyles[key];
    for (const m of marks) {
      const inner = m.level % 2 === 1;
      const want = m.role === 'open' ? (inner ? style.innerOpen : style.open) : inner ? style.innerClose : style.close;
      if (m.ch === want) continue;
      const kind = inner ? 'inner ' : '';
      const which = m.role === 'open' ? 'opening' : 'closing';
      const straight = m.ch === '"' || m.ch === "'";
      let message = `Use ${want} as the ${which} ${kind}quotation mark in ${locale.name}.`;
      if (!straight && isOtherStyle(locale, key, m)) {
        message =
          source === 'config'
            ? `The project uses ${key} quotes for ${locale.name} (.typoglot.json): use ${want}, not ${m.ch}.`
            : source === 'majority'
              ? `Don't mix quote styles: this text mostly uses ${key}, so use ${want}, not ${m.ch}.`
              : `Don't mix quote styles: use ${key} throughout (the ${locale.name} default), so ${want}, not ${m.ch}.`;
      }
      issues.push({ start: m.i, end: m.i + 1, replacement: want, message, severity: straight ? 'error' : 'warning' });
    }
    return issues;
  },
};

/** Is this mark correct in another accepted style of the locale (a style mix, not a wrong mark)? */
function isOtherStyle(locale, key, m) {
  return Object.entries(locale.quoteStyles).some(([k, st]) => {
    if (k === key) return false;
    const inner = m.level % 2 === 1;
    const ch = m.role === 'open' ? (inner ? st.innerOpen : st.open) : inner ? st.innerClose : st.close;
    return ch === m.ch;
  });
}

/** Count top-level opening marks per accepted style: { '„“': 3, '»«': 1 }. */
export function styleVotes(marks, locale) {
  const votes = {};
  for (const m of marks) {
    if (m.level !== 0 || m.role !== 'open') continue;
    for (const [k, st] of Object.entries(locale.quoteStyles)) {
      // A straight quote votes for the styles that open with a mark of its kind: 'x' for ‘x’ (British), "x" for “x”.
      const match = m.ch === "'" ? SINGLE.has(st.open) : m.ch === '"' ? DOUBLE.has(st.open) : st.open === m.ch;
      if (match) votes[k] = (votes[k] || 0) + 1;
    }
  }
  return votes;
}

/** The style with the most votes; the locale default wins a tie. */
export function pickStyle(locale, votes) {
  let key = locale.defaultQuotes;
  let best = votes[key] || 0;
  for (const [k, n] of Object.entries(votes)) if (n > best) ((key = k), (best = n));
  return { key, source: key === locale.defaultQuotes ? 'default' : 'majority' };
}

/**
 * Walk the text once: report apostrophes and primes directly, and return every real quotation
 * mark with its role (open/close) and nesting level. Style is decided afterwards.
 */
export function scanMarks(text, { locale, protect }) {
  const issues = [];
  const marks = [];
  const stack = []; // open quotes: { level, single }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const isDouble = DOUBLE.has(ch);
    const isSingle = SINGLE.has(ch);
    if (!isDouble && !isSingle) continue;
    if (overlaps(protect, i, i + 1)) continue;
    const prev = text[i - 1];
    const next = text[i + 1];

    // Feet and inches: 5'11"
    if (isSingle && /\d/.test(prev || '') && /^\d{1,2}["”″]/.test(text.slice(i + 1, i + 4))) {
      if (ch !== PRIME)
        issues.push({ start: i, end: i + 1, replacement: PRIME, message: 'Use the prime ′ for feet and minutes, not a quote.' });
      const inch = text.indexOf(text.slice(i + 1).match(/^\d{1,2}(["”″])/)[1], i + 1);
      if (text[inch] !== DOUBLE_PRIME)
        issues.push({
          start: inch,
          end: inch + 1,
          replacement: DOUBLE_PRIME,
          message: 'Use the double prime ″ for inches and seconds, not a quote.',
        });
      i = inch;
      continue;
    }

    // 'n' as in rock 'n' roll: both marks are apostrophes
    if (isSingle && (!prev || /\s/.test(prev)) && /^['’‘][nN]['’‘](?=[\s\u00A0,.!?;:]|$)/.test(text.slice(i, i + 4))) {
      for (const j of [i, i + 2]) {
        if (text[j] !== APOSTROPHE)
          issues.push({ start: j, end: j + 1, replacement: APOSTROPHE, message: 'Use the typographic apostrophe ’: rock ’n’ roll.' });
      }
      i += 2;
      continue;
    }

    if (isSingle) {
      // Apostrophe inside a word or number: don't, l'homme, geht's, 1'299 (Swiss)
      if (prev && next && WORD.test(prev) && WORD.test(next)) {
        if (ch !== APOSTROPHE)
          issues.push({
            start: i,
            end: i + 1,
            replacement: APOSTROPHE,
            message: 'Use the typographic apostrophe ’ (shaped like a 9).',
          });
        continue;
      }
      // Elision before numbers: '90s
      if ((!prev || BEFORE_BOUNDARY.test(prev)) && next && /\d/.test(next)) {
        if (ch !== APOSTROPHE)
          issues.push({
            start: i,
            end: i + 1,
            replacement: APOSTROPHE,
            message: 'Use the typographic apostrophe ’ (shaped like a 9).',
          });
        continue;
      }
    }

    const before = !prev || BEFORE_BOUNDARY.test(prev);
    const after = next === undefined || AFTER_BOUNDARY.test(next);
    let role;
    if (ch === '„' || ch === '‚') role = 'open';
    else if (before && !after) role = 'open';
    else if (after && !before) role = 'close';
    else role = inherentRole(ch, locale, stack.length > 0 && !stack[stack.length - 1].single === isDouble);

    if (isSingle) {
      if (role === 'open' && ch !== '‚' && !hasClosingSingle(text, i)) {
        // A lone leading apostrophe: 'n, 'tis
        if (ch !== APOSTROPHE)
          issues.push({ start: i, end: i + 1, replacement: APOSTROPHE, message: 'Use the typographic apostrophe ’.' });
        continue;
      }
      if (role === 'close' && !(stack.length && stack[stack.length - 1].single)) {
        // Trailing apostrophe: students', Max'
        if (ch !== APOSTROPHE)
          issues.push({ start: i, end: i + 1, replacement: APOSTROPHE, message: 'Use the typographic apostrophe ’.' });
        continue;
      }
    }

    // 27" screen: a double quote right after a number with no quote open is an inch mark.
    if (isDouble && role === 'close' && stack.length === 0 && /\d/.test(prev || '') && ch !== '“' && ch !== '»') {
      if (ch === '"')
        issues.push({
          start: i,
          end: i + 1,
          replacement: DOUBLE_PRIME,
          message: 'Use the double prime ″ for inches, not a quote.',
        });
      continue;
    }

    let level;
    if (role === 'open') {
      level = stack.length;
      stack.push({ level, single: isSingle });
    } else {
      // A closing double quote also closes any single quote left open inside it.
      while (isDouble && stack.length > 1 && stack[stack.length - 1].single) stack.pop();
      level = stack.length ? stack.pop().level : 0;
    }
    marks.push({ i, ch, role, level });
  }
  return { marks, issues };
}
