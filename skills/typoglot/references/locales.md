# Locale notes

Why each rule exists, and the edge cases the checker deliberately leaves alone.

## German (de-DE)

- **Quotes:** „low-high“ is standard; »inward guillemets« are an accepted alternative, common in books (`"quotes": { "de-DE": "»«" }`). Don't mix both in one text. Inner quotes: ‚…‘ or ›…‹. Never “English” quotes, which are the German closing mark used as an opener.
- **Dashes:** the aside dash is a spaced en dash ( – ). The em dash is not used in German. Ranges use an unspaced en dash (3–5, 1990–2000), but never after *von* or *zwischen*: von 9 bis 17 Uhr, zwischen 3 und 5 Tagen.
- **Numbers:** decimal comma, period or narrow space for thousands (1.299,00 / 1 299,00). Price after the amount with a no-break space: 19,90 €. A percent sign has a no-break space: 15 % (DIN 5008). Four-digit amounts may go without a separator: 1299,00 € and 1.299,00 € are both correct.
- **Spacing:** z. B., d. h., u. a. take a narrow no-break space after each period. Keep 8. Mai, Nr. 5, S. 12 and § 3 together with a no-break space.
- **ß:** fine in normal text, but all-caps text uses SS (GROSSE). The capital ẞ exists, but few fonts include it.
- **Apostrophe:** none in the genitive (Annas, not Anna’s). After s, x, z sounds it stands alone (Max’ Bar). Contractions keep it (geht’s, wie’s).

## Swiss German (de-CH)

- **No ß, ever:** Strasse, Grüsse, GROSS.
- **Quotes:** «guillemets» pointing outward, with no spaces inside; inner ‹…›. „Low-high“ is not wrong but reads as German; it is accepted when the project sets it.
- **Money:** CHF before the amount, apostrophe for thousands, decimal point: CHF 1’299.50. Swiss texts also write whole amounts as `Fr. 15.–`; the checker leaves that form alone.
- **Percent:** 15% without a space (CLDR); Swiss style guides vary.
- Not covered: Liechtenstein uses the same rules; Austria (de-AT) is different and not supported yet.

## English (en-US)

