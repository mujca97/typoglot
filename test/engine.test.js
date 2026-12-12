import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fix, check } from '../skills/typoglot/engine/index.js';

const NB = '\u00A0';
const NN = '\u202F';

// [locale, input, expected output]
const CASES = [
  // Quotes
  ['de-DE', 'Er sagte "Hallo".', 'Er sagte „Hallo“.'],
  ['de-DE', 'Er sagte “Hallo”.', 'Er sagte „Hallo“.'],
  ['de-DE', 'Ein »Buch« bleibt.', 'Ein »Buch« bleibt.'],
  ['de-DE', 'Er sagte "das ist \'super\'" und ging.', 'Er sagte „das ist ‚super‘“ und ging.'],
  ['de-CH', 'Er sagte "Grüezi".', 'Er sagte «Grüezi».'],
  ['de-CH', 'Er sagte « Grüezi ».', 'Er sagte «Grüezi».'],
  ['en-US', 'He said "hi".', 'He said “hi”.'],
  ['en-US', 'He said „hi“.', 'He said “hi”.'],
  ['en-US', 'He said "it\'s \'fine\'" ok', 'He said “it’s ‘fine’” ok'],
  ['en-GB', 'She said ‘hello’.', 'She said ‘hello’.'],
  ['fr-FR', 'Il a dit "bonjour".', `Il a dit «${NN}bonjour${NN}».`],
  // Apostrophes and primes
  ['en-US', "You'll love the '90s", 'You’ll love the ’90s'],
  ['en-US', 'A 5\'11" person', 'A 5′11″ person'],
  ['de-DE', 'Ein 27" Monitor', 'Ein 27″ Monitor'],
  ['fr-FR', "L'offre", 'L’offre'],
  // Dashes and ranges
  ['de-DE', 'Wir antworten - versprochen', 'Wir antworten – versprochen'],
  ['de-DE', 'Wir antworten — versprochen', 'Wir antworten – versprochen'],
  ['en-US', 'We reply - promise', 'We reply—promise'],
  ['en-US', 'We reply — promise', 'We reply — promise'],
  ['en-GB', 'We reply - promise', 'We reply – promise'],
  ['de-DE', '3-5 Tage', '3–5 Tage'],
  ['de-DE', '1990 - 2000', '1990–2000'],
  ['de-DE', 'von 9-17 Uhr', 'von 9 bis 17 Uhr'],
  ['de-DE', 'zwischen 3-5 Tagen', 'zwischen 3 und 5 Tagen'],
  ['en-US', 'from 9-5', 'from 9 to 5'],
  ['fr-FR', 'de 9-17 heures', 'de 9 à 17 heures'],
  ['de-DE', 'Temperatur -5 Grad', 'Temperatur −5 Grad'],
  // Not ranges
  ['de-DE', 'Datum 2026-12-04', 'Datum 2026-12-04'],
  ['de-DE', 'Tel. 0316-12345', 'Tel. 0316-12345'],
  ['de-DE', 'Ruf an: +43 316 123-456', 'Ruf an: +43 316 123-456'],
  ['de-DE', 'E-Mail und COVID-19', 'E-Mail und COVID-19'],
  // Ellipsis, arrows
  ['de-DE', 'Warte...', 'Warte…'],
  ['en-US', 'Settings -> Privacy', 'Settings → Privacy'],
  // Spacing
  ['de-DE', 'Ende.  Anfang', 'Ende. Anfang'],
  ['de-DE', 'Fertig !', 'Fertig!'],
  ['fr-FR', 'Merci!', `Merci${NN}!`],
  ['fr-FR', 'Attention: oui', `Attention${NB}: oui`],
  ['fr-FR', 'Il est 12:30', 'Il est 12:30'],
  ['de-DE', '5km', `5${NB}km`],
  ['de-DE', 'in 24h', `in 24${NB}h`],
  ['de-DE', '15%', `15${NB}%`],
  ['en-US', '15 %', '15%'],
  ['de-CH', '15 %', '15%'],
  ['de-DE', 'z.B. hier', `z.${NN}B. hier`],
  ['de-DE', 'd. h. dort', `d.${NN}h. dort`],
  ['de-DE', 'am 9. Dezember', `am 9.${NB}Dezember`],
  ['en-US', 'on May 8', `on May${NB}8`],
  // Numbers and money
  ['de-DE', 'Gesamt: EUR 1299.00', `Gesamt: 1.299,00${NB}€`],
  ['de-DE', 'Gesamt: 1,299.00 €', `Gesamt: 1.299,00${NB}€`],
  ['de-CH', 'Total: 1299.00 CHF', `Total: CHF${NB}1’299.00`],
  ['en-US', 'Total: 1299.00 USD', 'Total: $1,299.00'],
  ['en-GB', 'Total: GBP 1299', 'Total: £1,299'],
  ['fr-FR', 'Total : 1299.00 EUR', `Total${NB}: 1${NN}299,00${NB}€`],
  ['de-DE', 'Ab 15,– €', 'Ab 15,– €'],
  ['de-DE', '3.5 km', `3,5${NB}km`],
  ['en-US', '3,5 km', `3.5${NB}km`],
  ['de-DE', '50x70 cm', `50${NB}×${NB}70${NB}cm`],
  ['de-DE', 'Hex 0x1F', 'Hex 0x1F'],
  // Styles
  ['de-DE', 'GROßE AUSWAHL', 'GROSSE AUSWAHL'],
  ['de-DE', 'Große Auswahl', 'Große Auswahl'],
  ['de-CH', 'Freundliche Grüße', 'Freundliche Grüsse'],
  ['de-DE', 'Besuch Anna\'s Café', 'Besuch Annas Café'],
  ['de-DE', 'Besuch Max\'s Bar', 'Besuch Max’ Bar'],
  ['de-DE', 'Wie geht\'s dir?', 'Wie geht’s dir?'],
  ['en-US', 'Write to Ms Lee or Dr. Kim', 'Write to Ms. Lee or Dr. Kim'],
  ['en-GB', 'Write to Ms. Lee or Dr Kim', 'Write to Ms. Lee or Dr Kim'], // a house-style choice: noted, not changed
  ['en-US', 'Main St Station', 'Main St Station'],
  ['fr-FR', 'au 2ème étage', 'au 2e étage'],
  ['fr-FR', 'la 1ère fois, le 1er mai, les 3èmes', 'la 1re fois, le 1er\u00A0mai, les 3es'],
  ['es-ES', 'el 2° piso y la 3ª planta', 'el 2.º piso y la 3.ª planta'],
  ['es-ES', 'el 1.º de la lista', 'el 1.º de la lista'],
  ['es-ES', 'Hace 20°C', `Hace 20${NB}°C`],
  // Spanish
  ['es-ES', 'Dijo "hola" y se fue.', 'Dijo “hola” y se fue.'],
  ['es-ES', 'Dijo “hola” y se fue.', 'Dijo “hola” y se fue.'],
  ['es-ES', 'Es "muy \'bonito\'" ya', 'Es “muy ‘bonito’” ya'],
  ['es-ES', 'Es «muy "bonito"» ya', 'Es «muy “bonito”» ya'],
  ['es-ES', 'Dijo « hola » ya', 'Dijo «hola» ya'],
  ['es-ES', 'Juan - dijo el profesor - vendrá mañana.', 'Juan —dijo el profesor— vendrá mañana.'],
  ['es-ES', 'Escríbenos - respondemos hoy', 'Escríbenos —respondemos hoy'],
  ['es-ES', 'Preguntas?', '¿Preguntas?'],
  ['es-ES', 'Genial! Gracias.', '¡Genial! Gracias.'],
  ['es-ES', 'Hola, qué tal?', 'Hola, qué tal?'],
  ['es-ES', '¿ Qué ?', '¿Qué?'],
  ['es-ES', 'Cuesta 12.50?', '¿Cuesta 12.50?'],
  ['es-ES', 'Hola. Cuesta 12.50?', 'Hola. ¿Cuesta 12.50?'],
  ['es-ES', 'Abierto de 9-17 h', `Abierto de 9 a 17${NB}h`],
  ['es-ES', 'entre 3-5 días', 'entre 3 y 5 días'],
  ['es-ES', 'Total: EUR 1299.00', `Total: 1299,00${NB}€`],
  ['es-ES', 'Precio: 12345.50 €', `Precio: 12.345,50${NB}€`],
  ['es-ES', 'Descuento: -15%', `Descuento: −15${NB}%`],
  ['es-ES', 'el 9 de diciembre', `el 9${NB}de diciembre`],
  ['es-ES', '3.5 km', `3,5${NB}km`],
  // Italian
  ['it-IT', 'Disse "ciao" e andò.', 'Disse “ciao” e andò.'],
  ['it-IT', 'Disse "ciao \'bello\'" ok', 'Disse “ciao ‘bello’” ok'],
  ['it-IT', 'Disse «ciao» e andò.', 'Disse «ciao» e andò.'],
  ['it-IT', 'Disse “ciao” e andò.', 'Disse “ciao” e andò.'],
  ['it-IT', "L'amico dell'anno", 'L’amico dell’anno'],
  ['it-IT', "E' pronto perche' funziona", 'È pronto perché funziona'],
  ['it-IT', "Un po' di piu' caffe'", 'Un po’ di più caffè'],
  ['it-IT', "PERCHE' NO", 'PERCHÉ NO'],
  ['it-IT', "arrivera' lunedi'", 'arriverà lunedì'],
  ['it-IT', "Disse 'ciao' e basta", 'Disse “ciao” e basta'],
  ['it-IT', "va' e sta' qui", 'va’ e sta’ qui'],
  ['it-IT', 'Scrivici - rispondiamo subito', 'Scrivici – rispondiamo subito'],
  ['it-IT', 'da 3-5 giorni', 'da 3 a 5 giorni'],
  ['it-IT', 'tra 3-5 giorni', 'tra 3 e 5 giorni'],
  ['it-IT', 'Totale: EUR 1299.00', `Totale: 1299,00${NB}€`],
  ['it-IT', 'Sconto: -15 %', 'Sconto: −15%'],
  ['it-IT', 'il 9 dicembre', `il 9${NB}dicembre`],
  ['it-IT', 'Fatto !', 'Fatto!'],
  ['it-IT', '3.5 km', `3,5${NB}km`],
  // Croatian
  ['hr-HR', 'Rekao je "hvala" i otišao.', 'Rekao je „hvala“ i otišao.'],
  ['hr-HR', 'Rekao je "dobro \'jutro\'" i otišao.', 'Rekao je „dobro ‚jutro‘“ i otišao.'],
  ['hr-HR', 'Rekao je »hvala« i otišao.', 'Rekao je »hvala« i otišao.'],
  ['hr-HR', 'Pišite nam - odgovaramo brzo', 'Pišite nam – odgovaramo brzo'],
  ['hr-HR', 'Dostava za 3-5 dana', 'Dostava za 3–5 dana'],
  ['hr-HR', 'Dostava od 3-5 dana', 'Dostava od 3 do 5 dana'],
  ['hr-HR', 'između 3-5 dana', 'između 3 i 5 dana'],
  ['hr-HR', 'Ukupno: EUR 1299.00', `Ukupno: 1.299,00${NB}€`],
  ['hr-HR', 'Popust: -15%', `Popust: −15${NB}%`],
  ['hr-HR', 'Rok: 12.12.2026', `Rok: 12.${NB}12.${NB}2026.`],
  ['hr-HR', 'Rok je 12.12.2026.', `Rok je 12.${NB}12.${NB}2026.`],
  ['hr-HR', 'Rok je 12. 12. 2026 ili ranije', 'Rok je 12. 12. 2026. ili ranije'],
  ['hr-HR', 'Rok: 12.12.2026, a zatim', `Rok: 12.${NB}12.${NB}2026., a zatim`],
  ['hr-HR', 'Tvrtka d.o.o.', `Tvrtka d.${NB}o.${NB}o.`],
  ['hr-HR', '9. prosinca', `9.${NB}prosinca`],
  ['hr-HR', 'Gotovo !', 'Gotovo!'],
  ['hr-HR', '3.5 km', `3,5${NB}km`],
  // Slovenian
  ['sl-SI', 'Rekel je "hvala" in odšel.', 'Rekel je „hvala“ in odšel.'],
  ['sl-SI', 'Rekel je »hvala« in odšel.', 'Rekel je »hvala« in odšel.'],
  ['sl-SI', 'Pišite nam - odgovorimo hitro', 'Pišite nam – odgovorimo hitro'],
  ['sl-SI', 'Dostava v 3-5 dneh', 'Dostava v 3–5 dneh'],
  ['sl-SI', 'od 3-5 dni', 'od 3 do 5 dni'],
  ['sl-SI', 'med 3-5 dni', 'med 3 in 5 dni'],
  ['sl-SI', 'Skupaj: €1,299.00', `Skupaj: 1299,00${NB}€`],
  ['sl-SI', 'Skupaj: 12345.50 €', `Skupaj: 12.345,50${NB}€`],
  ['sl-SI', 'Popust: -15%', `Popust: −15${NB}%`],
  ['sl-SI', 'Rok: 12.12.2026', `Rok: 12.${NB}12.${NB}2026`],
  ['sl-SI', 'Podjetje d.o.o., t.i. test', `Podjetje d.${NB}o.${NB}o., t.${NB}i. test`],
  ['sl-SI', '9. decembra', `9.${NB}decembra`],
  ['sl-SI', 'Hvala !', 'Hvala!'],
  // Protected: placeholders, URLs, code, markup
  ['de-DE', 'Hallo {name}, du hast "{count}" Nachrichten', 'Hallo {name}, du hast „{count}“ Nachrichten'],
  ['de-DE', 'Siehe https://example.com/a-b-c...x', 'Siehe https://example.com/a-b-c...x'],
  ['de-DE', 'Nutze `a - b` hier', 'Nutze `a - b` hier'],
  ['de-DE', 'Klick <a href="x">hier</a>', 'Klick <a href="x">hier</a>'],
  ['en-US', 'Hello %s, you have %1$d items', 'Hello %s, you have %1$d items'],
];

