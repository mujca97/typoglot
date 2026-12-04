import { getLocale, resolveQuoteStyle } from './locales.js';
import { protectedRanges } from './protect.js';
import { RULES, rulesFor } from './rules/index.js';
import { scanMarks, styleVotes, pickStyle } from './rules/quotes.js';

const SEVERITY_RANK = { error: 0, warning: 1, info: 2 };

/**
 * @typedef {object} Issue
 * @property {string} rule      rule id
 * @property {string} category  punctuation | spacing | numbers | styles
 * @property {'error'|'warning'|'info'} severity
 * @property {number} start     offset in the checked text
 * @property {number} end
 * @property {string} found     the text at [start, end)
 * @property {string|null} replacement
 * @property {boolean} fixable
 * @property {string} message
 */

function inProtected(ranges, start, end) {
  for (const [s, e] of ranges) {
    if (s >= Math.max(end, start + 1)) return false;
    if (start === end ? start > s && start < e : start < e && end > s) return true;
  }
  return false;
}

/**
 * Check a piece of human-readable text.
 * @param {string} text
 * @param {string} localeId  de-DE | de-CH | en-US | en-GB | fr-FR (or "de", "fr_FR" …)
 * @param {{ disable?: string[], only?: string[], quotes?: string|Record<string,string> }} [options]
 *   quotes: the quote style to use, e.g. "«»", or a map per locale { "it-IT": "“”" }. Without it,
 *   the style used most in the text wins, and the locale default breaks a tie.
 * @returns {Issue[]}
 */
export function check(text, localeId, options = {}) {
  const locale = getLocale(localeId);
  const protect = protectedRanges(text);
  const ctx = { locale, protect, quotes: configuredQuotes(locale, options.quotes) };
  const issues = [];
  for (const rule of rulesFor(locale.id)) {
    if (options.disable?.includes(rule.id)) continue;
    if (options.only && !options.only.includes(rule.id)) continue;
    for (const hit of rule.find(text, ctx)) {
      if (inProtected(protect, hit.start, hit.end)) continue;
      if (hit.replacement === text.slice(hit.start, hit.end)) continue;
      issues.push({
        rule: rule.id,
        category: rule.category,
        severity: hit.severity || rule.severity,
        start: hit.start,
        end: hit.end,
        found: text.slice(hit.start, hit.end),
        replacement: hit.replacement ?? null,
        fixable: (hit.fixable ?? rule.fixable) && hit.replacement != null,
        message: hit.message,
      });
    }
  }
  return dedupe(issues);
}

/** The quote style set for this locale in options.quotes (a key, an alias, or a per-locale map), or null. */
export function configuredQuotes(locale, quotes) {
  if (!quotes) return null;
  const style = typeof quotes === 'string' ? quotes : quotes[locale.id] ?? quotes[locale.lang];
  return style ? resolveQuoteStyle(locale, style) : null;
}

/**
 * The quote style for several texts that belong together (all strings of one file), so they
 * are checked as one: the configured style, or the one used most across them.
 */
export function preferredQuotes(texts, localeId, options = {}) {
  const locale = getLocale(localeId);
  const configured = configuredQuotes(locale, options.quotes);
  if (configured) return configured;
  const votes = {};
  for (const text of texts) {
    const { marks } = scanMarks(text, { locale, protect: protectedRanges(text) });
    for (const [k, n] of Object.entries(styleVotes(marks, locale))) votes[k] = (votes[k] || 0) + n;
  }
  return pickStyle(locale, votes).key;
}

/** Same span reported by two rules: keep the one from the earlier rule. */
function dedupe(issues) {
  const order = new Map(RULES.map((r, i) => [r.id, i]));
  issues.sort((a, b) => a.start - b.start || a.end - b.end || order.get(a.rule) - order.get(b.rule));
  const out = [];
  for (const i of issues) {
    const prev = out[out.length - 1];
    if (prev && prev.start === i.start && prev.end === i.end) continue;
    out.push(i);
  }
  return out;
}

function conflicts(a, b) {
  if (a.start === a.end || b.start === b.end) {
    // Insertions conflict with anything covering the same point.
    const p = a.start === a.end ? a : b;
    const q = p === a ? b : a;
    return q.start === q.end ? p.start === q.start : p.start > q.start && p.start < q.end;
  }
  return a.start < b.end && b.start < a.end;
}

/** Apply non-overlapping fixes once. Returns { text, applied }. */
function applyOnce(text, issues) {
  const order = new Map(RULES.map((r, i) => [r.id, i]));
  const candidates = issues
    .filter((i) => i.fixable)
    .sort((a, b) => order.get(a.rule) - order.get(b.rule) || a.start - b.start);
  const chosen = [];
  for (const c of candidates) if (!chosen.some((x) => conflicts(x, c))) chosen.push(c);
  chosen.sort((a, b) => b.start - a.start || b.end - a.end);
  let out = text;
  for (const c of chosen) out = out.slice(0, c.start) + c.replacement + out.slice(c.end);
  return { text: out, applied: chosen.reverse() };
}

/**
 * Fix everything that can be fixed safely. Rules can unlock each other (a straight quote becomes
 * a guillemet, which then needs a space), so this runs until nothing changes.
 * @returns {{ text: string, applied: Issue[], remaining: Issue[] }}
 */
export function fix(text, localeId, options = {}) {
  let current = text;
  const applied = [];
  for (let pass = 0; pass < 8; pass++) {
    const issues = check(current, localeId, options);
    const { text: next, applied: done } = applyOnce(current, issues);
    if (!done.length || next === current) break;
    applied.push(...done);
    current = next;
  }
  const remaining = check(current, localeId, options);
  return { text: current, applied, remaining };
}

export function sortBySeverity(issues) {
  return [...issues].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.start - b.start);
}
