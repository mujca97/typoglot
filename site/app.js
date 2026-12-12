import { fix, check, LOCALES, LOCALE_IDS, RULES, CATEGORIES } from '../skills/typoglot/engine/index.js';

// Change this once the repo is public.
const REPO = 'mujca97/typoglot';

const NB = '\u00A0';
const NN = '\u202F';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const RULE_BY_ID = Object.fromEntries(RULES.map((r) => [r.id, r]));

/** Engine messages name the language ("… in German (Germany).") — the page already shows it. */
const shortMessage = (m) => m.replace(/ in [A-Z][a-z]+(?: [A-Z][a-z]+)? \([^)]*\)(?=[.:])/, '').replace(/ \(\.typoglot\.json\)/, '');
const isSpace = (t) => t !== '' && !/[^\s\u00A0\u202F\u2009]/.test(t);
const catColor = (cat) => `var(--${cat})`;

let locale = 'de-DE';
let slow = 1;

// ---------- text helpers ----------
const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Escape and wrap invisible spaces so they can be revealed. */
function renderText(s) {
  return escapeHtml(s)
    .replace(/\u00A0/g, '<span class="sp">\u00A0</span>')
    .replace(/\u202F/g, '<span class="sp nn">\u202F</span>');
}

/** Show a change in a note: spaces get a visible symbol. */
function symbolize(s) {
  if (!s) return '<span class="sym">∅</span>';
  return escapeHtml(s)
    .replace(/ /g, '<span class="sym">␣</span>')
    .replace(/\u00A0/g, '<span class="sym">⍽</span>')
    .replace(/\u202F/g, '<span class="sym nn">⍽</span>');
}

/** Changed characters for the context diff: spaces become small visible brackets (thin for narrow spaces). */
function markChange(s) {
  return escapeHtml(s)
    .replace(/ /g, '<span class="wsm" title="space"></span>')
    .replace(/\u00A0/g, '<span class="wsm" title="no-break space"></span>')
    .replace(/\u202F/g, '<span class="wsm thin" title="narrow no-break space"></span>');
}

/** An issue as a popover card: the rule's tile and name, the change (mistake struck through, fix after it), and why. */
function issueCard(text, i) {
  const found = text.slice(i.start, i.end);
  return card(i, found, i.replacement != null ? i.replacement : found);
}
/** The card itself: the rule's tile and title, what was there → what it becomes, and why. */
function card({ category, rule, message }, found, fixed) {
  const old = found ? `<del>${markChange(found)}</del>` : '';
  const neu = fixed ? `<ins>${markChange(fixed)}</ins>` : '';
  return `<div class="pop-head"><i class="cat" aria-hidden="true">${CATEGORY_GLYPHS[category] || ''}</i>${escapeHtml(RULE_BY_ID[rule]?.title || rule)}</div><div class="pop-diff">${old}${neu}</div><p class="pop-why">${escapeHtml(shortMessage(message))}</p>`;
}

/** Character diff (LCS). Returns ops: { eq, a, b, aStart, aEnd }. */
function diff(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = [];
  let i = 0;
  let j = 0;
  const push = (eq, ca, cb) => {
    const last = ops[ops.length - 1];
    if (last && last.eq === eq) {
      last.a += ca;
      last.b += cb;
      last.aEnd += ca.length;
    } else ops.push({ eq, a: ca, b: cb, aStart: i, aEnd: i + ca.length });
  };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      push(true, a[i], b[j]);
      i++;
      j++;
    } else if (j < m && (i === n || dp[i][j + 1] >= dp[i + 1][j])) {
      push(false, '', b[j]);
      j++;
    } else {
      push(false, a[i], '');
      i++;
    }
  }
  return ops;
}

/**
 * Turn a before/after pair into segments, grouping character changes that belong to the same issue
 * (so "1299.00 EUR" → "1.299,00 €" is one correction, not five).
 */
function changeSegments(before, after, loc) {
  const ops = diff(before, after);
  const { applied } = fix(before, loc);
  const issues = check(before, loc).filter((x) => x.fixable);
  const groupOf = ops.map((_, k) => k);
  for (const is of issues) {
    const touches = (o) => (o.aStart === o.aEnd ? o.aStart >= is.start && o.aStart <= is.end : o.aStart < Math.max(is.end, is.start + 1) && o.aEnd > is.start);
    const hit = ops.map((o, k) => (!o.eq && touches(o) ? k : -1)).filter((k) => k >= 0);
    if (hit.length > 1) for (let k = hit[0]; k <= hit[hit.length - 1]; k++) groupOf[k] = groupOf[hit[0]];
  }
  const segs = [];
  for (let k = 0; k < ops.length; k++) {
    const o = ops[k];
    const prev = segs[segs.length - 1];
    if (prev && !prev.eq && groupOf[k] === prev.group) {
      prev.a += o.a;
      prev.b += o.b;
      prev.aEnd = o.aEnd;
      continue;
    }
    if (o.eq) segs.push({ eq: true, a: o.a });
    else segs.push({ eq: false, a: o.a, b: o.b, aStart: o.aStart, aEnd: o.aEnd, group: groupOf[k] });
  }
  for (const s of segs) {
    if (s.eq) continue;
    const strict = (x) => (s.aStart === s.aEnd ? x.start <= s.aStart && x.end >= s.aStart : x.start < s.aEnd && Math.max(x.end, x.start + 1) > s.aStart);
    const is =
      issues.find(strict) ||
      applied.find((x) => x.found === s.a && x.replacement === s.b) ||
      applied.find((x) => s.b && x.replacement?.includes(s.b)) ||
      issues.find((x) => Math.abs(x.start - s.aStart) <= 2);
    s.rule = is?.rule || (/\s/.test(s.b) ? 'unit-space' : 'quotes');
    s.message = is?.message || RULE_BY_ID[s.rule]?.summary || '';
    s.category = RULE_BY_ID[s.rule]?.category || 'punctuation';
  }
  return segs;
}