for (const [locale, input, expected] of CASES) {
  test(`${locale}: ${JSON.stringify(input)}`, () => {
    const { text } = fix(input, locale);
    assert.equal(text, expected);
  });
}

test('fix is idempotent and leaves no fixable issues', () => {
  for (const [locale, input] of CASES) {
    const once = fix(input, locale).text;
    assert.equal(fix(once, locale).text, once, `${locale}: ${input}`);
    assert.equal(check(once, locale).filter((i) => i.fixable).length, 0, `${locale}: ${input}`);
  }
});

test('fractions are suggested, never auto-fixed', () => {
  const issues = check('Seite 1/2', 'de-DE');
  assert.equal(issues[0].rule, 'fractions');
  assert.equal(issues[0].fixable, false);
  assert.equal(fix('Seite 1/2', 'de-DE').text, 'Seite 1/2');
});

test('Spanish: a question inside a sentence is reported, not auto-fixed', () => {
  const [issue] = check('Hola, qué tal?', 'es-ES').filter((i) => i.rule === 'inverted-marks');
  assert.equal(issue.fixable, false);
  assert.equal(issue.severity, 'warning');
});

test('unsupported locales are rejected clearly', () => {
  assert.throws(() => check('x', 'de-AT'), /Unsupported locale/);
  assert.throws(() => check('x', 'es-MX'), /Unsupported locale/);
});

