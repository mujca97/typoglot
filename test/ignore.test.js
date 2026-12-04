import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkFile, fixFile } from '../skills/microtypo/engine/index.js';
import { isIgnored } from '../skills/microtypo/engine/config.js';

const CLI = new URL('../skills/microtypo/scripts/microtypo.js', import.meta.url).pathname;
const HOOK = new URL('../skills/microtypo/scripts/hook.js', import.meta.url).pathname;

function project(files) {
  const dir = mkdtempSync(join(tmpdir(), 'microtypo-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

function run(args, cwd) {
  try {
    return { code: 0, out: execFileSync('node', [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } }) };
  } catch (e) {
    return { code: e.status, out: e.stdout + e.stderr };
  }
}

test('ignore patterns work like .gitignore', () => {
  const root = '/p';
  const ignored = (patterns, file) => isIgnored(join(root, file), { ignore: patterns }, root);
  assert.ok(ignored(['test/'], 'test/fixtures/de.json'));
  assert.ok(ignored(['test'], 'test/a.json'));
  assert.ok(!ignored(['test/'], 'src/test.json'));
  assert.ok(ignored(['fixtures'], 'a/b/fixtures/de.json'), 'no slash: any depth');
  assert.ok(!ignored(['a/fixtures'], 'x/a/fixtures/de.json'), 'with a slash: from the config folder');
  assert.ok(ignored(['*.min.json'], 'locales/de/app.min.json'));
  assert.ok(!ignored(['*.min.json'], 'locales/de/app.json'));
  assert.ok(ignored(['locales/*/legacy.json'], 'locales/de/legacy.json'));
  assert.ok(!ignored(['locales/*/legacy.json'], 'locales/de/x/legacy.json'));
  assert.ok(ignored(['locales/**/legacy.json'], 'locales/de/x/legacy.json'));
  assert.ok(ignored(['./vendor/'], 'vendor/x.json'));
  assert.ok(!ignored([], 'test/a.json'));
  assert.ok(!isIgnored('/elsewhere/test/a.json', { ignore: ['test/'] }, root), 'outside the config folder');
});

test('microtypo-ignore-line and -next-line hide issues and keep fix away', () => {
  const src = [
    '<html lang="de"><body>',
    '<!-- microtypo-ignore-next-line: example -->',
    '<p>3-5 Tage</p>',
    '<p>4-6 Wochen</p> <!-- microtypo-ignore-line -->',
    '<p>1-2 Tage</p>',
    '</body></html>',
  ].join('\n');
  const { issues } = checkFile(src, 'page.html');
  assert.deepEqual(issues.map((i) => i.line), [5]);
  const r = fixFile(src, 'page.html');
  assert.match(r.output, /3-5 Tage/);
  assert.match(r.output, /4-6 Wochen/);
  assert.match(r.output, /1–2 Tage/);
  assert.equal(r.applied, 1);
});

test('the CLI skips files matched by "ignore" in .microtypo.json', () => {
  const dir = project({
    '.microtypo.json': JSON.stringify({ ignore: ['test/'] }),
    'test/locales/de/a.json': '{ "a": "3-5 Tage" }\n',
    'locales/de/b.json': '{ "b": "3-5 Tage" }\n',
  });
  const out = run(['check', '.'], dir).out;
  assert.match(out, /locales\/de\/b\.json/);
  assert.doesNotMatch(out, /test\/locales/);
  run(['fix', '.'], dir);
  assert.match(readFileSync(join(dir, 'test/locales/de/a.json'), 'utf8'), /3-5/, 'fix leaves ignored files alone');
});

test('a broken .microtypo.json is reported, not a crash', () => {
  const dir = project({ '.microtypo.json': '{ nope', 'locales/de/a.json': '{}' });
  const r = run(['check', '.'], dir);
  assert.equal(r.code, 2);
  assert.match(r.out, /not valid JSON/);
});

test('the hook stays quiet on ignored files', () => {
  const dir = project({
    '.microtypo.json': JSON.stringify({ ignore: ['fixtures'] }),
    'fixtures/locales/de/a.json': '{ "a": "3-5 Tage" }\n',
    'locales/de/b.json': '{ "b": "3-5 Tage" }\n',
  });
  const hook = (file) => spawnSync('node', [HOOK], { input: JSON.stringify({ cwd: dir, tool_input: { file_path: join(dir, file) } }), encoding: 'utf8' });
  assert.equal(hook('fixtures/locales/de/a.json').status, 0);
  assert.equal(hook('locales/de/b.json').status, 2);
});