// ---------- toast & copy ----------
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), 1600);
}
async function copy(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    if (!button) return toast('Copied');
    // Morph the label in place: the feedback appears where the user is looking.
    const label = button.dataset.label || (button.dataset.label = button.textContent);
    button.classList.add('copied');
    button.textContent = 'Copied';
    clearTimeout(button.t);
    button.t = setTimeout(() => {
      button.classList.remove('copied');
      button.textContent = label;
    }, 1400);
  } catch {
    toast('Copy failed — select the text instead');
  }
}

/** Crossfade new content in, with a little blur so old and new read as one change. */
function settle(el) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate([{ opacity: 0.35, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], {
    duration: 220,
    easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
  });
}

// ---------- hero glyph wall ----------
const GLYPHS = [
  ['„', 'U+201E', 'German opening quote', 'punctuation'],
  ['“', 'U+201C', 'English opener — German closer', 'punctuation'],
  ['«', 'U+00AB', 'Guillemet: French & Swiss', 'punctuation'],
  ['’', 'U+2019', 'Apostrophe, shaped like a 9', 'punctuation'],
  ['–', 'U+2013', 'En dash: ranges, German dash', 'punctuation'],
  ['—', 'U+2014', 'Em dash: American English', 'punctuation'],
  ['⍽', 'U+00A0', 'No-break space: 5 km, 15 %', 'spacing'],
  ['…', 'U+2026', 'Ellipsis, one character', 'punctuation'],
  ['−', 'U+2212', 'Minus, as wide as plus', 'numbers'],
  ['×', 'U+00D7', 'Times: 50 × 70 cm', 'numbers'],
  ['′', 'U+2032', 'Prime: feet and minutes', 'numbers'],
  ['ß', 'U+00DF', 'Eszett — never in Switzerland', 'styles'],
];
function renderGlyphs() {
  if (!$('.glyph-wall')) return;
  $('.glyph-wall').innerHTML = GLYPHS.map(
    ([g, u, tip, cat], i) =>
      `<div class="glyph" style="--c:${catColor(cat)};animation-delay:${0.25 + i * 0.045}s" tabindex="0" aria-label="${u} ${escapeHtml(tip)}"><span class="n"></span><span class="g">${g}</span><span class="u">${u}</span><span class="tip">${escapeHtml(tip)}</span></div>`,
  ).join('');
}

// ---------- locale switch ----------
const SHORT_NAMES = { 'de-DE': 'German', 'de-CH': 'Swiss', 'en-US': 'US', 'en-GB': 'UK', 'fr-FR': 'French', 'es-ES': 'Spanish', 'it-IT': 'Italian', 'hr-HR': 'Croatian', 'sl-SI': 'Slovenian' };

function renderLocaleSwitch() {
  $('.locale-switch').innerHTML = LOCALE_IDS.map((id) => {
    const l = LOCALES[id];
    return `<button type="button" role="tab" class="locale-btn" data-locale="${id}" aria-selected="${id === locale}" title="${l.name}">${flagBall(id)}<span class="locale-name">${SHORT_NAMES[id]}</span></button>`;
  }).join('');
  $$('.locale-btn').forEach((b) => b.addEventListener('click', () => setLocale(b.dataset.locale)));
  $('.locale-switch').addEventListener('scroll', fadeLocaleEdges, { passive: true });
  $('.locale-cap').textContent = SHORT_NAMES[locale];
  fitLocaleSwitch();
}

/** The names-and-flags strip when it fits on one line; just the flags, with the name above, when it doesn't. */
function fitLocaleSwitch() {
  const section = $('#demo');
  const strip = $('.locale-switch');
  section.classList.remove('flags');
  section.classList.toggle('flags', strip.scrollWidth > strip.clientWidth + 1);
  showSelectedFlag(false);
  fadeLocaleEdges();
}

/** Fade the strip's edge on each side that has more flags past it. */
function fadeLocaleEdges() {
  const strip = $('.locale-switch');
  const max = strip.scrollWidth - strip.clientWidth;
  strip.classList.toggle('more-l', max > 1 && strip.scrollLeft > 1);
  strip.classList.toggle('more-r', max > 1 && strip.scrollLeft < max - 1);
}

/** Scroll the strip (only sideways, never the page) so the chosen flag is in full view. */
function showSelectedFlag(smooth = true) {
  const strip = $('.locale-switch');
  const btn = $('.locale-btn[aria-selected="true"]', strip);
  if (!btn || strip.scrollWidth <= strip.clientWidth + 1) return;
  const room = 40; // keep a neighbour peeking past the fade, so it's clear the row goes on
  const left = btn.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft;
  const right = left + btn.offsetWidth;
  let to = strip.scrollLeft;
  if (left - room < to) to = left - room;
  else if (right + room > to + strip.clientWidth) to = right + room - strip.clientWidth;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  strip.scrollTo({ left: Math.max(0, to), behavior: smooth && !reduce ? 'smooth' : 'auto' });
}

function setLocale(id) {
  locale = id;
  $$('.locale-btn').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.locale === id)));
  $('.locale-cap').textContent = SHORT_NAMES[id];
  showSelectedFlag();
  hideDemoPop();
  renderDemo();
  settle($('.demo'));
  play();
  renderRules();
  if (!checkerTouched) setCheckerLocale(id);
}

