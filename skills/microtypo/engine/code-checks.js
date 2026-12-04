/**
 * Code checks: hardcoded number, price and date formatting in source code.
 * These can't be fixed by changing characters — the fix is to use the platform's formatter,
 * which knows every locale's separators, symbol position and spacing.
 */

const JS = {
  exts: ['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'vue', 'svelte', 'astro'],
  checks: [
    {
      id: 'hardcoded-currency',
      re: /\$\{[^}]+\}\s?(?:€|EUR|CHF|£|GBP|USD|\$)(?![\w{])|(?:€|£|CHF\s?|EUR\s?)\$\{[^}]+\}|["'`]\s?(?:€|EUR|CHF|£|\$)\s?["'`]\s*\+|\+\s*["'`]\s?(?:€|EUR|CHF|£|\$)\s?["'`]/g,
      message: 'Hardcoded currency formatting. Use Intl.NumberFormat(locale, { style: "currency", currency }) so symbol position, separators and spacing follow the locale (1.299,00 € · $1,299.00 · CHF 1’299.00).',
    },
    {
      id: 'tofixed-display',
      re: /\.toFixed\(\s*\d\s*\)(?=[\s\S]{0,40}(?:€|EUR|CHF|£|\$|%|<\/|`|\+\s*["']))/g,
      message: 'toFixed() always uses a decimal point. For text shown to users, use Intl.NumberFormat(locale, { minimumFractionDigits, maximumFractionDigits }).',
    },
    {
      id: 'locale-string-without-locale',
      re: /\.toLocale(?:Date|Time)?String\(\s*\)/g,
      message: 'toLocaleString() without a locale uses the device or server default, not your user’s language. Pass the active locale.',
    },
    {
      id: 'hardcoded-percent',
      re: /\$\{[^}]+\}\s?%(?=[`\s])|\+\s*["'`]\s?%["'`]/g,
      message: 'Hardcoded percent sign. Use Intl.NumberFormat(locale, { style: "percent" }): “15 %” in German and French, “15%” in English.',
    },
    {
      id: 'manual-date-format',
      re: /\.getDate\(\)\s*\+\s*["'`][./-]["'`]\s*\+[^;\n]*\.getMonth\(\)|\$\{[^}]*\.getDate\(\)[^}]*\}[./-]\$\{[^}]*\.getMonth\(\)/g,
      message: 'Hand-built date. Use Intl.DateTimeFormat(locale, …): day/month order, separators and month names differ per locale.',
    },
  ],
};

const SWIFT = {
  exts: ['swift'],
  checks: [
    {
      id: 'hardcoded-currency',
      re: /\\\([^)]+\)\s?(?:€|EUR|CHF|£)|(?:€|£|\$|CHF\s?)\\\(/g,
      message: 'Hardcoded currency formatting. Use value.formatted(.currency(code: "EUR")) or NumberFormatter with numberStyle = .currency.',
    },
    {
      id: 'string-format-decimal',
      re: /String\(format:\s*"%\.\d+f/g,
      message: 'String(format: "%.2f") always uses a decimal point. Use value.formatted(.number.precision(.fractionLength(2))).',
    },
    {
      id: 'fixed-date-format',
      re: /\.dateFormat\s*=\s*"[dMy]/g,
      message: 'A fixed dateFormat ignores the user’s locale. Use date.formatted(date:time:) or setLocalizedDateFormatFromTemplate.',
    },
  ],
};

const KOTLIN = {
  exts: ['kt', 'kts', 'java'],
  checks: [
    {
      id: 'hardcoded-currency',
      re: /\$\{?[\w.]+\}?\s?(?:€|EUR|CHF|£)["\s]|"\s?(?:€|£|CHF)\s?"\s*\+/g,
      message: 'Hardcoded currency formatting. Use NumberFormat.getCurrencyInstance(locale) (or android.icu.number.NumberFormatter).',
    },
    {
      id: 'string-format-decimal',
      re: /String\.format\(\s*"[^"]*%\.\d+f|"%\.\d+f"\.format\(/g,
      message: 'String.format without a Locale picks the default one. Use NumberFormat.getInstance(locale) or String.format(locale, …).',
    },
    {
      id: 'fixed-date-format',
      re: /SimpleDateFormat\(\s*"[dMy][^"]*"\s*\)/g,
      message: 'A fixed date pattern ignores the user’s locale. Use DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(locale).',
    },
  ],
};

const DART = {
  exts: ['dart'],
  checks: [
    {
      id: 'hardcoded-currency',
      re: /\$\{?[\w.]+\}?\s?(?:€|EUR|CHF|£)['"\s]|['"]\s?(?:€|£|CHF)\s?['"]\s*\+/g,
      message: 'Hardcoded currency formatting. Use NumberFormat.simpleCurrency(locale: …) from package:intl.',
    },
    {
      id: 'tostringasfixed-display',
      re: /\.toStringAsFixed\(\s*\d\s*\)/g,
      message: 'toStringAsFixed() always uses a decimal point. For text shown to users, use NumberFormat.decimalPattern(locale).',
    },
  ],
};

const LANGS = [JS, SWIFT, KOTLIN, DART];

export function codeChecksFor(filePath) {
  const ext = filePath.toLowerCase().split('.').pop();
  return LANGS.find((l) => l.exts.includes(ext)) || null;
}

/** Returns issues with { rule, severity, start, end, found, message, fixable: false }. */
export function checkCode(source, filePath) {
  const lang = codeChecksFor(filePath);
  if (!lang) return [];
  const issues = [];
  for (const c of lang.checks) {
    c.re.lastIndex = 0;
    for (const m of source.matchAll(c.re)) {
      // Ignore matches in comments.
      const lineStart = source.lastIndexOf('\n', m.index) + 1;
      const before = source.slice(lineStart, m.index);
      if (/^\s*(\/\/|\*|#)/.test(before)) continue;
      issues.push({
        rule: c.id,
        category: 'code',
        severity: 'warning',
        start: m.index,
        end: m.index + m[0].length,
        found: m[0],
        replacement: null,
        fixable: false,
        message: c.message,
      });
    }
  }
  return issues.sort((a, b) => a.start - b.start);
}
