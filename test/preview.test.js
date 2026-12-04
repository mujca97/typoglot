import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixFile, lineDiff, inlineDiff } from '../skills/microtypo/engine/index.js';

const CLI = new URL('../skills/microtypo/scripts/microtypo.js', import.meta.url).pathname;

function run(args, cwd) {
  try {
    return { code: 0, out: execFileSync('node', [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } }) };
  } catch (e) {
    return { code: e.status, out: e.stdout };
  }
}

function project(files) {
  const dir = mkdtempSync(join(tmpdir(), 'microtypo-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

test('fixFile lists each change with its rule and original line', () => {
  const src = '{\n  "a": "ok",\n  "b": "3-5 Tage..."\n}\n';
  const r = fixFile(src, 'locales/de.json');
  assert.equal(r.applied, r.changes.length);
  assert.deepEqual(r.changes.map((c) => `${c.line}:${c.rule}`).sort(), ['3:ellipsis', '3:number-range']);
  for (const c of r.changes) assert.ok(c.message && c.found != null && c.replacement != null);
});

test('lineDiff pairs edited lines and groups neighbours', () => {
  const hunks = lineDiff('a\nb\nc\nd\ne', 'a\nB\nC\nd\nE');
  assert.equal(hunks.length, 2);
  assert.deepEqual(hunks[0].lines.map((l) => [l.old.n, l.old.text, l.new.text]), [[2, 'b', 'B'], [3, 'c', 'C']]);
  assert.equal(hunks[1].line, 5);
  assert.deepEqual(lineDiff('same', 'same'), []);
});

test('inlineDiff finds an invisible change', () => {
  const parts = inlineDiff('9. Dezember', '9. Dezember');
  assert.deepEqual(parts, [
    { type: 'same', text: '9.' },
    { type: 'del', text: ' ' },
    { type: 'add', text: ' ' },
    { type: 'same', text: 'Dezember' },
  ]);
});

test('fix --diff previews without writing, names invisible characters and rules', () => {
  const src = '{ "date": "am 9. Dezember", "range": "3-5 Tage" }\n';
  const dir = project({ 'locales/de/common.json': src });
  const { code, out } = run(['fix', '--diff', '.'], dir);
  assert.equal(code, 1, 'exit 1 when there is something to fix');
  assert.equal(readFileSync(join(dir, 'locales/de/common.json'), 'utf8'), src, 'nothing written');
  assert.match(out, /locales\/de\/common\.json {2}de-DE {2}2 changes/);
  assert.match(out, /- .*am 9\.\[-␣-\]Dezember/);
  assert.match(out, /\+ .*am 9\.\{\+⟨nbsp⟩\+\}Dezember/);
  assert.match(out, /3\{\+–\+\}5/);
  assert.match(out, /no-break-space/);
  assert.match(out, /number-range/);
  assert.match(out, /nothing was written/);
});

test('fix --dry-run is the same, and exits 0 when there is nothing to fix', () => {
  const dir = project({ 'locales/de/common.json': '{ "a": "Alles gut" }\n' });
  const { code, out } = run(['fix', '--dry-run', '.'], dir);
  assert.equal(code, 0);
  assert.match(out, /Nothing to fix/);
});

test('fix --diff --json gives changes and hunks per file', () => {
  const dir = project({ 'locales/fr/app.json': '{ "t": "Merci!" }\n' });
  const { out } = run(['fix', '--diff', '--json', '.'], dir);
  const j = JSON.parse(out);
  assert.equal(j.dryRun, true);
  assert.equal(j.files[0].file, join('locales', 'fr', 'app.json'));
  assert.equal(j.files[0].locale, 'fr-FR');
  assert.equal(j.files[0].changes[0].rule, 'fr-punctuation-space');
  assert.equal(j.files[0].hunks[0].lines[0].new.text, '{ "t": "Merci !" }');
});

test('--diff only goes with fix', () => {
  const dir = project({ 'a.txt': '' });
  assert.equal(run(['check', '--diff', '.'], dir).code, 2);
});

test('the summary names files skipped for an unsupported or missing locale', () => {
  const dir = project({
    'locales/ja/common.json': '{ "a": "こんにちは" }\n',
    'notes.json': '{ "a": "hello" }\n',
    'locales/de/common.json': '{ "a": "Hallo" }\n',
  });
  const { out } = run(['check', '.'], dir);
  assert.match(out, /locales\/ja\/common\.json: not checked, locale "ja" is not supported yet/);
  assert.match(out, /Not checked, no locale found: notes\.json\./);
  assert.doesNotMatch(run(['check', '--quiet', '.'], dir).out, /no locale found/);
});

function gitRepo(files) {
  const dir = project(files);
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, stdio: 'pipe' });
  g('init', '-q', '-b', 'main');
  g('add', '-A');
  g('commit', '-q', '-m', 'old');
  return { dir, g };
}

test('check --since reports only issues on lines changed since the ref', () => {
  const { dir, g } = gitRepo({
    'locales/de/common.json': '{\n  "old": "3-5 Tage",\n  "keep": "Hallo"\n}\n',
    'locales/fr/common.json': '{ "old": "Merci!" }\n',
  });
  g('switch', '-q', '-c', 'feature');
  writeFileSync(join(dir, 'locales/de/common.json'), '{\n  "old": "3-5 Tage",\n  "keep": "Hallo",\n  "new": "Er sagte \\"Hallo\\""\n}\n');
  g('commit', '-qam', 'new');
  writeFileSync(join(dir, 'locales/de/extra.json'), '{ "a": "Preis: EUR 5" }\n'); // untracked, counts whole

  const all = run(['check', '.'], dir);
  assert.match(all.out, /number-range/);
  assert.match(all.out, /locales\/fr/);

  const { code, out } = run(['check', '--since', 'main', '.'], dir);
  assert.equal(code, 1);
  assert.doesNotMatch(out, /number-range/, 'old issue on an unchanged line');
  assert.doesNotMatch(out, /locales\/fr/, 'unchanged file');
  assert.match(out, /common\.json:4:.*quot/);
  assert.match(out, /extra\.json:1:/);
  assert.match(out, /changed since main/);

  const j = JSON.parse(run(['check', '--since', 'main', '--json', '.'], dir).out);
  assert.equal(j.since, 'main');
  assert.match(j.base, /^[0-9a-f]{40}$/);
});

test('check --since is clean when the changes are clean, and uses the branch point', () => {
  const { dir, g } = gitRepo({ 'locales/de/common.json': '{ "a": "3-5 Tage" }\n' });
  g('switch', '-q', '-c', 'feature');
  writeFileSync(join(dir, 'locales/de/more.json'), '{ "b": "Alles gut" }\n');
  g('add', '-A');
  g('commit', '-qm', 'clean change');
  // main moves on with a new issue: not this branch's doing.
  g('switch', '-q', 'main');
  writeFileSync(join(dir, 'locales/de/main.json'), '{ "c": "1-2 Tage" }\n');
  g('add', '-A');
  g('commit', '-qm', 'main');
  g('switch', '-q', 'feature');
  assert.equal(run(['check', '--since', 'main', '.'], dir).code, 0);
});

test('--since fails clearly on a missing ref, outside git, or with fix', () => {
  const { dir } = gitRepo({ 'locales/de/a.json': '{}\n' });
  const bad = run(['check', '--since', 'origin/nope', '.'], dir);
  assert.equal(bad.code, 2);
  assert.equal(run(['fix', '--since', 'main', '.'], dir).code, 2);
  assert.equal(run(['check', '--since'], dir).code, 2);
  assert.equal(run(['check', '--since', 'main', '.'], project({ 'a.json': '{}' })).code, 2);
});
