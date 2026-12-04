// Named characters, so rules never hide invisible or look-alike characters in string literals.
export const NBSP = '\u00A0'; // no-break space
export const NNBSP = '\u202F'; // narrow no-break space (thin, non-breaking)
export const THIN = '\u2009'; // thin space (breaking)
export const EN_DASH = '–'; // –
export const EM_DASH = '—'; // —
export const MINUS = '−'; // −
export const TIMES = '×'; // ×
export const ELLIPSIS = '…'; // …
export const APOSTROPHE = '’'; // ’
export const PRIME = '′'; // ′
export const DOUBLE_PRIME = '″'; // ″
export const ARROW = '→'; // →

/** Any space-like character a rule may treat as "a space". */
export const ANY_SPACE = `[ \\t${NBSP}${NNBSP}${THIN}]`;

/** Make invisible and look-alike characters readable, for CLI output and hook messages. */
export function visible(text) {
  return String(text)
    .replace(/\u00A0/g, '⟨nbsp⟩')
    .replace(/\u202F/g, '⟨thin-nbsp⟩')
    .replace(/\u2009/g, '⟨thin⟩')
    .replace(/\n/g, '⏎');
}
