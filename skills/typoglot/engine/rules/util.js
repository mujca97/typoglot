/** Run a global regex over text and collect what fn returns (an issue, an array, or nothing). */
export function scan(re, text, fn) {
  const out = [];
  const g = re.global ? re : new RegExp(re.source, re.flags + 'g');
  g.lastIndex = 0;
  let m;
  while ((m = g.exec(text))) {
    const r = fn(m);
    if (Array.isArray(r)) out.push(...r);
    else if (r) out.push(r);
    if (m[0].length === 0) g.lastIndex++;
  }
  return out;
}

/** Issue replacing the capture group `n` of match m (needs the `d` flag for indices). */
export function groupIssue(m, n, replacement, message) {
  const [start, end] = m.indices[n];
  return { start, end, replacement, message };
}

export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
