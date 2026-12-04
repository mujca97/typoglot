import { check, fix, preferredQuotes } from './engine.js';
import { adapterFor, segmentsFor } from './adapters.js';
import { checkCode, codeChecksFor } from './code-checks.js';
import { detectLocaleFromPath, detectLocaleFromHtml, detectLocaleFromFrontMatter } from './detect-locale.js';
import { resolveLocale } from './locales.js';

function lineCol(source, offset) {
  let line = 1;
  let last = -1;
  for (let i = 0; i < offset; i++) if (source.charCodeAt(i) === 10) ((line += 1), (last = i));
  return { line, column: offset - last };
}

/**
 * Lines a comment tells microtypo to leave alone: `microtypo-ignore-line` on the line itself,
 * `microtypo-ignore-next-line` on the line before. Works in any comment syntax.
 * @returns {Set<number>} 1-based line numbers
 */
export function ignoredLines(source) {
  const out = new Set();
  if (!source.includes('microtypo-ignore')) return out;
  source.split('\n').forEach((text, i) => {
    if (text.includes('microtypo-ignore-next-line')) out.add(i + 2);
    else if (text.includes('microtypo-ignore-line')) out.add(i + 1);
  });
  return out;
}

/**
 * Work out what to do with a file: which adapter, which locale, whether to run code checks.
 * @returns {{ adapter: string|null, locale: string|null, localeSource: string|null, code: boolean, skip?: string }}
 */
export function plan(filePath, source, forcedLocale) {
  const adapter = adapterFor(filePath);
  const code = !!codeChecksFor(filePath);
  let locale = null;
  let localeSource = null;
  if (forcedLocale) {
    locale = resolveLocale(forcedLocale);
    localeSource = 'option';
  } else {
    const found =
      detectLocaleFromPath(filePath) ||
      (adapter === 'html' && detectLocaleFromHtml(source)) ||
      (adapter === 'markdown' && detectLocaleFromFrontMatter(source)) ||
      null;
    if (found) ((locale = found.locale), (localeSource = found.source));
  }
  if (!adapter && !code) return { adapter, locale, localeSource, code, skip: 'not a text, translation or source file' };
  return { adapter, locale, localeSource, code };
}

function fileQuotes(decoded, locale, options) {
  if (options.disable?.includes('quotes')) return options.quotes;
  return preferredQuotes(decoded.map((d) => d.text), locale, options);
}

/**
 * Check one file. Text issues need a locale; code issues don't.
 * @returns {{ locale: string|null, issues: object[], skipped?: string }}
 */
export function checkFile(source, filePath, options = {}) {
  const p = plan(filePath, source, options.locale);
  if (p.skip) return { locale: null, issues: [], skipped: p.skip };
  const issues = [];
  let skipped;
  // JSX/TSX/Vue have both UI text and code.
  if (p.adapter && p.locale) {
    const decoded = segmentsFor(p.adapter, source).map((s) => ({ s, ...s.decode(source.slice(s.start, s.end)) }));
    // All strings of a file share one quote style.
    const opts = { ...options, quotes: fileQuotes(decoded, p.locale, options) };
    for (const { s, text, map } of decoded) {
      for (const i of check(text, p.locale, opts)) {
        const start = s.start + map[i.start];
        const end = s.start + map[i.end];
        issues.push({ ...i, start, end, ...lineCol(source, start) });
      }
    }
  } else if (p.adapter && !p.code) {
    skipped = p.localeSource ? `locale "${p.localeSource}" is not supported yet` : 'no locale found in the path (use --locale)';
  }
  if (p.code && options.code !== false) {
    for (const i of checkCode(source, filePath)) issues.push({ ...i, ...lineCol(source, i.start) });
  }
  const ignored = ignoredLines(source);
  const kept = ignored.size ? issues.filter((i) => !ignored.has(i.line)) : issues;
  kept.sort((a, b) => a.start - b.start);
  return { locale: p.locale, issues: kept, skipped };
}

/**
 * Fix one file. Only text segments change; code is reported, never rewritten.
 * @returns {{ locale: string|null, output: string, applied: number, changes: object[], remaining: object[], skipped?: string }}
 * `changes` lists every fix made: rule, message, found → replacement and the line in the original.
 */
export function fixFile(source, filePath, options = {}) {
  const p = plan(filePath, source, options.locale);
  if (p.skip || !p.adapter || !p.locale) {
    const r = checkFile(source, filePath, options);
    return { locale: r.locale, output: source, applied: 0, changes: [], remaining: r.issues, skipped: r.skipped };
  }
  let output = source;
  const changes = [];
  const decoded = segmentsFor(p.adapter, source)
    .sort((a, b) => b.start - a.start)
    .map((s) => ({ s, ...s.decode(source.slice(s.start, s.end)) }));
  const opts = { ...options, quotes: fileQuotes(decoded, p.locale, options) };
  const ignored = ignoredLines(source);
  for (const { s, text, map } of decoded) {
    if (ignored.size) {
      const from = lineCol(source, s.start).line;
      const to = lineCol(source, s.end).line;
      let skip = false;
      for (let n = from; n <= to && !skip; n++) skip = ignored.has(n);
      if (skip) continue;
    }
    const r = fix(text, p.locale, opts);
    if (r.text === text) continue;
    // Later passes work on already-fixed text, so their offsets are close, not exact: clamp them.
    const at = (i) => s.start + map[Math.min(i, map.length - 1)];
    for (const i of r.applied) {
      const { line } = lineCol(source, at(i.start));
      changes.push({ rule: i.rule, category: i.category, message: i.message, found: i.found, replacement: i.replacement, line });
    }
    output = output.slice(0, s.start) + s.encode(r.text) + output.slice(s.end);
  }
  changes.sort((a, b) => a.line - b.line);
  const after = checkFile(output, filePath, options);
  return { locale: p.locale, output, applied: changes.length, changes, remaining: after.issues };
}
