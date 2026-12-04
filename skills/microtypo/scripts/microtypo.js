#!/usr/bin/env node
// microtypo — check and fix microtypography in websites and apps.
import { readFileSync, writeFileSync, statSync, readdirSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { checkFile, fixFile, check, fix, lineDiff, inlineDiff } from '../engine/index.js';
import { LOCALE_IDS, resolveLocale, getLocale, resolveQuoteStyle } from '../engine/locales.js';
import { visible } from '../engine/chars.js';
import { findConfig as locateConfig, isIgnored } from '../engine/config.js';

function loadConfig(start) {
  try {
    return locateConfig(start);
  } catch (e) {
    console.error(`microtypo: ${e.message}`);
    process.exit(2);
  }
}

const HELP = `microtypo — microtypography for websites and apps

Usage
  microtypo check [paths…]      report issues (exit 1 if any error or warning)
  microtypo fix [paths…]        fix what is safe to fix, report the rest
  microtypo fix --diff [paths…] preview the fixes as a diff, write nothing (exit 1 if any)
  microtypo check --since <ref> only report issues on lines changed since a git ref, for CI
  microtypo text "<text>"       check a string (use with --locale)

Options
  --locale <id>     ${LOCALE_IDS.join(', ')} (default: from the file path, <html lang>, or .microtypo.json)
  --quotes <style>  quote style to enforce, e.g. "«»" or "“”" (default: .microtypo.json, else the style
                    used most in each file, else the language default)
  --json            machine-readable output
  --no-code         skip code checks (hardcoded prices, dates, toFixed …)
  --quiet           only print files with issues
  --min <level>     lowest severity to report: error | warning | info (default: warning)
  --diff            with fix: show what would change and why, without writing (alias: --dry-run)
  --since <ref>     with check: only lines added or changed since where this branch left <ref>
                    (e.g. origin/main), including uncommitted and untracked files

Locales are read from paths like locales/de/…, de-CH.json, fr.lproj/, values-en-rGB/, app_de.arb.
A .microtypo.json with { "locale": "de-DE" } sets the default for files without one, and
{ "quotes": { "it-IT": "“”", "es-ES": "«»" } } picks the quote style per language.
{ "ignore": ["test/fixtures/"] } leaves files out (.gitignore patterns). A comment with
microtypo-ignore-line, or microtypo-ignore-next-line on the line before, leaves one line out.

In a diff, changed characters are highlighted and invisible ones are named:
␣ space, ⟨nbsp⟩ no-break space, ⟨thin-nbsp⟩ narrow no-break space, ⟨thin⟩ thin space, ⇥ tab.`;

const SEV = { error: 0, warning: 1, info: 2 };
const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.nuxt', '.svelte-kit', 'out', 'coverage', 'Pods', 'DerivedData', '.dart_tool', 'vendor', '.turbo', '.vercel']);

function parseArgs(argv) {
  const args = { _: [], json: false, code: true, quiet: false, min: 'warning' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') args.json = true;
    else if (a === '--no-code') args.code = false;
    else if (a === '--quiet') args.quiet = true;
    else if (a === '--diff' || a === '--dry-run') args.diff = true;
    else if (a === '--since') args.since = argv[++i] ?? '';
    else if (a === '--locale') args.locale = argv[++i];
    else if (a === '--min') args.min = argv[++i];
    else if (a === '--quotes') args.quotes = argv[++i];
    else if (a === '-h' || a === '--help') args.help = true;
    else args._.push(a);
  }
  return args;
}

/** Fail early, with a readable message, on a quote style a locale doesn't use. */
function validateQuotes(quotes, locales) {
  if (!quotes) return;
  try {
    if (typeof quotes === 'string') {
      for (const id of locales) resolveQuoteStyle(getLocale(id), quotes);
    } else {
      for (const [id, style] of Object.entries(quotes)) {
        const locale = resolveLocale(id);
        if (!locale) throw new Error(`"${id}" in "quotes" is not a supported locale: ${LOCALE_IDS.join(', ')}`);
        resolveQuoteStyle(getLocale(locale), style);
      }
    }
  } catch (e) {
    console.error(`microtypo: ${e.message}`);
    process.exit(2);
  }
}

function* walk(p) {
  const st = statSync(p);
  if (st.isFile()) {
    yield p;
    return;
  }
  for (const name of readdirSync(p)) {
    if (IGNORE_DIRS.has(name) || name.startsWith('.')) continue;
    yield* walk(join(p, name));
  }
}

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const sevLabel = { error: c(31, 'error  '), warning: c(33, 'warning'), info: c(36, 'info   ') };

function printIssue(file, i) {
  const loc = c(2, `${file}:${i.line}:${i.column}`);
  const change = i.replacement != null ? `  ${c(31, visible(i.found))} → ${c(32, visible(i.replacement))}` : `  ${c(2, visible(i.found).slice(0, 60))}`;
  console.log(`${loc}  ${sevLabel[i.severity]}  ${i.message}${change}  ${c(2, i.rule)}`);
}

/** Make every character of a changed span readable, including plain spaces. */
const shown = (text) => visible(text).replace(/ /g, '␣').replace(/\t/g, '⇥');

function diffLine(sign, parts, keep) {
  const mark = keep === 'del' ? (t) => (color ? c('1;41;97', shown(t)) : `[-${shown(t)}-]`) : (t) => (color ? c('1;42;97', shown(t)) : `{+${shown(t)}+}`);
  const body = parts.filter((p) => p.type === 'same' || p.type === keep).map((p) => (p.type === 'same' ? p.text : mark(p.text))).join('');
  return c(keep === 'del' ? 31 : 32, sign) + ' ' + body;
}

/** Print what fix would change in one file: each edited line before and after, then the rules behind it. */
function printDiff(file, locale, source, output, changes) {
  const n = changes.length;
  console.log(`\n${c(1, file)}  ${c(36, locale)}  ${c(2, `${n} change${n === 1 ? '' : 's'}`)}`);
  for (const hunk of lineDiff(source, output)) {
    const first = hunk.lines[0].old?.n ?? hunk.lines[0].new.n;
    const lastRow = hunk.lines[hunk.lines.length - 1];
    const last = lastRow.old?.n ?? lastRow.new.n;
    const width = String(last).length + 2;
    for (const row of hunk.lines) {
      const parts = inlineDiff(row.old?.text ?? '', row.new?.text ?? '');
      const num = String(row.old?.n ?? row.new.n).padStart(width);
      if (row.old) console.log(`${c(2, num)} ${diffLine('-', parts, 'del')}`);
      if (row.new) console.log(`${' '.repeat(width)} ${diffLine('+', parts, 'add')}`);
    }
    const why = new Map();
    for (const ch of changes.filter((x) => x.line >= first && x.line <= last)) {
      const key = `${ch.rule}\0${ch.message}`;
      why.set(key, (why.get(key) ?? 0) + 1);
    }
    for (const [key, count] of why) {
      const [rule, message] = key.split('\0');
      console.log(`${' '.repeat(width + 3)}${c(2, `${rule}${count > 1 ? ` ×${count}` : ''}  ${message}`)}`);
    }
  }
}

/** Say which files went unchecked for want of a locale, so a missing language is never silent. */
function printSkipped(results, quiet) {
  const unsupported = results.filter((r) => r.skipped?.startsWith('locale "'));
  const noLocale = results.filter((r) => r.skipped?.startsWith('no locale'));
  for (const r of unsupported) console.log(c(33, `${r.file}: not checked, ${r.skipped}`));
  if (noLocale.length && !quiet) {
    const names = noLocale.slice(0, 3).map((r) => r.file).join(', ');
    const more = noLocale.length > 3 ? ` and ${noLocale.length - 3} more` : '';
    console.log(c(2, `Not checked, no locale found: ${names}${more}. Use --locale, or "locale" in .microtypo.json.`));
  }
}

const git = (args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });

