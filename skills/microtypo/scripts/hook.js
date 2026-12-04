#!/usr/bin/env node
// Claude Code PostToolUse hook: after Claude writes or edits a file, check its microtypography.
// Exit 2 with a report on stderr makes Claude see the problems and fix them right away.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { checkFile } from '../engine/index.js';
import { visible } from '../engine/chars.js';

const MAX = 15;

function readStdin() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return null;
  }
}

function findConfig(start) {
  let dir = resolve(start);
  for (;;) {
    const f = join(dir, '.microtypo.json');
    if (existsSync(f)) {
      try {
        return JSON.parse(readFileSync(f, 'utf8'));
      } catch {
        return {};
      }
    }
    const up = dirname(dir);
    if (up === dir) return {};
    dir = up;
  }
}

const input = readStdin();
const file = input?.tool_input?.file_path || input?.tool_input?.notebook_path;
if (!file || !existsSync(file)) process.exit(0);

const config = findConfig(dirname(file));
if (config.hook === false) process.exit(0);

let source;
try {
  source = readFileSync(file, 'utf8');
} catch {
  process.exit(0);
}

const options = { code: config.code !== false, disable: config.disable, quotes: config.quotes };
let result;
try {
  result = checkFile(source, file, options);
  if (!result.locale && config.locale) result = checkFile(source, file, { ...options, locale: config.locale });
} catch (e) {
  // A bad .microtypo.json (e.g. a quote style the language doesn't use): say so once, don't block.
  process.stderr.write(`microtypo: ${e.message}\n`);
  process.exit(0);
}

const issues = result.issues.filter((i) => i.severity !== 'info');
if (!issues.length) process.exit(0);

const rel = relative(input.cwd || process.cwd(), file) || file;
const script = relative(input.cwd || process.cwd(), join(dirname(new URL(import.meta.url).pathname), 'microtypo.js'));
const lines = issues.slice(0, MAX).map((i) => {
  const change = i.replacement != null ? ` ${visible(i.found)} → ${visible(i.replacement)}` : '';
  return `  ${rel}:${i.line}:${i.column} [${i.rule}] ${i.message}${change}`;
});
const more = issues.length > MAX ? `\n  …and ${issues.length - MAX} more.` : '';
const fixable = issues.filter((i) => i.fixable).length;
const hint = fixable
  ? `\n${fixable} can be fixed automatically: node "${script}" fix "${rel}"${result.locale ? '' : ' --locale <id>'}`
  : '';
process.stderr.write(`microtypo found ${issues.length} issue${issues.length === 1 ? '' : 's'}${result.locale ? ` (${result.locale})` : ''}:\n${lines.join('\n')}${more}${hint}\nFix them unless they are intentional (then mention why).\n`);
process.exit(2);
