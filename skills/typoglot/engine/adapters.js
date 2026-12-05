/**
 * Adapters find the human-readable text inside a file, so the engine never touches keys, markup or code.
 * Each adapter returns segments: { start, end } in the raw file, plus decode/encode for escapes.
 */

// --- escape handling -------------------------------------------------------

/** Decode backslash escapes, keeping a map from decoded index → raw index. */
function decodeBackslash(raw, simple) {
  let text = '';
  const map = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\\' && i + 1 < raw.length) {
      const n = raw[i + 1];
      let out = null;
      let len = 2;
      if (n === 'u' && /^[0-9a-fA-F]{4}$/.test(raw.slice(i + 2, i + 6))) {
        out = String.fromCharCode(parseInt(raw.slice(i + 2, i + 6), 16));
        len = 6;
      } else if (n === 'U' && /^[0-9a-fA-F]{4}$/.test(raw.slice(i + 2, i + 6))) {
        out = String.fromCharCode(parseInt(raw.slice(i + 2, i + 6), 16));
        len = 6;
      } else if (n in simple) out = simple[n];
      if (out !== null) {
        map.push(i);
        text += out;
        i += len - 1;
        continue;
      }
    }
    map.push(i);
    text += raw[i];
  }
  map.push(raw.length);
  return { text, map };
}

const identity = (raw) => ({ text: raw, map: [...Array(raw.length + 1).keys()] });

const C_ESCAPES = { n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f' };
const decodeJson = (raw) => decodeBackslash(raw, C_ESCAPES);
const encodeJson = (text) => JSON.stringify(text).slice(1, -1);

const encodeC = (text) => text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t');

const decodeAndroid = (raw) => decodeBackslash(raw, { n: '\n', t: '\t', "'": "'", '"': '"', '\\': '\\', '@': '@', '?': '?' });
const encodeAndroid = (text) => text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/\n/g, '\\n');

function decodeYamlSingle(raw) {
  let text = '';
  const map = [];
  for (let i = 0; i < raw.length; i++) {
    map.push(i);
    text += raw[i];
    if (raw[i] === "'" && raw[i + 1] === "'") i++;
  }
  map.push(raw.length);
  return { text, map };
}

// --- segment finders ---------------------------------------------------------

function seg(start, end, decode = identity, encode = (t) => t, extra = {}) {
  return { start, end, decode, encode, ...extra };
}

/** JSON and ARB: every string value that is not a key, and not an ARB "@metadata" block. */
function jsonSegments(src) {
  const out = [];
  const re = /"((?:[^"\\\n]|\\.)*)"(\s*:)?/g;
  let m;
  let skipDepth = -1;
  let depth = 0;
  let last = 0;
  while ((m = re.exec(src))) {
    for (const c of src.slice(last, m.index)) {
      if (c === '{' || c === '[') depth++;
      if (c === '}' || c === ']') {
        depth--;
        if (skipDepth >= 0 && depth < skipDepth) skipDepth = -1;
      }
    }
    last = m.index + m[0].length;
    if (m[2]) {
      // A key. ARB metadata ("@key": {...}) and "@@locale" are not UI text.
      if (m[1].startsWith('@') && skipDepth < 0) skipDepth = depth + 1;
      continue;
    }
    if (skipDepth >= 0 && depth >= skipDepth) continue;
    const start = m.index + 1;
    out.push(seg(start, start + m[1].length, decodeJson, encodeJson));
  }
  return out;
}

