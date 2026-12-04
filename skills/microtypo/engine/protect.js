/**
 * Ranges of a string the rules must never touch: placeholders, markup, URLs, code.
 * Returns sorted, merged [start, end) pairs.
 */
const PATTERNS = [
  /`[^`\n]+`/g, // inline code
  /\]\([^)\s]*(?:\s+"[^"]*")?\)/g, // markdown link target: ](url "title")
  /<[^<>\n]+>/g, // HTML / XML tags inside a string
  /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/gi, // HTML entities
  /\b(?:https?|ftp|mailto|tel):[^\s<>"'»«“”]+/gi, // URLs with a scheme
  /\bwww\.[^\s<>"'»«“”]+/gi, // bare www URLs
  /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g, // e-mail addresses
  /\{\{[^{}]*\}\}/g, // {{mustache}}
  /\$\{[^{}]*\}/g, // ${template}
  /\{[^{}\s][^{}]*\}/g, // {icu} {0} {name}
  /%(?:\d+\$)?[-+ #0]*\d*(?:\.\d+)?(?:l{0,2}|h)[sdifuxXoeEgGc@]/g, // printf: %s %d %1$s %@ %.2f
  /%\([^)]+\)[sd]/g, // python: %(name)s
  /%\{[^}]+\}/g, // ruby: %{name}
  /\$t\([^)]*\)/g, // i18next nesting
];

export function protectedRanges(text) {
  const ranges = [];
  for (const re of PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      ranges.push([m.index, m.index + m[0].length]);
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  return merged;
}

export function overlaps(ranges, start, end) {
  for (const [s, e] of ranges) {
    if (s >= end) return false;
    if (start < e && end > s) return true;
  }
  return false;
}
