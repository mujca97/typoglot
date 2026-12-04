import { quotes } from './quotes.js';
import punctuation from './punctuation.js';
import spacing from './spacing.js';
import numbers from './numbers.js';
import styles from './styles.js';

/** Chapters, in reading order. Colours are used by the website. */
export const CATEGORIES = {
  punctuation: { title: 'Punctuation', color: '#2b6dff' },
  spacing: { title: 'Spacing', color: '#ffa800' },
  numbers: { title: 'Numbers & money', color: '#9b3dff' },
  styles: { title: 'Styles', color: '#ff2e7e' },
};

// Order matters only for ties: earlier rules win when two fixes touch the same characters.
export const RULES = [quotes, ...punctuation, ...numbers, ...styles, ...spacing];

export function rulesFor(localeId) {
  return RULES.filter((r) => !r.locales || r.locales.includes(localeId));
}
