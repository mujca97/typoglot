// Small line and character diffs, for previewing what `fix` would change.

/** Longest-common-subsequence diff of two arrays. Returns [{ type: 'same'|'del'|'add', value }]. */
function lcs(a, b, eq = (x, y) => x === y) {
  // Trim the common ends first: fixes touch few places, so the middle stays small.
  let pre = 0;
  while (pre < a.length && pre < b.length && eq(a[pre], b[pre])) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre && eq(a[a.length - 1 - suf], b[b.length - 1 - suf])) suf++;
  const ma = a.slice(pre, a.length - suf);
  const mb = b.slice(pre, b.length - suf);
  const head = a.slice(0, pre).map((value) => ({ type: 'same', value }));
  const tail = a.slice(a.length - suf).map((value) => ({ type: 'same', value }));
  let middle;
  if (ma.length * mb.length > 4e6) {
    // Too big to compare cheaply: show it as one replacement.
    middle = [...ma.map((value) => ({ type: 'del', value })), ...mb.map((value) => ({ type: 'add', value }))];
  } else {
    const n = ma.length;
    const m = mb.length;
    const t = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--) t[i][j] = eq(ma[i], mb[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    middle = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (eq(ma[i], mb[j])) (middle.push({ type: 'same', value: ma[i] }), i++, j++);
      else if (t[i + 1][j] >= t[i][j + 1]) middle.push({ type: 'del', value: ma[i++] });
      else middle.push({ type: 'add', value: mb[j++] });
    }
    while (i < n) middle.push({ type: 'del', value: ma[i++] });
    while (j < m) middle.push({ type: 'add', value: mb[j++] });
  }
  return [...head, ...middle, ...tail];
}

/**
 * Character diff of one line. Returns [{ type: 'same'|'del'|'add', text }], adjacent parts merged.
 */
export function inlineDiff(before, after) {
  const parts = [];
  for (const { type, value } of lcs([...before], [...after])) {
    const last = parts[parts.length - 1];
    if (last && last.type === type) last.text += value;
    else parts.push({ type, text: value });
  }
  return parts;
}

/**
 * Changed lines between two texts, grouped into hunks of neighbouring lines.
 * Each hunk: { line, lines: [{ old?: { n, text }, new?: { n, text } }] }, where a line with both
 * old and new was edited in place (fixes rarely add or remove lines).
 */
export function lineDiff(before, after) {
  const ops = lcs(before.split('\n'), after.split('\n'));
  const hunks = [];
  let oldN = 1;
  let newN = 1;
  let dels = [];
  let adds = [];
  const flush = () => {
    if (!dels.length && !adds.length) return;
    const rows = [];
    for (let k = 0; k < Math.max(dels.length, adds.length); k++) rows.push({ old: dels[k], new: adds[k] });
    const first = rows[0].old?.n ?? rows[0].new.n;
    const last = hunks[hunks.length - 1];
    const lastLine = last && (last.lines[last.lines.length - 1].old?.n ?? last.lines[last.lines.length - 1].new.n);
    if (last && first - lastLine <= 1) last.lines.push(...rows);
    else hunks.push({ line: first, lines: rows });
    dels = [];
    adds = [];
  };
  for (const { type, value } of ops) {
    if (type === 'same') {
      flush();
      oldN++;
      newN++;
    } else if (type === 'del') dels.push({ n: oldN++, text: value });
    else adds.push({ n: newN++, text: value });
  }
  flush();
  return hunks;
}