/** YAML (Rails, Hugo, Symfony): single-line scalar values. Block scalars (| and >) are skipped. */
function yamlSegments(src) {
  const out = [];
  const re = /^([ \t]*(?:- )?(?:"[^"\n]*"|'[^'\n]*'|[^\s#:'"][^:\n#]*?):[ \t]+|[ \t]*- [ \t]*)(.+?)[ \t]*$/gm;
  let m;
  while ((m = re.exec(src))) {
    let value = m[2];
    let start = m.index + m[1].length;
    if (/^[|>&*!]/.test(value) || /^[[{]/.test(value)) continue;
    if (value.startsWith('"')) {
      const end = value.search(/(?<!\\)"(?=\s*(#|$))/);
      if (end <= 0) continue;
      out.push(seg(start + 1, start + end, decodeJson, encodeJson));
    } else if (value.startsWith("'")) {
      const inner = value.match(/^'((?:[^']|'')*)'/);
      if (!inner) continue;
      out.push(seg(start + 1, start + 1 + inner[1].length, decodeYamlSingle, (t) => t.replace(/'/g, "''")));
    } else {
      const hash = value.search(/\s#/);
      if (hash >= 0) value = value.slice(0, hash);
      if (/^(true|false|null|~|-?\d[\d._]*)$/i.test(value.trim())) continue;
      // A plain scalar cannot start with a quote character after fixing, so keep fixes inside it.
      out.push(seg(start, start + value.length, identity, (t) => t, { plainYaml: true }));
    }
  }
  return out;
}

/** Apple .strings: "key" = "value"; */
function appleStringsSegments(src) {
  const out = [];
  const re = /"((?:[^"\\]|\\.)*)"\s*=\s*"((?:[^"\\]|\\.)*)"\s*;/g;
  let m;
  while ((m = re.exec(src))) {
    const start = m.index + m[0].lastIndexOf(`"${m[2]}"`) + 1;
    out.push(seg(start, start + m[2].length, decodeJson, encodeC));
  }
  return out;
}

/** Android strings.xml: <string>, <item> inside <plurals> and <string-array>. */
function androidSegments(src) {
  const out = [];
  const re = /<(string|item)\b([^>]*)>([\s\S]*?)<\/\1>/g;
  let m;
  while ((m = re.exec(src))) {
    if (/translatable\s*=\s*"false"/.test(m[2])) continue;
    const start = m.index + m[0].indexOf('>') + 1;
    const inner = m[3];
    if (inner.startsWith('<![CDATA[')) continue;
    out.push(seg(start, start + inner.length, decodeAndroid, encodeAndroid));
  }
  return out;
}

/** gettext .po: msgstr and msgstr[n], including continuation lines. */
function poSegments(src) {
  const out = [];
  const re = /^(msgstr(?:\[\d+\])?[ \t]+)"((?:[^"\\]|\\.)*)"|^"((?:[^"\\]|\\.)*)"/gm;
  let inMsgstr = false;
  for (const line of src.matchAll(/^.*$/gm)) {
    const l = line[0];
    if (/^msgstr/.test(l)) inMsgstr = true;
    else if (/^(msgid|msgctxt|#)/.test(l) || l.trim() === '') inMsgstr = false;
    if (!inMsgstr) continue;
    re.lastIndex = 0;
    const m = re.exec(l);
    if (!m) continue;
    const raw = m[2] ?? m[3];
    const offset = l.indexOf('"') + 1;
    const start = line.index + offset;
    if (raw.length) out.push(seg(start, start + raw.length, decodeJson, encodeC));
  }
  return out;
}

/** XLIFF 1.2 / 2.0: <target> content. Inline tags are protected by the engine. */
function xliffSegments(src) {
  const out = [];
  for (const m of src.matchAll(/<target\b[^>]*>([\s\S]*?)<\/target>/g)) {
    const start = m.index + m[0].indexOf('>') + 1;
    out.push(seg(start, start + m[1].length));
  }
  return out;
}

const SKIP_HTML = /<(script|style|pre|code|kbd|samp|textarea|svg|math)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>/gi;
const TEXT_ATTRS = /\s(alt|title|placeholder|aria-label|aria-description|label|content)=("([^"]*)"|'([^']*)')/gi;

/** HTML: text nodes and human-readable attributes, outside script/style/pre/code. */
function htmlSegments(src) {
  const blocked = [...src.matchAll(SKIP_HTML)].map((m) => [m.index, m.index + m[0].length]);
  const isBlocked = (i) => blocked.some(([s, e]) => i >= s && i < e);
  const out = [];
  for (const m of src.matchAll(/>([^<]+)</g)) {
    const start = m.index + 1;
    if (!/\p{L}/u.test(m[1]) || isBlocked(start)) continue;
    out.push(seg(start, start + m[1].length));
  }
  for (const tag of src.matchAll(/<[a-zA-Z][^<>]*>/g)) {
    if (isBlocked(tag.index)) continue;
    if (/^<meta\b/i.test(tag[0]) && !/(name|property)=["'](description|og:title|og:description|twitter:title|twitter:description)["']/i.test(tag[0])) continue;
    for (const a of tag[0].matchAll(TEXT_ATTRS)) {
      const value = a[3] ?? a[4];
      if (!/\p{L}/u.test(value)) continue;
      const start = tag.index + a.index + a[0].indexOf(a[2]) + 1;
      // Inside attribute values, keep the delimiter character out of the fix.
      const delim = a[2][0];
      out.push(seg(start, start + value.length, identity, (t) => t.replaceAll(delim, delim === '"' ? '&quot;' : '&#39;')));
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** JSX / TSX / Vue / Svelte / Astro templates: text between tags and text attributes. */
function jsxSegments(src) {
  const out = [];
  // Text directly after an opening or closing tag and before the next tag.
  for (const m of src.matchAll(/(<\/?[A-Za-z][\w.:-]*(?:\s[^<>]*?)?>)([^<>{}]+)(?=<\/?[A-Za-z]|\{|$)/g)) {
    const text = m[2];
    if (!/\p{L}/u.test(text) || /[;=]|=>|\)\s*\{|^\s*\(/.test(text)) continue; // looks like code (e.g. after a TS generic)
    const start = m.index + m[1].length;
    out.push(seg(start, start + text.length, identity, (t) => t.replace(/\{/g, '&#123;')));
  }
  for (const a of src.matchAll(/\s(alt|title|placeholder|aria-label|label)="([^"{}]*)"/g)) {
    if (!/\p{L}/u.test(a[2])) continue;
    const start = a.index + a[0].indexOf('"') + 1;
    out.push(seg(start, start + a[2].length, identity, (t) => t.replaceAll('"', '&quot;')));
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Markdown / MDX / plain text: everything except front-matter keys, code fences and indented code. */
function markdownSegments(src) {
  const blocked = [];
  const fm = src.match(/^---\n[\s\S]*?\n---\n?/);
  if (fm) {
    // In front matter, only the values of title/description-like keys are text.
    blocked.push([0, fm[0].length]);
  }
  for (const m of src.matchAll(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm)) blocked.push([m.index, m.index + m[0].length]);
  for (const m of src.matchAll(/^(?: {4}|\t).*$/gm)) blocked.push([m.index, m.index + m[0].length]);
  for (const m of src.matchAll(/^\s*\[[^\]]+\]:.*$|<!--[\s\S]*?-->|^import .*$|^export .*$/gm)) blocked.push([m.index, m.index + m[0].length]);
  blocked.sort((a, b) => a[0] - b[0]);
  const out = [];
  let pos = 0;
  for (const [s, e] of blocked) {
    if (s > pos) out.push(seg(pos, s));
    pos = Math.max(pos, e);
  }
  if (pos < src.length) out.push(seg(pos, src.length));
  if (fm) {
    for (const m of fm[0].matchAll(/^(title|description|summary|excerpt|subtitle):[ \t]*(.+)$/gm)) {
      let v = m[2];
      let start = m.index + m[0].length - v.length;
      if (/^["']/.test(v) && v.endsWith(v[0])) {
        start++;
        v = v.slice(1, -1);
      }
      out.push(seg(start, start + v.length));
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

const plainSegments = (src) => [seg(0, src.length)];

export const ADAPTERS = {
  json: jsonSegments,
  arb: jsonSegments,
  yaml: yamlSegments,
  strings: appleStringsSegments,
  android: androidSegments,
  po: poSegments,
  xliff: xliffSegments,
  html: htmlSegments,
  jsx: jsxSegments,
  markdown: markdownSegments,
  text: plainSegments,
};

/** Pick the adapter for a file path. Returns an adapter name or null. */
export function adapterFor(filePath) {
  const p = filePath.toLowerCase();
  if (/\/values[^/]*\/[^/]+\.xml$/.test(p) || /strings\.xml$/.test(p)) return 'android';
  const ext = p.split('.').pop();
  return (
    {
      json: 'json',
      arb: 'arb',
      yml: 'yaml',
      yaml: 'yaml',
      strings: 'strings',
      po: 'po',
      xlf: 'xliff',
      xliff: 'xliff',
      html: 'html',
      htm: 'html',
      jsx: 'jsx',
      tsx: 'jsx',
      vue: 'jsx',
      svelte: 'jsx',
      astro: 'jsx',
      md: 'markdown',
      mdx: 'markdown',
      markdown: 'markdown',
      txt: 'text',
    }[ext] || null
  );
}

export function segmentsFor(adapter, source) {
  const fn = ADAPTERS[adapter];
  if (!fn) throw new Error(`Unknown adapter "${adapter}"`);
  return fn(source);
}