test('quote style: the project setting wins', () => {
  assert.equal(fix('Disse "ciao" e “basta”', 'it-IT', { quotes: '«»' }).text, 'Disse «ciao» e «basta»');
  assert.equal(fix('Dijo "hola"', 'es-ES', { quotes: { 'es-ES': 'guillemets' } }).text, 'Dijo «hola»');
  assert.equal(fix('Dijo "hola"', 'es-ES', { quotes: { es: '«»' } }).text, 'Dijo «hola»');
  // A map entry for another locale changes nothing here.
  assert.equal(fix('Disse "ciao"', 'it-IT', { quotes: { 'es-ES': '«»' } }).text, 'Disse “ciao”');
  assert.equal(fix('Er sagte "Hallo"', 'de-DE', { quotes: '»«' }).text, 'Er sagte »Hallo«');
  assert.equal(fix("Say 'hi' now", 'en-GB', { quotes: 'single' }).text, 'Say ‘hi’ now');
});

test('quote style: a style the language does not use is rejected', () => {
  assert.throws(() => check('x', 'fr-FR', { quotes: '“”' }), /not used in French.*«»/);
  assert.throws(() => check('x', 'de-DE', { quotes: '«»' }), /„“, »«/);
});

test('quote style: mixing styles is flagged, the majority wins', () => {
  const text = '«Uno», «due» e “tre”';
  const issues = check(text, 'it-IT').filter((i) => i.rule === 'quotes');
  assert.equal(issues.length, 2);
  assert.equal(issues[0].severity, 'warning');
  assert.match(issues[0].message, /mix/);
  assert.equal(fix(text, 'it-IT').text, '«Uno», «due» e «tre»');
  // Straight quotes follow the style the text already uses.
  assert.equal(fix('«Uno» e "due"', 'it-IT').text, '«Uno» e «due»');
  // A tie goes to the default.
  assert.equal(fix('«Uno» e “due”', 'es-ES').text, '“Uno” e “due”');
  assert.equal(fix('»Eins« und „zwei“ und »drei«', 'de-DE').text, '»Eins« und »zwei« und »drei«');
  // A single accepted style is never a "mix".
  assert.equal(check('„Hallo“ und »Welt«', 'de-DE', { quotes: '„“' }).length, 2);
});

test('Swiss prices stay stable whichever apostrophe the ICU data uses', () => {
  // Newer CLDR writes 1'299.00 with a typewriter apostrophe, older data 1’299.00.
  const Real = Intl.NumberFormat;
  Intl.NumberFormat = function (...args) {
    const f = new Real(...args);
    return { format: (v) => f.format(v).replace(/’/g, "'") };
  };
  try {
    const once = fix('Total: 1299.00 CHF', 'de-CH').text;
    assert.equal(once, `Total: CHF${NB}1’299.00`);
    assert.equal(check(once, 'de-CH').filter((i) => i.fixable).length, 0);
  } finally {
    Intl.NumberFormat = Real;
  }
});