// ---------- demo ----------
const DEMO = {
  'de-DE': {
    path: 'locales/de/checkout.json',
    rows: [
      ['checkout.title', 'Bestellung bestätigt!', 'title'],
      ['checkout.product', 'Poster "Swiss Style" - 50x70 cm'],
      ['checkout.delivery', 'Lieferung in 3-5 Werktagen, z.B. am 9. Dezember'],
      ['checkout.discount', 'Rabatt: -15%'],
      ['checkout.total', 'Gesamt: EUR 1299.00', 'total'],
      ['checkout.help', "Fragen? Schreib an Anna's Team - wir antworten in 24h..."],
    ],
  },
  'de-CH': {
    path: 'locales/de-CH/checkout.json',
    rows: [
      ['checkout.title', 'Bestellung bestätigt!', 'title'],
      ['checkout.product', 'Poster "Swiss Style" - 50x70 cm'],
      ['checkout.delivery', 'Lieferung in 3-5 Werktagen an die Bahnhofstraße'],
      ['checkout.discount', 'Rabatt: -15 %'],
      ['checkout.total', 'Total: 1299.00 CHF', 'total'],
      ['checkout.help', 'Freundliche Grüße - Ihr Team...'],
    ],
  },
  'en-US': {
    path: 'locales/en-US/checkout.json',
    rows: [
      ['checkout.title', 'Order confirmed!', 'title'],
      ['checkout.product', 'Poster "Swiss Style", 50x70 cm'],
      ['checkout.delivery', 'Arrives in 3-5 business days'],
      ['checkout.discount', 'Discount: -15 %'],
      ['checkout.total', 'Total: 1299.00 USD', 'total'],
      ['checkout.help', "Questions? Write to Ms Lee - we'll reply within a day..."],
    ],
  },
  'en-GB': {
    path: 'locales/en-GB/checkout.json',
    rows: [
      ['checkout.title', 'Order confirmed!', 'title'],
      ['checkout.product', 'Poster "Swiss Style", 50x70 cm'],
      ['checkout.delivery', 'Arrives in 3-5 working days'],
      ['checkout.discount', 'Discount: -15 %'],
      ['checkout.total', 'Total: GBP 1299.00', 'total'],
      ['checkout.help', "Questions? Write to Ms. Lee - we'll reply within a day..."],
    ],
  },
  'fr-FR': {
    path: 'locales/fr/checkout.json',
    rows: [
      ['checkout.title', 'Commande confirmée!', 'title'],
      ['checkout.product', 'Affiche "Swiss Style", 50x70 cm'],
      ['checkout.delivery', 'Livraison au 2ème étage sous 3-5 jours ouvrés'],
      ['checkout.discount', 'Remise: -15%'],
      ['checkout.total', 'Total: 1299.00 EUR', 'total'],
      ['checkout.help', 'Des questions? Écrivez-nous - réponse sous 24h...'],
    ],
  },
  'es-ES': {
    path: 'locales/es/checkout.json',
    rows: [
      ['checkout.title', 'Pedido confirmado!', 'title'],
      ['checkout.product', 'Póster "Swiss Style", 50x70 cm'],
      ['checkout.delivery', 'Entrega en el 2º piso en 3-5 días laborables'],
      ['checkout.discount', 'Descuento: -15%'],
      ['checkout.total', 'Total: EUR 1299.00', 'total'],
      ['checkout.help', 'Preguntas? Escríbenos - respondemos en 24h...'],
    ],
  },
  'it-IT': {
    path: 'locales/it/checkout.json',
    rows: [
      ['checkout.title', "E' tutto confermato!", 'title'],
      ['checkout.product', 'Poster "Swiss Style" - 50x70 cm'],
      ['checkout.delivery', 'Consegna in 3-5 giorni lavorativi, il 9 dicembre'],
      ['checkout.discount', 'Sconto: -15 %'],
      ['checkout.total', 'Totale: EUR 1299.00', 'total'],
      ['checkout.help', "Domande? Scrivici - rispondiamo in 24h perche' ci teniamo..."],
    ],
  },
  'hr-HR': {
    path: 'locales/hr/checkout.json',
    rows: [
      ['checkout.title', 'Narudžba je potvrđena !', 'title'],
      ['checkout.product', 'Poster "Swiss Style" - 50x70 cm'],
      ['checkout.delivery', 'Dostava od 3-5 radnih dana, najkasnije 12.12.2026'],
      ['checkout.discount', 'Popust: -15%'],
      ['checkout.total', 'Ukupno: EUR 1299.00', 'total'],
      ['checkout.help', 'Pitanja? Pišite nam - Typo d.o.o. odgovara u 24h...'],
    ],
  },
  'sl-SI': {
    path: 'locales/sl/checkout.json',
    rows: [
      ['checkout.title', 'Naročilo je potrjeno !', 'title'],
      ['checkout.product', 'Plakat "Swiss Style" - 50x70 cm'],
      ['checkout.delivery', 'Dostava v 3-5 delovnih dneh, najpozneje 12.12.2026'],
      ['checkout.discount', 'Popust: -15%'],
      ['checkout.total', 'Skupaj: €1,299.00', 'total'],
      ['checkout.help', 'Vprašanja? Pišite nam - Typo d.o.o. odgovori v 24h...'],
    ],
  },
};

/**
 * Language rules change words (Anna's → Annas, Straße → Strasse): widen their marks to the whole word,
 * so a dropped apostrophe shows as a highlighted word, not an empty sliver.
 */
function wholeWords(segs) {
  const out = segs.map((s) => ({ ...s }));
  out.forEach((s, k) => {
    if (s.eq || s.category !== 'styles') return;
    const prev = out[k - 1];
    const next = out[k + 1];
    if (prev?.eq) {
      const m = prev.a.match(/[\p{L}\p{N}]+$/u);
      if (m) {
        prev.a = prev.a.slice(0, -m[0].length);
        s.a = m[0] + s.a;
        s.b = m[0] + s.b;
      }
    }
    if (next?.eq) {
      const m = next.a.match(/^[\p{L}\p{N}]+/u);
      if (m) {
        next.a = next.a.slice(m[0].length);
        s.a += m[0];
        s.b += m[0];
      }
    }
  });
  return out.filter((s) => !s.eq || s.a);
}