/**
 * Lines added or changed since the point where HEAD left `ref`, as Map(absolute path → Set(line)).
 * Compares that point with the working tree, so uncommitted edits count; untracked files count whole.
 */
function changedLines(ref) {
  let root;
  try {
    root = git(['rev-parse', '--show-toplevel']).trim();
  } catch {
    throw new Error('--since needs a git repository.');
  }
  let base;
  try {
    git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
    base = git(['merge-base', ref, 'HEAD']).trim();
  } catch {
    throw new Error(`--since: can't find "${ref}" in this repository's history. In CI, fetch it first (actions/checkout with fetch-depth: 0, or git fetch origin main).`);
  }
  const changed = new Map();
  let lines = null;
  for (const row of git(['-c', 'core.quotePath=false', 'diff', '-U0', '--no-color', '--no-ext-diff', '--no-renames', base]).split('\n')) {
    if (row.startsWith('+++ ')) {
      const path = row.slice(4);
      lines = path === '/dev/null' ? null : new Set();
      if (lines) changed.set(resolve(root, path.replace(/^b\//, '')), lines);
    } else if (lines && row.startsWith('@@')) {
      const m = /\+(\d+)(?:,(\d+))?/.exec(row);
      const start = Number(m[1]);
      const count = m[2] == null ? 1 : Number(m[2]);
      for (let n = start; n < start + count; n++) lines.add(n);
    }
  }
  for (const path of git(['-c', 'core.quotePath=false', 'ls-files', '--others', '--exclude-standard', '--full-name']).split('\n')) {
    if (path) changed.set(resolve(root, path), 'all');
  }
  return { base, changed };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const [cmd, ...rest] = args._;
  if (args.help || !cmd) {
    console.log(HELP);
    process.exit(cmd || args.help ? 0 : 2);
  }

  if (cmd === 'text') {
    const locale = resolveLocale(args.locale);
    if (!locale) {
      console.error(`Give a supported --locale: ${LOCALE_IDS.join(', ')}`);
      process.exit(2);
    }
    const input = rest.join(' ');
    const quotes = args.quotes ?? loadConfig(process.cwd()).config.quotes;
    validateQuotes(args.quotes, [locale]);
    validateQuotes(typeof quotes === 'object' ? quotes : null, []);
    const opts = { quotes };
    const r = fix(input, locale, opts);
    if (args.json) console.log(JSON.stringify({ locale, input, output: r.text, issues: check(input, locale, opts) }, null, 2));
    else {
      console.log(r.text);
      for (const i of check(input, locale, opts)) console.log(c(2, `  ${i.severity}: ${i.message}  ${visible(i.found)} → ${visible(i.replacement ?? '')}`));
    }
    return;
  }

  if (cmd !== 'check' && cmd !== 'fix') {
    console.error(`Unknown command "${cmd}".\n\n${HELP}`);
    process.exit(2);
  }

  const paths = rest.length ? rest : ['.'];
  const { config, dir: configDir } = loadConfig(process.cwd());
  const quotes = args.quotes ?? config.quotes;
  if (typeof quotes === 'object') validateQuotes(quotes, []);
  const min = SEV[args.min] ?? 1;
  const results = [];
  let errors = 0;
  let warnings = 0;
  let fixed = 0;
  let changedFiles = 0;
  const diffs = [];
  let since = null;
  if (args.since != null) {
    if (cmd !== 'check' || !args.since) {
      console.error('--since works with check: microtypo check --since <ref> [paths…]');
      process.exit(2);
    }
    try {
      since = changedLines(args.since);
    } catch (e) {
      console.error(`microtypo: ${e.message}`);
      process.exit(2);
    }
  }
  if (args.diff && cmd !== 'fix') {
    console.error('--diff works with fix: microtypo fix --diff [paths…]');
    process.exit(2);
  }

  for (const root of paths) {
    if (!existsSync(root)) {
      console.error(`Not found: ${root}`);
      process.exitCode = 2;
      continue;
    }
    for (const file of walk(root)) {
      if (isIgnored(file, config, configDir)) continue;
      const touched = since?.changed.get(resolve(file));
      if (since && !touched) continue;
      let source;
      try {
        source = readFileSync(file, 'utf8');
      } catch {
        continue;
      }
      const rel = relative(process.cwd(), file) || file;
      const options = { locale: args.locale, code: args.code, disable: config.disable, quotes };
      // Default locale from config only when the path doesn't name one.
      const probe = checkFile(source, file, { ...options, locale: args.locale });
      if (!args.locale && !probe.locale && config.locale) options.locale = config.locale;

      let issues;
      let skipped;
      let locale;
      if (cmd === 'fix') {
        const r = fixFile(source, file, options);
        if (r.output !== source) {
          if (args.diff) {
            changedFiles++;
            if (args.json) diffs.push({ file: rel, locale: r.locale, changes: r.changes, hunks: lineDiff(source, r.output) });
            else printDiff(rel, r.locale, source, r.output, r.changes);
          } else writeFileSync(file, r.output);
        }
        fixed += r.applied;
        issues = r.remaining;
        skipped = r.skipped;
        locale = r.locale;
      } else {
        const r = options.locale === args.locale ? probe : checkFile(source, file, options);
        issues = r.issues;
        skipped = r.skipped;
        locale = r.locale;
      }
      if (skipped === 'not a text, translation or source file') continue;
      issues = issues.filter((i) => SEV[i.severity] <= min);
      if (touched && touched !== 'all') issues = issues.filter((i) => touched.has(i.line));
      errors += issues.filter((i) => i.severity === 'error').length;
      warnings += issues.filter((i) => i.severity === 'warning').length;
      results.push({ file: rel, locale, skipped, issues });
      if (!args.json) {
        if (skipped && !issues.length) {
          if (!args.quiet && !skipped.includes("locale") && explicitlyNamed(file, paths)) console.log(c(2, `${rel}: skipped, ${skipped}`));
          continue;
        }
        if (!args.diff) for (const i of issues) printIssue(rel, i);
      }
    }
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (args.json && args.diff) {
    console.log(JSON.stringify({ dryRun: true, changes: fixed, files: diffs, remaining: { errors, warnings }, skipped: results.filter((r) => r.skipped) }, null, 2));
  } else if (args.json) {
    const extra = since ? { since: args.since, base: since.base } : {};
    console.log(JSON.stringify({ errors, warnings, fixed, ...extra, files: results.filter((r) => r.issues.length || r.skipped) }, null, 2));
  } else if (args.diff) {
    const left = errors + warnings;
    console.log(c(1, `\n${fixed ? `${plural(fixed, 'change')} in ${plural(changedFiles, 'file')} would be made` : 'Nothing to fix'}, nothing was written.`));
    if (left) console.log(c(2, `${plural(left, 'issue')} need a person after that: run microtypo check to see them.`));
    if (fixed) console.log(c(2, 'Run the same command without --diff to apply.'));
    printSkipped(results, args.quiet);
  } else {
    const checked = results.filter((r) => !r.skipped || r.issues.length).length;
    const summary = cmd === 'fix' ? `${fixed} fixed, ` : '';
    const scope = since ? ` changed since ${args.since}` : '';
    console.log(c(1, `\n${summary}${errors} errors, ${warnings} warnings in ${checked} file${checked === 1 ? '' : 's'}${scope}`));
    printSkipped(results, args.quiet);
  }
  if (errors + warnings > 0 && cmd === 'check') process.exitCode = 1;
  if (args.diff && fixed > 0) process.exitCode = 1;
}

function explicitlyNamed(file, paths) {
  return paths.some((p) => resolve(p) === resolve(file));
}

main();
