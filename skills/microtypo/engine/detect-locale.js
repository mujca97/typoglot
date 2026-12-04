import { resolveLocale } from './locales.js';

/**
 * Guess the locale of a file from its path, the way i18n setups name them:
 *   locales/de/common.json · messages/de-CH.json · de.lproj/Localizable.strings
 *   values-fr/strings.xml · values-de-rCH/strings.xml · app_en_GB.arb · fr_FR.po · content/en-gb/about.md
 * Returns { locale, source } or null. `locale` is null when a language is found but not supported
 * (e.g. de-AT, es), so callers can say why a file was skipped.
 */
export function detectLocaleFromPath(filePath) {
  const parts = filePath.split(/[\\/]/).filter(Boolean);
  // Walk from the file name up, so the closest segment wins.
  for (let i = parts.length - 1; i >= 0; i--) {
    const seg = parts[i];
    const candidates = [];
    const base = seg.replace(/\.[^.]+$/, ''); // strip one extension
    // values-de, values-de-rCH (Android)
    let m = seg.match(/^values-([a-z]{2})(?:-r([A-Z]{2}))?$/);
    if (m) candidates.push(m[2] ? `${m[1]}-${m[2]}` : m[1]);
    // de.lproj, de-CH.lproj, en-GB.lproj (Apple)
    m = seg.match(/^([a-z]{2})(?:[-_]([A-Za-z]{2}))?\.lproj$/);
    if (m) candidates.push(m[2] ? `${m[1]}-${m[2]}` : m[1]);
    // de.json, de-CH.yml, fr_FR.po, en-gb (folder)
    m = base.match(/^([a-z]{2})(?:[-_]([A-Za-z]{2}))?$/);
    if (m) candidates.push(m[2] ? `${m[1]}-${m[2]}` : m[1]);
    // app_de.arb, messages_de_CH.properties, Localizable_fr.strings, about.de.md
    m = base.match(/[._]([a-z]{2})(?:[-_]([A-Z]{2}))?$/);
    if (m) candidates.push(m[2] ? `${m[1]}-${m[2]}` : m[1]);
    for (const c of candidates) {
      if (!isLanguage(c.slice(0, 2))) continue;
      return { locale: resolveLocale(c), source: c };
    }
  }
  return null;
}

// Only treat two-letter segments as languages when they are real ISO 639-1 codes people localise into,
// so folders like "ui", "js" or "db" are never mistaken for one.
const LANGS = new Set('ar bg bn ca cs da de el en es et fa fi fr ga he hi hr hu id is it ja ko lt lv ms mt nb nl nn no pl pt ro ru sk sl sq sr sv sw th tr uk ur vi zh'.split(' '));
function isLanguage(code) {
  return LANGS.has(code.toLowerCase());
}

/** <html lang="de-CH"> */
export function detectLocaleFromHtml(source) {
  const m = source.match(/<html[^>]*\slang=["']?([A-Za-z]{2}(?:[-_][A-Za-z]{2})?)/i);
  return m ? { locale: resolveLocale(m[1]), source: m[1] } : null;
}

/** Front matter: lang: de / locale: fr-FR */
export function detectLocaleFromFrontMatter(source) {
  const fm = source.match(/^---\n([\s\S]*?)\n---/);
  if (!fm) return null;
  const m = fm[1].match(/^(?:lang|locale|language):\s*["']?([A-Za-z]{2}(?:[-_][A-Za-z]{2})?)/m);
  return m ? { locale: resolveLocale(m[1]), source: m[1] } : null;
}