function renderDemo() {
  const data = DEMO[locale];
  if ($('#demo-path')) $('#demo-path').textContent = data.path;
  let n = 0;
  demoSegs = [];
  const notes = [];
  const counts = {};
  const before = [];
  const after = [];
  for (const [key, text, cls = ''] of data.rows) {
    const fixed = fix(text, locale).text;
    const segs = wholeWords(changeSegments(text, fixed, locale));
    let b = '';
    let a = '';
    for (const s of segs) {
      if (s.eq) {
        b += renderText(s.a);
        a += renderText(s.a);
        continue;
      }
      n++;
      counts[s.category] = (counts[s.category] || 0) + 1;
      const c = catColor(s.category);
      const tip = escapeHtml(shortMessage(s.message));
      const k = demoSegs.push(s) - 1;
      b += s.a
        ? `<span class="mark" data-k="${k}" style="--c:${c}" data-tip="${tip}">${renderText(s.a)}</span>`
        : `<span class="mark zero" data-k="${k}" style="--c:${c}" data-tip="${tip}">‸</span>`;
      // Spaces are invisible, so the After card doesn't tint them (a tinted sliver reads as a glitch).
      const cls = ['swap', s.a ? '' : 'zero', isSpace(s.b) ? 'ws' : ''].filter(Boolean).join(' ');
      a += `<span class="${cls}" data-n="${n}" data-k="${k}" style="--c:${c}" data-tip="${tip}"><span class="old">${renderText(s.a)}</span><span class="new">${renderText(s.b)}</span></span>`;
      notes.push(
        `<li data-n="${n}"><span class="num">${n}</span><span class="what"><span class="chg">${symbolize(s.a)} → ${symbolize(s.b)}</span><br><span class="cat" style="--c:${c}"></span>${escapeHtml(RULE_BY_ID[s.rule]?.title || s.rule)}</span></li>`,
      );
    }
    const row = (inner) => `<div class="app-row ${cls}"><span class="app-key">${key}</span><div class="app-val" lang="${locale}">${inner}</div></div>`;
    before.push(row(b));
    after.push(row(a));
  }
  $('#demo-before').innerHTML = before.join('');
  $('#demo-after').innerHTML = after.join('');
  if ($('#demo-notes')) $('#demo-notes').innerHTML = notes.join('');
  const parts = Object.keys(CATEGORIES)
    .filter((c) => counts[c])
    .map((c) => `${counts[c]} ${CATEGORIES[c].title.toLowerCase()}`);
  if ($('#demo-summary')) $('#demo-summary').textContent = `${n} corrections — ${parts.join(' · ')}`;
}

/*
 * The After card fixes itself as if someone were editing it: a caret jumps to each mistake,
 * selects it, and types the fix one character at a time.
 *
 *    0ms   caret appears at the top of the card
 *  each    caret moves to the mistake (220ms) → selected (180ms) → fix typed (40ms a character)
 *  end     caret blinks, then fades out
 */
const TYPING = { start: 300, move: 220, select: 180, perChar: 40, settle: 60, linger: 1400 };
let editRun = { live: false };

function play() {
  editRun.live = false;
  const run = (editRun = { live: true });
  const screen = $('#demo-after');
  const swaps = $$('.swap', screen);
  swaps.forEach((s) => s.classList.remove('on', 'sel', 'typing'));
  $('.edit-caret', screen)?.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    swaps.forEach((s) => s.classList.add('on'));
    return;
  }
  const wait = (ms) => new Promise((ok, stop) => setTimeout(() => (run.live ? ok() : stop(run)), ms * slow));
  const caret = document.createElement('span');
  caret.className = 'edit-caret';
  caret.setAttribute('aria-hidden', 'true');
  screen.appendChild(caret);
  const moveTo = (el, end) => {
    const r = el.getBoundingClientRect();
    const box = screen.getBoundingClientRect();
    caret.style.left = `${(end ? r.right : r.left) - box.left}px`;
    caret.style.top = `${r.top - box.top + (r.height - caret.offsetHeight) / 2}px`;
  };
  const type = async (s) => {
    const oldEl = $('.old', s);
    const newEl = $('.new', s);
    caret.classList.remove('typing');
    moveTo(oldEl);
    await wait(TYPING.move);
    s.classList.add('sel');
    await wait(TYPING.select);
    s.classList.replace('sel', 'on');
    const n = Math.max(1, newEl.textContent.length);
    const t = n * TYPING.perChar * slow;
    for (const el of [s, caret]) {
      el.style.setProperty('--n', n);
      el.style.setProperty('--t', `${t}ms`);
    }
    s.classList.add('typing');
    moveTo(newEl);
    void caret.offsetWidth;
    caret.classList.add('typing');
    moveTo(newEl, true);
    await wait(n * TYPING.perChar + TYPING.settle);
    s.classList.remove('typing');
  };
  (async () => {
    caret.style.left = '18px';
    caret.style.top = '18px';
    await wait(TYPING.start);
    caret.classList.add('show');
    for (const s of swaps) await type(s);
    caret.classList.remove('typing');
    caret.classList.add('idle');
    await wait(TYPING.linger);
    caret.classList.remove('show', 'idle');
  })().catch((stopped) => {
    if (stopped !== run) throw stopped;
    caret.remove();
  });
}

// ---------- one input, every language ----------
/*
 * Each rule is typed once; every card is the engine's fix for one language. Languages that write it
 * the same way share a card, so the differences stand out.
 */