- **Quotes:** “double” first, ‘single’ inside. In US style, periods and commas go inside the closing quote (the checker doesn't move punctuation).
- **Dashes:** a closed em dash for asides (word—word). A spaced em dash is common in news style and accepted. Ranges use an unspaced en dash; after *from* or *between*, write *to* or *and*.
- **Numbers:** comma for thousands, point for decimals, currency symbol directly before the amount ($1,299.00). No space before %.
- **Units:** SI style puts a space between number and unit (5 km). "24h" is left alone in English.
- **Honorifics:** Mr., Mrs., Ms., Dr. with a period. *St* is left alone: it can mean Saint or Street.

## English (en-GB)

- **Quotes:** books prefer ‘single’ first with “double” inside; on screen “double” is common. Both are correct; straight quotes become double unless the file already uses single, or the project sets `"en-GB": "‘’"`.
- **Dashes:** a spaced en dash for asides (word – word).
- **Money:** £1,299.00. Dates are written 4 December 2026 (no comma).
- **Honorifics:** Mr, Mrs, Ms, Dr usually without a period: they end in the word's last letter. Some house styles keep the period; the checker only notes it.

## French (fr-FR)

- **Spacing is part of the punctuation:** a narrow no-break space (U+202F) before ; ! ? and inside « guillemets » (a regular no-break space there is also correct), a no-break space (U+00A0) before :. Without these, the punctuation can wrap onto its own line.
- **Quotes:** « … » with no-break spaces inside, narrow preferred; inner quotes “…”.
- **Numbers:** decimal comma, narrow no-break space for thousands, € after the amount: 1 299,00 €. Percent with a no-break space: 15 %.
- **Times:** 12:30 or 12 h 30; the colon rule skips times and URLs.
- **Ordinals:** 2e, 3e, 1er (masculine), 1re (feminine); plural 3es. Never 2ème, 2è, 2eme or 1ère. Typeset books raise the letters (2ᵉ); plain text keeps them on the line.
- Not covered: Canadian French (fr-CA) puts no space before ; ! ? and is not supported; Swiss French (fr-CH) uses different number formats.

## Spanish (es-ES)

- **Quotes:** the RAE recommends «comillas angulares» first, then “inglesas”, then ‘simples’: «Dijo “hola” ayer». “Inglesas” first are just as correct and what most apps and sites use, so they are the default: “Dijo ‘hola’ ayer”. A project that prefers the RAE order sets `"es-ES": "«»"`. No spaces inside either way.
- **¿ and ¡:** every question and exclamation opens with ¿ or ¡ where it begins, which can be mid-sentence: Hola, ¿qué tal? The checker adds the mark automatically only when the whole sentence is the question; otherwise it asks.
- **Raya:** asides use the raya (—), closed against the aside and spaced outside: Juan —dijo el profesor— vendrá. An aside that runs to the end of the sentence has only the opening raya.
- **Numbers:** decimal comma; thousands grouped with a period from five digits up (CLDR), so 1299,00 € but 12.345,00 €. The RAE prefers a thin space for grouping; both are fine. € after the amount, % with a no-break space: 15 %.
- **Ranges:** de 9 a 17 h, entre 3 y 5 días.
- **Ordinals:** a period, then a raised o or a: 1.º, 2.ª, 3.º piso. Never the degree sign (2°) and never without the period (2º). Temperatures (20 °C) are left alone.
- Not covered: Latin American Spanish (es-MX, es-AR …) differs in number formats (Mexico uses a decimal point) and is not supported yet.

## Italian (it-IT)

- **Quotes:** there is no official rule. Print often uses «caporali» first with “alte” inside: «Disse “ciao” e andò». Screens mostly use “alte” first with ‘semplici’ inside, which is the default. A project that prefers caporali sets `"it-IT": "«»"`. No spaces inside.
- **Accents are letters:** È, perché, più, già, così, città, caffè — never written with an apostrophe (E’, perche’, piu’). The apostrophe is right only for elision and truncation: l’amico, dell’anno, po’, un’altra.
- **Dashes:** a spaced en dash for asides (testo – inciso – testo).
- **Ranges:** da 3 a 5 giorni, tra 3 e 5 giorni. "Dalle 9 alle 17" needs the article and is left to the writer.
- **Numbers:** decimal comma; thousands with a period from five digits up (CLDR): 1299,00 € but 12.345,00 €. No space before % (15%), following CLDR. 1.299,00 € with a separator is common and also accepted.
- Not covered: Swiss Italian (it-CH) uses CHF and a decimal point in prices and is not supported yet.

## Croatian (hr-HR)

Following Hrvatski pravopis (Institut za hrvatski jezik i jezikoslovlje).

- **Quotes:** „dolje-gore“ first, ‚jednostruki‘ inside: Rekao je „dobro ‚jutro‘“. »Guillemets« pointing inward are also correct; a project that uses them sets `"hr-HR": "»«"`. No spaces inside.
- **Dashes:** a spaced en dash for asides (riječ – riječ); an en dash without spaces for ranges (3–5, 1991.–1995.).
- **Ranges:** od 3 do 5 dana, između 3 i 5 dana.
- **Numbers:** decimal comma, thousands with a period: 1.299,00 €. Four-digit amounts may go without the period (1299,00 €). Percent with a no-break space: 15 %.
- **Dates:** a space after each period, and a period after the year, which is an ordinal: 12. 12. 2026. The checker adds the spaces (as no-break spaces) and the final period; a sentence that ends on the date needs only one period. "9. prosinca" is kept on one line.
- **Abbreviations:** a space after each period: d. o. o., j. d. o. o.
- Not covered: times (12.30 and 12:30 are both used) and Croatian in Bosnia and Herzegovina (hr-BA), which uses other currencies.

## Slovenian (sl-SI)

Following Slovenski pravopis (SAZU, ZRC SAZU).

- **Quotes:** „spodnji-zgornji“ first, ‚enojni‘ inside. »Guillemets« pointing inward are just as correct and common in print; a project that uses them sets `"sl-SI": "»«"`. No spaces inside.
- **Dashes:** a spaced en dash for asides (nestični pomišljaj: beseda – beseda); an en dash without spaces for ranges (stični pomišljaj: 3–5).
- **Ranges:** od 3 do 5 dni, med 3 in 5 dni.
- **Numbers:** decimal comma; thousands with a period from five digits up (CLDR), so 1299,00 € but 12.345,00 €; 1.299,00 € is also accepted. Percent with a no-break space: 15 %.
- **Dates:** a space after each period and no period after the year: 12. 12. 2026. "9. decembra" is kept on one line.
- **Abbreviations:** a space after each period: d. o. o., t. i., s. p.

## Quote styles in a project

Mixing styles is the real mistake, more than either choice. The checker picks one style per file: the `quotes` setting in `.typoglot.json` if there is one, otherwise the style the file's strings use most, otherwise the language default. Marks in another accepted style are warnings; straight quotes become the chosen style.

| Locale | Styles (default first) |
|---|---|
| de-DE | `„“`, `»«` |
| de-CH | `«»`, `„“` |
| en-US | `“”` |
| en-GB | `“”`, `‘’` |
| fr-FR | `«»` |
| es-ES | `“”`, `«»` |
| it-IT | `“”`, `«»` |
| hr-HR | `„“`, `»«` |
| sl-SI | `„“`, `»«` |

Names work too: `guillemets`, `double`, `single`, `low-high`, `inward-guillemets`.

## What the checker does not judge

- Tracking, kerning, optical margin alignment, true small caps and ligatures are rendering. In CSS: `font-variant-numeric`, `font-feature-settings`, `hyphens: auto` with the right `lang`, `hanging-punctuation`, `text-wrap: pretty`.
- Word choice and spelling.
- Fractions (1/2 → ½) are only suggested: "Seite 1/2" is not a half.
