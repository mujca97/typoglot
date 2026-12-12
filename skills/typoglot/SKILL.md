---
name: typoglot
description: Microtypography for websites and apps in German (de-DE), Swiss German (de-CH), US and UK English, French, Spanish (es-ES), Italian (it-IT), Croatian (hr-HR) and Slovenian (sl-SI) — the right quotation marks, dashes, apostrophes, prices, number and date formats, units, and no-break spaces for each language. Use when writing or editing UI text, translation files (JSON, YAML, ARB, .strings, strings.xml, .po, XLIFF), Markdown or HTML content in these languages; when adding a locale; when a price, date or number "looks wrong" in one country; or when the user asks to check or fix typography. Also use when writing code that shows numbers, prices, percentages or dates to users.
---

# Microtypography for every language

Every language writes quotes, dashes, prices and spacing differently. Text that is correct in English looks wrong in German, and the other way round. Apply these rules to any text people will read, and never to code, keys or placeholders.

## Workflow

1. **Know the locale of each piece of text.** It is usually in the path (`locales/de/…`, `de-CH.json`, `fr.lproj/`, `values-fr/`, `app_en_GB.arb`) or in `<html lang>`. Bare `de`, `en`, `fr`, `es`, `it`, `hr` and `sl` mean de-DE, en-US, fr-FR, es-ES, it-IT, hr-HR and sl-SI. Other locales (de-AT, fr-CA, es-MX, it-CH…) are not covered: leave their typography alone.
2. **Write text correctly from the start**, using the table below.
3. **Check, then fix.** Run the bundled checker (Node 18+), found next to this file:
   ```bash
   node <this-skill-dir>/scripts/typoglot.js check <files or folders>
   node <this-skill-dir>/scripts/typoglot.js fix --diff <files or folders>   # preview only
   node <this-skill-dir>/scripts/typoglot.js fix <files or folders>
   node <this-skill-dir>/scripts/typoglot.js text --locale de-CH "Total: 1299.00 CHF"
   ```
   `fix` only changes human-readable values, keeps placeholders, keys and escapes intact, and keeps JSON, YAML and XML valid. Pass `--locale` for files whose path names none, or add `.typoglot.json` with `{ "locale": "de-DE" }` to the project. `--quotes "«»"` or a `quotes` entry in `.typoglot.json` sets the quote style (see below). When the user wants to review changes first, or the files are many or not yours, run `fix --diff` and show its output before running `fix`. It writes nothing and marks invisible changes such as `⟨nbsp⟩`. To check only what a branch changed (for CI, or a project with many old issues), use `check --since origin/main`. For text that is wrong on purpose (test fixtures, an example of another language's quotes), add an `ignore` pattern to `.typoglot.json` or a `typoglot-ignore-next-line` comment rather than changing it.
4. **Fix code, not just strings.** The checker reports hardcoded price, percent and date formatting in JS/TS, Swift, Kotlin/Java and Dart. Replace those with the platform formatter (see below). Never fix them by editing characters.
5. Report what you changed in one or two lines. If you leave something on purpose (a product name like "4x4", a quote that must stay straight), say why.

## The rules

| | de-DE | de-CH | en-US | en-GB | fr-FR | es-ES | it-IT | hr-HR | sl-SI |
|---|---|---|---|---|---|---|---|---|---|
| Quotes | „Text“ (or »Text«) | «Text» | “Text” | “Text” (or ‘Text’) | « Text » (narrow no-break spaces inside; regular no-break spaces also correct) | “Texto” (or «Texto») | “Testo” (or «Testo») | „Tekst“ (or »Tekst«) | „Besedilo“ (or »Besedilo«) |
| Inner quotes | ‚Text‘ (›Text‹) | ‹Text› | ‘Text’ | ‘Text’ (“Text”) | “Text” | ‘Texto’ (“Texto”) | ‘Testo’ (“Testo”) | ‚Tekst‘ (›Tekst‹) | ‚Besedilo‘ (›Besedilo‹) |
| Apostrophe | ’ | ’ | ’ | ’ | ’ | ’ | ’ (l’amico, po’) | ’ | ’ |
| Dash (aside) | Wort – Wort | Wort – Wort | word—word | word – word | mot – mot | texto —inciso— texto | testo – inciso – testo | riječ – riječ | beseda – beseda |
| Range | 3–5 | 3–5 | 3–5 | 3–5 | 3–5 | 3–5 | 3–5 | 3–5 | 3–5 |
| "from … to" | von 9 bis 17 | von 9 bis 17 | from 9 to 5 | from 9 to 5 | de 9 à 17 | de 9 a 17 | da 3 a 5, tra 3 e 5 | od 3 do 5, između 3 i 5 | od 3 do 5, med 3 in 5 |
| Price | 1.299,00 € | CHF 1’299.00 | $1,299.00 | £1,299.00 | 1 299,00 € | 1299,00 € (12.345,00 €) | 1299,00 € (12.345,00 €) | 1.299,00 € | 1299,00 € (12.345,00 €) |
| Decimal | 3,5 km | 3.5 km | 3.5 km | 3.5 km | 3,5 km | 3,5 km | 3,5 km | 3,5 km | 3,5 km |
| Percent | 15 % | 15% | 15% | 15% | 15 % | 15 % | 15% | 15 % | 15 % |
| Before ; : ! ? | nothing | nothing | nothing | nothing | narrow no-break space before ; ! ?, no-break space before : | nothing | nothing | nothing | nothing |
| Dates | – | – | – | – | – | – | – | 12. 12. 2026. (period after the year) | 12. 12. 2026 |
| Questions | – | – | – | – | – | ¿Qué? ¡Hola! (opening marks where the question starts) | – | – | – |
| Accents | – | – | – | – | – | – | è, È, perché, più — never e’, E’, perche’ | – | – |
| ß | yes, but SS in capitals | never: always ss | – | – | – | – | – | – | – |

**Prices.** Outside English, a four-digit amount is correct with or without a thousands separator (`1299,00 €` and `1.299,00 €`); from five digits it is grouped. Spanish may group with a no-break space instead of a period (`12 345,00 €`), as the RAE recommends. Don't change one correct form into the other.

**Quote styles.** Where the table gives two, both are correct, but one text must not mix them. The project picks one in `.typoglot.json`:

```json
{ "quotes": { "es-ES": "«»", "it-IT": "“”", "de-DE": "»«" } }
```

Without a setting, follow the style the file already uses most, and the first one in the table for a new file. Never change a project's chosen style to the default. French and US English have one style only.

Everywhere:
- Ellipsis `…`, not `...`. Minus `−5`, not `-5`. Dimensions `50 × 70 cm`, not `50x70`. Feet and inches `5′11″`. Arrow `→`, not `->`.
- A **no-break space** (U+00A0) between a number and its unit (`5 km`, `24 h`), before `%` and `€` where the locale has a space, and in `8. Mai`, `May 8`, `Nr. 5`, `§ 3`.
- German abbreviations take a **narrow no-break space** (U+202F): `z. B.`, `d. h.`, `u. a.` Croatian and Slovenian ones take a space after each period: `d. o. o.`, `t. i.`
- German genitive takes no apostrophe: `Annas Café`, `Max’ Bar`. Contractions keep it: `geht’s`.
- Honorifics: US English `Mr. Lee`, `Dr. Kim`; British English usually `Mr Lee`, `Dr Kim`. A British text that writes `Mr.` follows a house style: leave it.
- Ordinals: French `2e`, `1er`, `1re` (never `2ème`, `2è`, `1ère`); Spanish `1.º`, `2.ª` (never `2°` or `2º`).
- In a range with "von/from/de", write the word instead of the dash: `von 9 bis 17 Uhr`, never `von 9–17 Uhr`.
- Spanish opens every question and exclamation with ¿ or ¡ where it begins, which may be mid-sentence: `Hola, ¿qué tal?`

Write invisible characters as escapes where the file format allows it and it's easier to review (` ` in JSON and JS, `&nbsp;`/`&#8239;` in HTML), unless the project already stores them as literal characters.

## Never change

- Keys, IDs, file names, URLs, e-mail addresses, CSS, code, and anything inside backticks or code blocks.
- Placeholders: `{name}`, `{{count}}`, `%s`, `%1$d`, `%@`, `${x}`, ICU `{n, plural, …}`, and HTML tags inside strings.
- Quotes that are syntax: JSON/YAML delimiters, HTML attribute quotes, string literals in code.
- Dates in ISO format (`2026-12-04`), phone numbers (`555-1234` keeps its hyphen), order and article numbers, version numbers, product names (a `4x4` car).

## Formatting in code

Numbers, prices, percentages and dates shown to users must come from the platform's locale-aware formatter, with the user's locale passed explicitly. This handles separators, symbol position, spacing and month names for every locale.

```ts
new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(1299) // de-DE: 1.299,00 € · fr-FR: 1 299,00 € · en-US: €1,299.00
new Intl.NumberFormat(locale, { style: 'percent' }).format(0.15)                    // de-DE: 15 % · en-US: 15%
new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date)                  // de-DE: 4. Dezember 2026 · en-US: December 4, 2026
```

- Swift: `price.formatted(.currency(code: "EUR"))`, `date.formatted(date: .long, time: .omitted)`.
- Kotlin/Android: `NumberFormat.getCurrencyInstance(locale)`, `DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).withLocale(locale)`.
- Dart/Flutter: `NumberFormat.simpleCurrency(locale: locale)`, `DateFormat.yMMMMd(locale)`.

Don't write `` `${n.toFixed(2)} €` ``, `"$" + price`, `date.toLocaleDateString()` without a locale, or `String(format: "%.2f")`.

More detail and the reasoning per locale: [references/locales.md](references/locales.md).