// [name, the sign on its tile, rule colour, what is typed (per language where it differs)]
const SPECIMENS = [
  ['Quotes', '„A“', 'punctuation', () => '"Hello"'],
  ['Inner quotes', '‚a‘', 'punctuation', () => `"say 'hi'"`],
  ['Dash', '–', 'punctuation', () => 'A - B - C'],
  ['From … to', 'bis', 'punctuation', (l) => `${l.rangeWords.from[0]} 9-17`],
  ['Question', '¿', 'punctuation', () => 'Ready?'],
  ['Price', '€', 'numbers', (l) => `1299.50 ${l.defaultCurrency}`],
  ['Decimal', '3,5', 'numbers', () => '3.5 km'],
  ['Percent', '%', 'spacing', () => '15%'],
  ['Exclamation', '¡', 'spacing', () => 'Wow!'],
  ['Eszett', 'ß', 'styles', () => 'Straße'],
];
let specimen = 0;

/** The fixed text with each change tinted in the rule's colour; an added space shows as a small slot. */
function highlightFix(input, out) {
  return diff(input, out)
    .map((o) => {
      if (o.eq) return renderText(o.b);
      if (!o.b) return '';
      if (isSpace(o.b)) return `<span class="chg ws" title="${o.b === '\u202F' ? 'narrow no-break space' : 'no-break space'}">${o.b}</span>`;
      return `<span class="chg">${renderText(o.b)}</span>`;
    })
    .join('');
}

function renderSpecimenSwitch() {
  const tiles = $('.rule-tiles');
  if (!tiles) return;
  tiles.innerHTML = SPECIMENS.map(
    ([label, glyph, cat], i) =>
      `<button type="button" class="rule-tile" style="--c:${catColor(cat)}" aria-pressed="${i === specimen}" data-i="${i}"><span class="g" aria-hidden="true">${escapeHtml(glyph)}</span><span class="n">${escapeHtml(label)}</span></button>`,
  ).join('');
  $$('.rule-tile', tiles).forEach((b) =>
    b.addEventListener('click', () => {
      specimen = Number(b.dataset.i);
      $$('.rule-tile', tiles).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      renderSpecimen();
    }),
  );
}

function renderSpecimen() {
  const grid = $('#spec-grid');
  if (!grid) return;
  const [, , cat, raw] = SPECIMENS[specimen];
  // What a visitor would type: the English form, with EUR for the price.
  $('#spec-typed').textContent = raw({ rangeWords: { from: ['from'] }, defaultCurrency: 'EUR' });
  const groups = new Map();
  for (const id of LOCALE_IDS) {
    const input = raw(LOCALES[id]);
    const out = fix(input, id).text;
    const key = `${input}\u0000${out}`;
    if (!groups.has(key)) groups.set(key, { input, out, ids: [] });
    groups.get(key).ids.push(id);
  }
  grid.innerHTML = [...groups.values()]
    .map(({ input, out, ids }, i) => {
      const same = out === input;
      const langs = ids.map((id) => `<span>${flagBall(id)}${SHORT_NAMES[id]}</span>`).join('');
      return `<article class="spec-card${same ? ' same' : ''}" style="--c:${catColor(cat)};--i:${i}">
        <div class="spec-out" lang="${ids[0]}">${highlightFix(input, out)}</div>
        ${same ? '<div class="spec-ok">Already correct</div>' : ''}
        <div class="spec-langs">${langs}</div>
      </article>`;
    })
    .join('');
}

// ---------- rules ----------
function exampleFor(rule) {
  const ex = rule.examples || {};
  const loc = !rule.locales || rule.locales.includes(locale) ? locale : rule.locales[0];
  const pair = ex[loc] || ex['*'] || Object.values(ex)[0];
  if (!pair) return null;
  const wrong = pair[0];
  const right = rule.fixable ? fix(wrong, loc).text : pair[1];
  return { loc, wrong, right };
}

function renderRules() {
  if (!$('#chapters')) return;
  $('#rule-count').textContent = RULES.length;
  $('#chapters').innerHTML = Object.entries(CATEGORIES)
    .map(([cat, meta]) => {
      const rules = RULES.filter((r) => r.category === cat);
      const cards = rules
        .map((r) => {
          const ex = exampleFor(r);
          const langs = r.locales ? r.locales.map((id) => LOCALES[id].flag).join(' ') : 'All languages';
          const note = ex && ex.loc !== locale ? ` <span class="langs">(${ex.loc})</span>` : '';
          return `<article class="rule" style="--c:${catColor(cat)}" data-tab="${meta.title}">
            <h4>${escapeHtml(r.title)}</h4>
            <p>${escapeHtml(r.summary)}</p>
            ${ex ? `<div class="ex" lang="${ex.loc}"><span class="no">${renderText(ex.wrong)}</span><span class="yes">${renderText(ex.right)}</span></div>` : ''}
            <span class="langs">${langs}${note}</span>
          </article>`;
        })
        .join('');
      return `<section class="chapter" style="--c:${catColor(cat)}"><div class="chapter-head"><span class="bar"></span><h3>${meta.title}</h3><span class="count">${rules.length} rules</span></div><div class="rule-grid">${cards}</div></section>`;
    })
    .join('');
}

