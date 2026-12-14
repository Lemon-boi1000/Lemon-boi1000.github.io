// Project test suite. Zero dependencies. Append new checks to `checks`.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');
const read = (f) => (existsSync(join(root, f)) ? readFileSync(join(root, f), 'utf8') : null);
const html = read('index.html');
const css = read('styles.css') ?? '';
const count = (re, s = html) => (s.match(re) ?? []).length;

// Each check returns an array of failure strings (empty = pass).
const checks = [
  ['index.html exists', () => (html === null ? ['index.html missing'] : [])],
  ['document structure', () => {
    const f = [];
    if (!/<html[^>]*\slang="en"/.test(html)) f.push('<html lang="en"> missing');
    if (count(/<h1[\s>]/g) !== 1) f.push('need exactly one <h1>');
    if (count(/<header[\s>]/g) !== 1) f.push('need exactly one <header>');
    if (count(/<main id="main"[\s>]/g) !== 1) f.push('need exactly one <main id="main">');
    if (count(/<footer[\s>]/g) !== 1) f.push('need exactly one <footer>');
    return f;
  }],
  ['head metadata', () => {
    const tags = [
      ['<title>', /<title>[^<]+<\/title>/],
      ['meta description', /<meta[^>]+name="description"[^>]+content="[^"]+"/],
      ['meta viewport', /<meta[^>]+name="viewport"/],
      ['og:title', /<meta[^>]+property="og:title"/],
      ['og:description', /<meta[^>]+property="og:description"/],
      ['og:type', /<meta[^>]+property="og:type"/],
    ];
    return tags.filter(([, re]) => !re.test(html)).map(([n]) => `${n} missing`);
  }],
  ['in-page links resolve', () => {
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    return [...html.matchAll(/href="#([^"]+)"/g)]
      .filter((m) => !ids.has(m[1]))
      .map((m) => `href="#${m[1]}" has no matching id`);
  }],
  ['exactly one serif word', () => (count(/class="serif"/g) === 1 ? [] : ['need exactly one class="serif"'])],
  ['no scripts or font CDNs', () => {
    const f = [];
    if (/<script/i.test(html)) f.push('<script found');
    if (/fonts\.(googleapis|gstatic)/.test(html + css)) f.push('Google Fonts CDN found');
    return f;
  }],
  ['images have alt, width, height', () =>
    (html.match(/<img\b[^>]*>/g) ?? [])
      .filter((t) => !/\salt=/.test(t) || !/\swidth=/.test(t) || !/\sheight=/.test(t))
      .map((t) => `img missing alt/width/height: ${t}`)],
  ['banned content', () => {
    const text = html + css;
    const banned = ['passionate', "Hi, I'm", 'Hi, I’m','Welcome to my', 'linear-gradient', 'radial-gradient', 'backdrop-filter'];
    const f = banned.filter((b) => text.toLowerCase().includes(b.toLowerCase())).map((b) => `banned: ${b}`);
    // Extended_Pictographic includes © and ®, which the footer needs; the class excludes them.
    if (/[^\P{Extended_Pictographic}©®]/u.test(text)) f.push('emoji found');
    return f;
  }],
  ['styles.css exists', () => (read('styles.css') === null ? ['styles.css missing'] : [])],
  ['three @font-face rules, swap, files exist', () => {
    const faces = css.match(/@font-face\s*{[^}]*}/g) ?? [];
    const f = faces.length === 3 ? [] : [`need 3 @font-face rules, found ${faces.length}`];
    for (const b of faces) {
      if (!/font-display:\s*swap/.test(b)) f.push('@font-face without font-display: swap');
      const u = b.match(/url\(["']?(fonts\/[^"')]+\.woff2)["']?\)/);
      if (!u) f.push('@font-face without a fonts/…woff2 url');
      else if (!existsSync(join(root, u[1]))) f.push(`missing file ${u[1]}`);
    }
    return f;
  }],
  ['contrast AA in both themes', () => {
    const lum = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const dark = css.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*{\s*:root\s*{([^}]*)}/)?.[1] ?? '';
    const light = css.replace(/@media\s*\(prefers-color-scheme:\s*dark\)\s*{\s*:root\s*{[^}]*}/, '').match(/:root\s*{([^}]*)}/)?.[1] ?? '';
    const f = [];
    for (const [theme, block] of [['light', light], ['dark', dark]]) {
      const tok = (n) => block.match(new RegExp(`--${n}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
      const [paper, ink, muted] = ['paper', 'ink', 'muted'].map(tok);
      if (!paper || !ink || !muted) { f.push(`${theme}: --paper/--ink/--muted not found`); continue; }
      for (const [n, c] of [['ink', ink], ['muted', muted]]) {
        const r = ratio(c, paper);
        console.log(`     ${theme} ${n} on paper: ${r.toFixed(2)}:1`);
        if (r < 4.5) f.push(`${theme}: ${n} on paper is ${r.toFixed(2)}:1 (< 4.5)`);
      }
    }
    return f;
  }],
  ['keyboard: focus-visible and skip link', () => {
    const f = [];
    if (!/:focus-visible/.test(css)) f.push('no :focus-visible rule');
    if (!/\.skip:focus[^{]*{[^}]*(top|left|transform|clip)/.test(css)) f.push('.skip:focus rule does not move the link on-screen');
    return f;
  }],
  ['page weight < 150 KB', () => {
    const fonts = existsSync(join(root, 'fonts')) ? readdirSync(join(root, 'fonts')) : [];
    const total = Buffer.byteLength(html) + Buffer.byteLength(css) +
      fonts.reduce((s, n) => s + statSync(join(root, 'fonts', n)).size, 0);
    console.log(`     total ${total} bytes`);
    return total < 150 * 1024 ? [] : [`${total} bytes >= 153600`];
  }],
  ['entrance motion: settle keyframes on h1, off under reduced motion', () => {
    const f = [];
    if (!/@keyframes\s+settle\s*{/.test(css)) f.push('@keyframes settle missing');
    const settleAt = css.search(/(?:^|})\s*h1\s*{[^}]*animation:[^;]*\bsettle\b/);
    if (settleAt < 0) f.push('h1 rule does not use settle');
    // Collect each @media (prefers-reduced-motion: reduce) body by brace depth, with the
    // absolute offset of its h1 override, so the override's source order can be compared.
    const overrides = [];
    for (const m of css.matchAll(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*{/g)) {
      const start = m.index + m[0].length;
      let depth = 1;
      let i = start;
      for (; i < css.length && depth > 0; i++) {
        if (css[i] === '{') depth++;
        else if (css[i] === '}') depth--;
      }
      const h = /\bh1\s*{[^}]*animation:\s*none\s*[;}]/.exec(css.slice(start, i - 1));
      if (h) overrides.push(start + h.index);
    }
    if (!overrides.length) f.push('no prefers-reduced-motion block sets h1 animation: none');
    else if (settleAt >= 0 && !overrides.some((o) => o > settleAt)) {
      f.push('reduced-motion h1 override comes before the settle h1 rule, so the animation still plays');
    }
    return f;
  }],
];

let failed = 0;
for (const [name, fn] of checks) {
  const f = html === null && name !== 'index.html exists' ? ['skipped: no index.html'] : fn();
  if (f.length) { failed++; console.log(`FAIL ${name}`); f.forEach((x) => console.log(`  - ${x}`)); }
  else console.log(`ok   ${name}`);
}
if (html !== null) console.log(`TODO-COPY: ${count(/TODO-COPY/g)}`);
if (failed) { console.log(`\n${failed} check(s) failed`); process.exit(1); }
console.log('\nall checks passed');
