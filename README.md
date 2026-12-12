# typoglot

Microtypography for websites and apps, in German (de-DE), Swiss German (de-CH), US and UK English, French, Spanish (es-ES), Italian (it-IT), Croatian (hr-HR) and Slovenian (sl-SI). It works as a Claude Code skill, a plugin with a hook, a CLI, and a web page, all running the same engine.

Try it in your browser: **https://mujca97.github.io/typoglot/**

```
Poster "Swiss Style" - 50x70 cm      →  de-DE  Poster „Swiss Style“ – 50 × 70 cm
Total: 1299.00 CHF                   →  de-CH  Total: CHF 1’299.00
Questions? Write us - we reply...    →  en-US  Questions? Write us—we reply…
Commande confirmée!                  →  fr-FR  Commande confirmée !
Preguntas? Escríbenos - respondemos  →  es-ES  ¿Preguntas? Escríbenos —respondemos
E' pronto perche' funziona          →  it-IT  È pronto perché funziona
Rok: 12.12.2026, Firma d.o.o.        →  hr-HR  Rok: 12. 12. 2026., Firma d. o. o.
Skupaj: €1,299.00 (-15%)             →  sl-SI  Skupaj: 1299,00 € (−15 %)
```

## What it does

- **Fixes text** in translation and content files: quotation marks, apostrophes, dashes, ranges, ellipses, minus and multiplication signs, prices, decimal separators, percent signs, no-break spaces, German abbreviations, ß in capitals and in Swiss German, Mr./Mr in US and British English, French and Spanish ordinals (2e, 2.º), French spacing before `; : ! ?`, Spanish ¿ ¡ and raya, Italian accents typed as apostrophes, and Croatian and Slovenian dates and abbreviations (12. 12. 2026., d. o. o.).
- **Leaves everything else alone:** keys, placeholders (`{name}`, `{{count}}`, `%s`, `%1$d`, `%@`, ICU), HTML tags, URLs, code and escapes. JSON, YAML and XML stay valid.
- **Flags code** that formats prices, percentages and dates by hand (JS/TS, Swift, Kotlin/Java, Dart), and points to `Intl.NumberFormat`, `formatted()`, `NumberFormat` and similar.

The supported formats are JSON, ARB, YAML, Apple `.strings`, Android `strings.xml`, gettext `.po`, XLIFF, HTML, JSX/TSX/Vue/Svelte/Astro, Markdown/MDX and plain text. The locale is read from the path (`locales/de/…`, `de-CH.json`, `fr.lproj/`, `values-en-rGB/`, `app_de.arb`), from `<html lang>`, from front matter, or from `.typoglot.json`.

## Use it

```bash
# Claude Code plugin: the skill, plus a hook that checks every file Claude edits
/plugin marketplace add mujca97/typoglot
/plugin install typoglot@typoglot

# Skill only
npx skills add mujca97/typoglot

# CLI (Node 18+)
node skills/typoglot/scripts/typoglot.js check src/locales
node skills/typoglot/scripts/typoglot.js fix --diff src/locales   # preview, writes nothing
node skills/typoglot/scripts/typoglot.js fix src/locales
node skills/typoglot/scripts/typoglot.js text --locale fr-FR "Total: 1299.00 EUR"
```

`check` exits with 1 when it finds errors or warnings, so it can run in CI.

`fix --diff` (or `--dry-run`) shows what `fix` would change, without writing to disk. For each file it prints the detected locale, then each edited line before and after, with the changed characters highlighted, then the rules behind the change. Invisible characters are named, so a space becoming a no-break space reads `[-␣-]` → `{+⟨nbsp⟩+}` instead of looking identical. It exits with 1 when there is something to fix. Add `--json` to get the changes and hunks as data.

> **Review before you ship.** typoglot suggests fixes based on common style guides for each language, and it can be wrong: house styles differ, and some text needs a choice only a person can make. Check the changes (`fix --diff` is made for that) before they reach your users. typoglot is provided as is, without warranty; see [LICENSE](LICENSE).

To add typoglot to CI on a project that isn't clean yet, check only what a branch changed:

```bash
node skills/typoglot/scripts/typoglot.js check --since origin/main src/locales
```

`--since` reports only issues on lines added or changed since the branch left `origin/main`, so existing issues don't fail the build, and a pull request can't add new ones. Uncommitted and untracked files count too. Old issues get fixed as people touch those lines, or all at once with `fix`.

In GitHub Actions, save this as `.github/workflows/typoglot.yml` in your project. It runs a released version of typoglot straight from this repository, with nothing to install (change `#v0.2.0` to upgrade). Point it at the folders that hold your text:

```yaml
name: Microtypography
on: pull_request

jobs:
  typoglot:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0 # --since needs the base branch to compare with
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - run: npx -y github:mujca97/typoglot#v0.2.0 check --since origin/${{ github.base_ref }} src/locales
```

Files that can't be checked because their language is unsupported (`locales/ja/…`) or has no locale in the path are listed at the end of every run, so a missing language is never silent. For files whose path names no locale, add `.typoglot.json`:

```json
{
  "locale": "de-DE",
  "quotes": { "it-IT": "“”", "es-ES": "«»" },
  "disable": ["fractions"],
  "ignore": ["test/fixtures/", "*.min.json"],
  "hook": true
}
```

`ignore` leaves files out of `check`, `fix` and the hook. Patterns work like `.gitignore`: a folder covers everything in it, `*` stays within one folder, `**` crosses folders, and a pattern without a slash matches at any depth. To leave a single line alone, such as an example that shows another language's quotes on purpose, put `typoglot-ignore-line` in a comment on that line, or `typoglot-ignore-next-line` on the line before:

```html
<!-- typoglot-ignore-next-line: shows German quotes on purpose -->
<p>German uses „these“.</p>
```

`quotes` picks the quotation-mark style where a language has more than one correct style. Without it, each file keeps the style it already uses most (Spanish and Italian default to “ ”). Mixing styles in one file is reported either way.

## Project layout

```
skills/typoglot/
  SKILL.md              the skill: workflow and rules for Claude
  references/locales.md the reasoning per locale
  engine/               rules, locales, file adapters, code checks (no dependencies)
  scripts/typoglot.js  CLI
  scripts/hook.js       PostToolUse hook
hooks/hooks.json        plugin hook registration
.claude-plugin/         plugin and marketplace manifests
site/                   showcase and checker page (imports the engine directly)
test/                   node:test suite
```

## Develop

```bash
npm test          # node --test
npm run site      # http://localhost:4321
```