// ---------- checker ----------
const SAMPLES = {
  'de-DE': 'Hallo Anna,\n\ndanke für deine Bestellung! Dein Poster "Swiss Style" (50x70 cm) ist unterwegs - Lieferung in 3-5 Werktagen, z.B. am 9. Dezember.\n\nGesamt: EUR 1299.00 (inkl. -15% Rabatt)\nFragen? Schreib an Anna\'s Team, wir sind von 9-17 Uhr erreichbar...',
  'de-CH': 'Grüezi Anna\n\nIhre Bestellung "Swiss Style" ist bestätigt - Lieferung in 3-5 Werktagen an die Bahnhofstraße 12.\n\nTotal: 1299.50 CHF\nFreundliche Grüße, Ihr Team...',
  'en-US': 'Hi Anna,\n\nThanks for your order! Your "Swiss Style" poster (50x70 cm) is on its way - it\'ll arrive in 3-5 business days.\n\nTotal: 1299.00 USD (incl. -15 % off)\nQuestions? Write to Ms Lee, we\'re here from 9-5...',
  'en-GB': 'Hi Anna,\n\nThanks for your order! Your "Swiss Style" poster (50x70 cm) is on its way - it\'ll arrive in 3-5 working days.\n\nTotal: GBP 1299.00 (incl. -15 % off)\nQuestions? Write to Ms. Lee, we\'re here from 9-5...',
  'es-ES': 'Hola, Ana:\n\nGracias por tu pedido! Tu póster "Swiss Style" (50x70 cm) ya está en camino - llegará al 2º piso en 3-5 días laborables.\n\nTotal: EUR 1299.00 (descuento de -15%)\nTienes preguntas? Estamos aquí de 9-17 h...',
  'it-IT': "Ciao Anna,\n\ngrazie per il tuo ordine! Il tuo poster \"Swiss Style\" (50x70 cm) e' in viaggio - arrivera' in 3-5 giorni lavorativi.\n\nTotale: EUR 1299.00 (sconto del -15 %)\nDomande? Siamo qui da lunedi' a venerdi', perche' ci teniamo...",
  'hr-HR': 'Bok Ana,\n\nhvala na narudžbi! Tvoj poster "Swiss Style" (50x70 cm) je na putu - stiže za 3-5 radnih dana, najkasnije 12.12.2026.\n\nUkupno: EUR 1299.00 (uklj. -15% popusta)\nPitanja? Typo d.o.o. je tu od 9-17 h...',
  'sl-SI': 'Živjo Ana,\n\nhvala za naročilo! Tvoj plakat "Swiss Style" (50x70 cm) je na poti - prispe v 3-5 delovnih dneh, najpozneje 12.12.2026.\n\nSkupaj: €1,299.00 (vklj. -15% popusta)\nVprašanja? Typo d.o.o. je tu od 9-17 h...',
  'fr-FR': 'Bonjour Anna,\n\nMerci pour votre commande! Votre affiche "Swiss Style" (50x70 cm) est en route - livraison au 2ème étage sous 3-5 jours ouvrés.\n\nTotal: 1299.00 EUR (remise de -15%)\nDes questions? Nous sommes là de 9-17 h...',
};
let checkerTouched = false;
/** The checker's last result, for the popover cards. */
let checkerIssues = { text: '', issues: [] };

/** Show an issue's card under its mark in the preview (above it when there is no room below). */
function showIssuePop(hit) {
  const pop = $('#issue-pop');
  const i = checkerIssues.issues[hit.dataset.k];
  if (!i) return;
  $$('#check-preview .hit.active').forEach((h) => h !== hit && h.classList.remove('active'));
  hit.classList.add('active');
  pop.style.setProperty('--c', catColor(i.category));
  pop.innerHTML = issueCard(checkerIssues.text, i);
  placePop(pop, hit);
}
/** Put a card under its mark (above, if there's no room below), kept inside its box. */
function placePop(pop, hit) {
  const host = pop.offsetParent.getBoundingClientRect();
  const r = hit.getClientRects()[0] || hit.getBoundingClientRect();
  const w = pop.offsetWidth;
  const h = pop.offsetHeight;
  let x = r.left + r.width / 2 - host.left - w / 2;
  x = Math.max(8, Math.min(x, host.width - w - 8));
  const below = r.bottom + 8 + h < innerHeight;
  pop.style.left = `${x}px`;
  pop.style.top = `${below ? r.bottom - host.top + 8 : r.top - host.top - h - 8}px`;
  pop.style.setProperty('--ox', `${r.left + r.width / 2 - host.left - x}px`);
  pop.classList.toggle('above', !below);
  pop.classList.add('show');
}
function hideIssuePop() {
  $('#issue-pop')?.classList.remove('show');
  $$('#check-preview .hit.active').forEach((h) => h.classList.remove('active'));
}

function runChecker() {
  const text = $('#check-text').value;
  const loc = $('#check-locale').value;
  const issues = check(text, loc);
  // Non-overlapping hits for the preview.
  const shown = [];
  for (const i of issues) if (!shown.some((s) => i.start < Math.max(s.end, s.start + 1) && Math.max(i.end, i.start + 1) > s.start)) shown.push(i);
  let html = '';
  let pos = 0;
  shown.forEach((i) => {
    const k = issues.indexOf(i);
    html += renderText(text.slice(pos, i.start));
    const c = catColor(i.category);
    html +=
      i.start === i.end
        ? `<span class="hit zero" data-k="${k}" style="--c:${c}" tabindex="0" aria-label="${escapeHtml(RULE_BY_ID[i.rule]?.title || i.rule)}"></span>`
        : `<span class="hit" data-k="${k}" style="--c:${c}" tabindex="0">${renderText(text.slice(i.start, i.end))}</span>`;
    pos = i.end;
  });
  html += renderText(text.slice(pos));
  $('#check-preview').innerHTML = html || '<span style="color:var(--faint)">Your text appears here.</span>';

  checkerIssues = { text, issues };
  hideIssuePop();

  const errors = issues.filter((i) => i.severity !== 'info').length;
  $('#check-score').innerHTML = !text.trim() ? '—' : errors ? `<span class="bad">${issues.length} issue${issues.length === 1 ? '' : 's'}</span>` : `<span class="good">✓ ${issues.length ? `${issues.length} suggestion${issues.length === 1 ? '' : 's'}` : 'All good'}</span>`;
}

/** Rule categories in the order the checker groups them, named as in the legend. */
const CATEGORY_NAMES = { punctuation: 'Punctuation', spacing: 'Spacing', numbers: 'Numbers & money', styles: 'Language rules' };

