import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFile, fixFile, detectLocaleFromPath } from '../skills/typoglot/engine/index.js';

test('locale detection from common i18n paths', () => {
  const cases = {
    'src/locales/de/common.json': 'de-DE',
    'messages/de-CH.json': 'de-CH',
    'ios/App/fr.lproj/Localizable.strings': 'fr-FR',
    'app/src/main/res/values-de-rCH/strings.xml': 'de-CH',
    'app/src/main/res/values-en-rGB/strings.xml': 'en-GB',
    'lib/l10n/app_en.arb': 'en-US',
    'locale/fr_FR/LC_MESSAGES/messages.po': 'fr-FR',
    'content/about.de.md': 'de-DE',
    'config/locales/en-GB.yml': 'en-GB',
    'src/locales/es/common.json': 'es-ES',
    'res/values-es/strings.xml': 'es-ES',
    'ios/it.lproj/Localizable.strings': 'it-IT',
    'src/locales/hr/common.json': 'hr-HR',
    'res/values-hr/strings.xml': 'hr-HR',
    'messages/sl-SI.json': 'sl-SI',
    'lib/l10n/app_sl.arb': 'sl-SI',
  };
  for (const [path, want] of Object.entries(cases)) assert.equal(detectLocaleFromPath(path)?.locale, want, path);
  assert.equal(detectLocaleFromPath('locales/de-AT.json').locale, null); // found, but not supported
  assert.equal(detectLocaleFromPath('locales/es-MX.json').locale, null);
  assert.equal(detectLocaleFromPath('src/ui/js/app.json'), null);
});

test('JSON: fixes values, never keys, stays valid', () => {
  const src = '{\n  "say \\"hi\\"": "Er sagte \\"Hallo\\" - danke...",\n  "n": 3\n}\n';
  const r = fixFile(src, 'locales/de.json');
  const parsed = JSON.parse(r.output);
  assert.deepEqual(Object.keys(parsed), ['say "hi"', 'n']);
  assert.equal(parsed['say "hi"'], 'Er sagte „Hallo“ – danke…');
});

test('JSON: reports line and column of the raw file', () => {
  const src = '{\n  "a": "3-5 Tage"\n}';
  const { issues } = checkFile(src, 'locales/de/x.json');
  assert.equal(issues[0].line, 2);
  assert.equal(issues[0].column, 10);
});

test('ARB: skips @metadata blocks', () => {
  const src = '{\n  "@@locale": "en",\n  "hello": "Say "hi"...",\n  "@hello": { "description": "A greeting - shown on start..." }\n}';
  const fixedSrc = src.replace('"Say "hi"..."', '"Say \\"hi\\"..."');
  const r = fixFile(fixedSrc, 'lib/l10n/app_en.arb');
  assert.match(r.output, /"hello": "Say “hi”…"/);
  assert.match(r.output, /A greeting - shown on start\.\.\./);
});

test('YAML: quoted and plain values', () => {
  const src = 'de:\n  title: "Er sagte \\"Hallo\\""\n  plain: 3-5 Tage...\n  single: \'It\'\'s 5km\'\n  count: 12\n';
  const r = fixFile(src, 'config/locales/de.yml');
  assert.match(r.output, /title: "Er sagte „Hallo“"/);
  assert.match(r.output, /plain: 3–5 Tage…/);
  assert.match(r.output, /single: 'It’s 5\u00A0km'/);
  assert.match(r.output, /count: 12/);
});

test('Apple .strings: keys untouched, escapes handled', () => {
  const src = '"title.\\"x\\"" = "Sag \\"Hallo\\"";\n';
  const r = fixFile(src, 'de.lproj/Localizable.strings');
  assert.equal(r.output, '"title.\\"x\\"" = "Sag „Hallo“";\n');
});

test('Android strings.xml: escapes, entities and translatable="false"', () => {
  const src = '<resources>\n  <string name="a">L\\\'offre \\"spéciale\\"!</string>\n  <string name="u" translatable="false">"raw" - x</string>\n</resources>\n';
  const r = fixFile(src, 'res/values-fr/strings.xml');
  assert.match(r.output, /<string name="a">L’offre «\u202Fspéciale\u202F»\u202F!<\/string>/);
  assert.match(r.output, /translatable="false">"raw" - x</);
});

