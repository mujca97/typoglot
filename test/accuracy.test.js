// Cases from a rule audit against the style references (Duden/DIN 5008, Imprimerie nationale, RAE,
// Chicago/Oxford, Hrvatski pravopis, Slovenski pravopis): correct text must pass untouched, and fixes must not change what was already right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, fix } from '../skills/typoglot/engine/index.js';

const N = ' ';
const T = ' ';
const problems = (text, locale) => check(text, locale).filter((i) => i.severity !== 'info');

test('phone numbers and IDs keep their hyphen', () => {
  for (const [locale, text] of [
    ['en-US', 'Call 555-1234 today.'],
    ['en-US', 'Call (555) 123-4567.'],
    ['en-US', 'Phone: 555-1234'],
    ['de-DE', 'Tel. 030 1234-5678'],
    ['de-DE', 'Telefon: 1234-5678'],
    ['fr-FR', 'Tél. : 01 2345-6789'],
    ['en-US', 'Order #12-34'],
    ['de-DE', 'Nr. 12-34'],
  ]) assert.ok(!fix(text, locale).text.includes('–'), text);
  // Real ranges still get the en dash.
  assert.equal(fix('Ages 18-25 only', 'en-US').text, 'Ages 18–25 only');
  assert.equal(fix('Kinder (6-12 Jahre)', 'de-DE').text, 'Kinder (6–12 Jahre)');
});

test("rock 'n' roll keeps two apostrophes", () => {
  assert.equal(fix("rock 'n' roll", 'en-US').text, 'rock ’n’ roll');
  assert.deepEqual(problems('rock ’n’ roll', 'en-US'), []);
  assert.equal(fix(`She said "rock 'n' roll".`, 'en-US').text, 'She said “rock ’n’ roll”.');
});

test('British text in single quotes keeps single quotes', () => {
  assert.equal(fix("'Hello,' she said. 'It's fine.'", 'en-GB').text, '‘Hello,’ she said. ‘It’s fine.’');
  assert.equal(fix(`'He said "no",' she said.`, 'en-GB').text, '‘He said “no”,’ she said.');
  // Double quotes stay double, and US English still uses double quotes outside.
  assert.equal(fix('"Hello," she said.', 'en-GB').text, '“Hello,” she said.');
  assert.equal(fix("He said 'hello' to me.", 'en-US').text, 'He said “hello” to me.');
});

test('four-digit prices may go without a thousands separator outside English', () => {
  for (const [locale, text] of [
    ['de-DE', `1299,00${N}€`], ['de-DE', `1.299,00${N}€`],
    ['it-IT', `1299,00${N}€`], ['it-IT', `1.299,00${N}€`],
    ['es-ES', `1299,00${N}€`], ['es-ES', `1.299,00${N}€`],
    ['fr-FR', `1299,00${N}€`], ['fr-FR', `1${T}299,00${N}€`],
    ['de-CH', `CHF${N}1299.00`], ['de-CH', `CHF${N}1’299.00`],
  ]) assert.deepEqual(problems(text, locale), [], `${locale} ${text}`);
  // Five digits are grouped, and English always groups.
  assert.equal(fix('12345,00 €', 'de-DE').text, `12.345,00${N}€`);
  assert.equal(fix('$1299.00', 'en-US').text, '$1,299.00');
});

test('Spanish may group thousands with a no-break space, as the RAE recommends', () => {
  assert.deepEqual(problems(`Cuesta 12${N}345,00${N}€.`, 'es-ES'), []);
  assert.deepEqual(problems(`Cuesta 12${T}345,00${N}€.`, 'es-ES'), []);
  assert.deepEqual(problems(`Cuesta 12.345,00${N}€.`, 'es-ES'), []);
});

test('French guillemets accept a narrow or a regular no-break space', () => {
  assert.deepEqual(problems(`«${T}Bonjour${T}»`, 'fr-FR'), []);
  assert.deepEqual(problems(`«${N}Bonjour${N}»`, 'fr-FR'), []);
  assert.equal(fix('«Bonjour»', 'fr-FR').text, `«${T}Bonjour${T}»`);
});

test('British "Mr." is a house-style note, not an error, and fix leaves it', () => {
  const issues = check('Write to Mr. Lee', 'en-GB');
  assert.equal(issues.length, 1);
  assert.equal(issues[0].severity, 'info');
  assert.equal(fix('Write to Mr. Lee', 'en-GB').text, 'Write to Mr. Lee');
});

test('4x4 as a vehicle stays a name; dimensions still get ×', () => {
  assert.equal(fix('a 4x4 truck', 'en-US').text, 'a 4x4 truck');
  assert.equal(fix('ein 4x4 Fahrzeug', 'de-DE').text, 'ein 4x4 Fahrzeug');
  assert.equal(fix('a 2x2 grid', 'en-US').text, `a 2${N}×${N}2 grid`);
  assert.equal(fix('50x70 cm', 'de-DE').text, `50${N}×${N}70${N}cm`);
});

test('Spanish asides typed with hyphens become rayas', () => {
  assert.equal(fix('Era -como dije- cierto.', 'es-ES').text, 'Era —como dije— cierto.');
  assert.equal(fix('un acuerdo franco-alemán', 'es-ES').text, 'un acuerdo franco-alemán');
  assert.deepEqual(problems('Era —como dije— cierto.', 'es-ES'), []);
});

test('fixing a price keeps its accepted grouping and corrects only the spacing', () => {
  assert.equal(fix('Preis: 1299,00 €', 'de-DE').text, 'Preis: 1299,00 €');
  assert.equal(fix('Preis: 1.299,00 €', 'de-DE').text, 'Preis: 1.299,00 €');
  assert.equal(fix('Preis: EUR 1299.00', 'de-DE').text, 'Preis: 1.299,00 €');
});

test('Croatian and Slovenian: correct text passes untouched', () => {
  for (const [locale, text] of [
    ['hr-HR', `Rok je 12. 12. 2026.`],
    ['hr-HR', `Rok je 12.${N}12.${N}2026. Hvala.`],
    ['hr-HR', 'Tvrtka d. o. o. i j. d. o. o.'],
    ['hr-HR', `Cijena: 1.299,00${N}€, popust 15${N}%.`],
    ['hr-HR', `Cijena: 1299,00${N}€`],
    ['hr-HR', 'Rekao je „dobro ‚jutro‘“.'],
    ['hr-HR', 'Rekao je »bok« i »hvala«.'],
    ['sl-SI', `Rok je 12. 12. 2026.`],
    ['sl-SI', `Rok: 12. 12. 2026, potem pa ne.`],
    ['sl-SI', 'Podjetje d. o. o., t. i. test'],
    ['sl-SI', `Cena: 1299,00${N}€ in 1.299,00${N}€.`],
    ['sl-SI', 'Rekel je »živjo«.'],
  ]) assert.deepEqual(problems(text, locale), [], `${locale} ${text}`);
  // Version numbers and decimals are not dates.
  assert.equal(fix('Verzija 1.2.3', 'hr-HR').text, 'Verzija 1.2.3');
  assert.equal(fix('Iznos 12.12.20261', 'hr-HR').text, 'Iznos 12.12.20261');
  assert.equal(fix('Datum 32.13.2026', 'sl-SI').text, 'Datum 32.13.2026');
});