/** Each rule category's sign, shown on a glossy tile in the legend and the checker's issue list. */
const CATEGORY_GLYPHS = {
  punctuation: '<span class="lift-q">„</span>',
  spacing: '<span class="lift-s">␣</span>',
  numbers: '€',
  styles: 'é',
};

/** Each language's flag as a small glossy sphere, drawn in CSS (.flag-ball.f-*). */
const FLAG_CODES = { 'de-DE': 'de', 'de-CH': 'ch', 'en-US': 'us', 'en-GB': 'uk', 'fr-FR': 'fr', 'es-ES': 'es', 'it-IT': 'it', 'hr-HR': 'hr', 'sl-SI': 'si' };
function flagBall(id) {
  return `<span class="flag-ball f-${FLAG_CODES[id]}" aria-hidden="true"></span>`;
}

/**
 * Switch the checker's language. The sample text in that language loads with it, unless the
 * visitor has typed or pasted their own text: then the text stays and is checked in the new language.
 */
function setCheckerLocale(id) {
  $('#check-locale').value = id;
  const l = LOCALES[id];
  $('.lang-flag').innerHTML = flagBall(id);
  $('.lang-name').textContent = l.name;
  $$('.lang-option').forEach((o) => o.setAttribute('aria-selected', String(o.dataset.value === id)));
  const text = $('#check-text');
  if (!checkerTouched || !text.value.trim()) {
    text.value = SAMPLES[id];
    checkerTouched = false;
  }
  runChecker();
  settle($('.checker'));
}

function setupLanguageMenu() {
  const menu = $('.lang-menu');
  const trigger = $('#lang-trigger');
  const list = $('#lang-list');
  list.innerHTML = LOCALE_IDS.map(
    (id) =>
      `<li class="lang-option" role="option" id="opt-${id}" data-value="${id}" aria-selected="false"><span class="lang-flag">${flagBall(id)}</span><span>${LOCALES[id].name}</span><svg class="lang-check" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2 5 8.6 9.5 3.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></li>`,
  ).join('');
  const options = $$('.lang-option', list);
  let active = 0;

  const highlight = (i) => {
    active = (i + options.length) % options.length;
    options.forEach((o, k) => o.classList.toggle('active', k === active));
    list.setAttribute('aria-activedescendant', options[active].id);
    options[active].scrollIntoView({ block: 'nearest' });
  };
  const open = (fromKeyboard) => {
    menu.classList.add('open');
    // Keyboard opens instantly; animation is for pointer use only.
    menu.classList.toggle('instant', !!fromKeyboard);
    trigger.setAttribute('aria-expanded', 'true');
    highlight(LOCALE_IDS.indexOf($('#check-locale').value));
    list.focus({ preventScroll: true });
  };
  const close = (refocus = true) => {
    if (!menu.classList.contains('open')) return;
    menu.classList.remove('open');
    trigger.setAttribute('aria-expanded', 'false');
    if (refocus) trigger.focus({ preventScroll: true });
  };
  const choose = (i) => {
    const id = options[i].dataset.value;
    close();
    if (id !== $('#check-locale').value) setCheckerLocale(id);
  };

  trigger.addEventListener('click', (e) => (menu.classList.contains('open') ? close() : open(e.detail === 0)));
  trigger.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      open(true);
    }
  });
  list.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') highlight(active + 1);
    else if (e.key === 'ArrowUp') highlight(active - 1);
    else if (e.key === 'Home') highlight(0);
    else if (e.key === 'End') highlight(options.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') choose(active);
    else if (e.key === 'Escape' || e.key === 'Tab') return close(e.key === 'Escape');
    else return;
    e.preventDefault();
  });
  options.forEach((o, i) => {
    o.addEventListener('pointermove', () => active !== i && highlight(i));
    o.addEventListener('click', () => choose(i));
  });
  document.addEventListener('pointerdown', (e) => {
    if (!menu.contains(e.target)) close(false);
  });
}

/* Touch screens can't hover the demo's marks, so a tap opens the same card as in the checker. */
let demoSegs = [];
const touch = matchMedia('(hover: none)');
function showDemoPop(mark) {
  const s = demoSegs[mark.dataset.k];
  if (!s) return;
  hideDemoPop();
  const pop = $('#demo-pop');
  mark.classList.add('tapped');
  pop.style.setProperty('--c', catColor(s.category));
  pop.innerHTML = card(s, s.a, s.b);
  placePop(pop, mark);
}
function hideDemoPop() {
  $('#demo-pop')?.classList.remove('show');
  $$('.demo .tapped').forEach((m) => m.classList.remove('tapped'));
}
function setupDemoTaps() {
  document.addEventListener('click', (e) => {
    if (!touch.matches) return;
    const mark = e.target.closest?.('.demo [data-k]');
    if (mark && !mark.classList.contains('tapped')) showDemoPop(mark);
    else hideDemoPop();
  });
  addEventListener('resize', hideDemoPop);
}