test('gettext .po: only msgstr', () => {
  const src = 'msgid "Say \\"hi\\" - now"\nmsgstr "Sag \\"Hallo\\" - jetzt"\n';
  const r = fixFile(src, 'locale/de/LC_MESSAGES/app.po');
  assert.equal(r.output, 'msgid "Say \\"hi\\" - now"\nmsgstr "Sag „Hallo“ – jetzt"\n');
});

test('HTML: text and attributes, not scripts or code', () => {
  const src = '<html lang="de-CH"><head><title>Grüße "aus" Zürich</title><script>const a = "x" - 1;</script></head>\n<body><img alt="Strasse - Bild"><code>"a" - b</code><p>Total: 1299.00 CHF</p></body></html>';
  const r = fixFile(src, 'site/index.html');
  assert.match(r.output, /<title>Grüsse «aus» Zürich<\/title>/);
  assert.match(r.output, /const a = "x" - 1;/);
  assert.match(r.output, /alt="Strasse – Bild"/);
  assert.match(r.output, /<code>"a" - b<\/code>/);
  assert.match(r.output, /CHF\u00A01’299\.00/);
});

test('Markdown: prose fixed, code fences and links kept', () => {
  const src = '---\ntitle: "Hallo" - Welt\nslug: a-b\n---\n\nSiehe [Link](https://x.de/a-b) - "jetzt"...\n\n```js\nconst s = "a" - b;\n```\n';
  const r = fixFile(src, 'content/post.de.md');
  assert.match(r.output, /title: „Hallo“ – Welt/);
  assert.match(r.output, /slug: a-b/);
  assert.match(r.output, /\(https:\/\/x\.de\/a-b\) – „jetzt“…/);
  assert.match(r.output, /const s = "a" - b;/);
});

test('JSX: text nodes and attributes with a locale, code untouched', () => {
  const src = 'const a = (x: Array<string>) => x.map((y) => y + "-");\nexport const C = () => <p title="Say "hi"">We reply - "soon"...</p>;\n';
  const r = fixFile(src.replace('"Say "hi""', '"Say hi"'), 'src/C.tsx', { locale: 'en-US' });
  assert.match(r.output, /x\.map\(\(y\) => y \+ "-"\)/);
  assert.match(r.output, /<p title="Say hi">We reply—“soon”…<\/p>/);
});

test('code checks: hardcoded money and dates', () => {
  const src = 'const a = `${price.toFixed(2)} €`;\n// const b = `${x} €`;\nconst d = date.toLocaleDateString();\n';
  const { issues } = checkFile(src, 'src/price.ts');
  assert.deepEqual(
    issues.map((i) => i.rule),
    ['hardcoded-currency', 'tofixed-display', 'locale-string-without-locale'],
  );
});

test('files without a locale are skipped with a reason', () => {
  const r = checkFile('{"a": "3-5"}', 'src/data.json');
  assert.equal(r.issues.length, 0);
  assert.match(r.skipped, /no locale/);
});

test('quote style is consistent across all strings of a file', () => {
  const json = JSON.stringify({ a: '«Uno»', b: '«Due»', c: '“Tre”', d: 'Quattro "cinque"' }, null, 2);
  const r = fixFile(json, 'locales/it/app.json');
  const out = JSON.parse(r.output);
  assert.deepEqual(out, { a: '«Uno»', b: '«Due»', c: '«Tre»', d: 'Quattro «cinque»' });
  // The project setting overrides the majority.
  const r2 = fixFile(json, 'locales/it/app.json', { quotes: { 'it-IT': '“”' } });
  assert.equal(JSON.parse(r2.output).a, '“Uno”');
  const issues = checkFile(json, 'locales/it/app.json').issues.filter((i) => i.rule === 'quotes');
  assert.equal(issues.length, 4); // “Tre” (2) and "cinque" (2)
});
