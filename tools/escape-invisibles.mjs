// Replace literal invisible space characters in source files with \u escapes.
import { readFileSync, writeFileSync } from 'node:fs';
const map = { ' ': '\\u00A0', ' ': '\\u202F', ' ': '\\u2009', '​': '\\u200B' };
for (const file of process.argv.slice(2)) {
  const src = readFileSync(file, 'utf8');
  const out = src.replace(/[   ​]/g, (c) => map[c]);
  if (out !== src) { writeFileSync(file, out); console.log('escaped', file); }
}