function setupChecker() {
  // Issue cards: on hover or keyboard focus of a mark in the preview; a tap toggles them on touch screens.
  const preview = $('#check-preview');
  preview.addEventListener('pointerover', (e) => {
    const hit = e.target.closest('.hit');
    if (hit && e.pointerType === 'mouse') showIssuePop(hit);
  });
  preview.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && hideIssuePop());
  preview.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'mouse' && e.target.closest('.hit') && !e.relatedTarget?.closest?.('.hit')) hideIssuePop();
  });
  preview.addEventListener('focusin', (e) => e.target.closest('.hit') && showIssuePop(e.target.closest('.hit')));
  preview.addEventListener('focusout', hideIssuePop);
  // A tap focuses the mark before its click arrives, and the focus already opens the card: so whether
  // the tap should open or close it is decided on touch-down, before focus changes anything.
  let down = { mouse: false, open: null };
  preview.addEventListener('pointerdown', (e) => {
    const hit = e.target.closest('.hit');
    down = { mouse: e.pointerType === 'mouse', open: hit?.classList.contains('active') && $('#issue-pop').classList.contains('show') ? hit : null };
  });
  preview.addEventListener('click', (e) => {
    if (down.mouse) return; // a mouse already opens and closes the cards by hovering
    const hit = e.target.closest('.hit');
    if (hit && hit !== down.open) showIssuePop(hit);
    else hideIssuePop();
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && hideIssuePop());
  preview.addEventListener('scroll', hideIssuePop);
  const sel = $('#check-locale');
  sel.innerHTML = LOCALE_IDS.map((id) => `<option value="${id}">${LOCALES[id].name}</option>`).join('');
  setupLanguageMenu();
  let t;
  $('#check-text').addEventListener('input', () => {
    checkerTouched = true;
    clearTimeout(t);
    t = setTimeout(runChecker, 120);
  });
  setCheckerLocale(locale);
  $('#check-fix').addEventListener('click', () => {
    const r = fix($('#check-text').value, sel.value);
    $('#check-text').value = r.text;
    runChecker();
    settle($('.checker'));
    toast(r.applied.length ? `Fixed ${r.applied.length} issue${r.applied.length === 1 ? '' : 's'}` : 'Nothing to fix');
  });
  $('#check-copy').addEventListener('click', (e) => copy(fix($('#check-text').value, sel.value).text, e.currentTarget));
}

// ---------- wiring ----------
function setupGlobal() {
  for (const el of $$('code')) el.textContent = el.textContent.replace('mujca97/typoglot', REPO);
  for (const a of $$('a[data-repo]')) a.href = `https://github.com/${REPO}`;
  $$('.copy').forEach((b) => b.addEventListener('click', () => copy($(b.dataset.copy).textContent, b)));
  $$('.prompts code').forEach((c) => {
    c.style.cursor = 'copy';
    c.addEventListener('click', () => copy(c.textContent));
  });
  $$('.show-invisible').forEach((box) =>
    box.addEventListener('change', () => {
      document.body.classList.toggle('show-invisible', box.checked);
      $$('.show-invisible').forEach((b) => (b.checked = box.checked));
    }),
  );
  $('#replay')?.addEventListener('click', play);
  $('#slow')?.addEventListener('click', (e) => {
    slow = slow === 1 ? 4 : 1;
    const b = e.currentTarget;
    b.setAttribute('aria-pressed', String(slow !== 1));
    b.firstChild.textContent = slow === 1 ? '1× ' : '¼× ';
    document.documentElement.style.setProperty('--slow', slow);
    play();
  });
  // Play the demo the first time it scrolls into view.
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        // On the first load in a tab the section is still rising in (style.css, "Opening"): start once it has settled.
        const opened = document.documentElement.classList.contains('opened');
        setTimeout(play, opened ? 0 : Math.max(0, 1100 - performance.now()));
      }
    },
    { threshold: 0.35 },
  );
  io.observe($('.demo'));
}

/**
 * Glass reflection: glossy buttons and the logo tile glow from inside the edge on the cursor's side.
 * Mouse and trackpad only; touch has no hover. The logo tile reacts while the whole wordmark is hovered.
 */
function setupGlass() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  for (const el of $$('.cta, .cta-quiet, .copy, .ctl, .lang-trigger, .wm-tile')) {
    const host = el.closest('.wordmark') || el;
    const place = (e) => {
      const r = el.getBoundingClientRect();
      const nx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2));
      const ny = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2));
      el.style.setProperty('--nx', nx.toFixed(3));
      el.style.setProperty('--ny', ny.toFixed(3));
    };
    host.addEventListener('pointerenter', (e) => {
      place(e);
      el.classList.add('lit');
    });
    host.addEventListener('pointermove', place);
    host.addEventListener('pointerleave', () => el.classList.remove('lit'));
  }
}

/**
 * Light or dark. index.html sets data-theme before the first paint; this keeps it in step with the
 * system setting until the visitor picks one with the header button, which is then remembered.
 */
function setupTheme() {
  const root = document.documentElement;
  const btn = $('#theme-toggle');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const stored = () => {
    try { return localStorage.getItem('typoglot-theme'); } catch { return null; }
  };
  const set = (theme) => {
    root.dataset.theme = theme;
    btn.setAttribute('aria-pressed', String(theme === 'dark'));
  };
  // One crossfade of the whole page where the browser can; an instant switch otherwise
  const apply = (theme, fade) => {
    if (fade && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(() => set(theme));
    } else set(theme);
  };
  apply(stored() || (system.matches ? 'dark' : 'light'));
  system.addEventListener('change', (e) => {
    if (!stored()) apply(e.matches ? 'dark' : 'light', true);
  });
  btn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    // Back to the system's choice: forget the override, so it follows the system again
    try {
      if (next === (system.matches ? 'dark' : 'light')) localStorage.removeItem('typoglot-theme');
      else localStorage.setItem('typoglot-theme', next);
    } catch {}
    apply(next, true);
  });
}

renderGlyphs();
renderLocaleSwitch();
renderDemo();
renderSpecimenSwitch();
renderSpecimen();
renderRules();
setupChecker();
setupDemoTaps();
let demoWidth = 0;
new ResizeObserver(([e]) => {
  // only a change in width can change whether the names fit
  if (e.contentRect.width !== demoWidth) (demoWidth = e.contentRect.width), fitLocaleSwitch();
}).observe($('#demo'));
document.fonts?.ready.then(fitLocaleSwitch);
setupGlobal();
setupGlass();
setupTheme();
