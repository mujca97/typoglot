// .microtypo.json: found by walking up from a folder, shared by the CLI and the hook.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

/**
 * The nearest .microtypo.json at or above `start`.
 * @returns {{ config: object, dir: string|null }} dir is the folder the file is in.
 * Throws on a file that isn't valid JSON, naming it.
 */
export function findConfig(start) {
  let dir = resolve(start);
  for (;;) {
    const f = join(dir, '.microtypo.json');
    if (existsSync(f)) {
      try {
        return { config: JSON.parse(readFileSync(f, 'utf8')), dir };
      } catch (e) {
        throw new Error(`${f} is not valid JSON: ${e.message}`);
      }
    }
    const up = dirname(dir);
    if (up === dir) return { config: {}, dir: null };
    dir = up;
  }
}

/**
 * One "ignore" pattern as a RegExp over a /-separated path relative to the config file.
 * Like .gitignore: `*` stays within a folder, `**` crosses folders, a pattern matches the folder
 * and everything in it, and a pattern without a slash matches at any depth.
 */
function patternToRegExp(pattern) {
  let p = pattern.trim().replace(/^\.\//, '');
  const anchored = p.replace(/\/$/, '').includes('/');
  p = p.replace(/^\//, '').replace(/\/$/, '');
  const body = p
    .split(/(\*\*\/?|\*|\?)/)
    .map((part) => {
      if (part === '**/' ) return '(?:.*/)?';
      if (part === '**') return '.*';
      if (part === '*') return '[^/]*';
      if (part === '?') return '[^/]';
      return part.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    })
    .join('');
  return new RegExp(`${anchored ? '^' : '(?:^|/)'}${body}(?:/.*)?$`);
}

/** Whether `file` is left out by the config's "ignore" list. */
export function isIgnored(file, config, dir) {
  const patterns = config?.ignore;
  if (!dir || !Array.isArray(patterns) || !patterns.length) return false;
  const rel = relative(dir, resolve(file)).split(sep).join('/');
  if (rel.startsWith('../')) return false;
  return patterns.some((p) => typeof p === 'string' && p.trim() && patternToRegExp(p).test(rel));
}
