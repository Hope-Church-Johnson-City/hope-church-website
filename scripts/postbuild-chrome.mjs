/* The site's header, footer and head styles for the pages the CMS builds
   (see src/chrome.jsx). Taken from the pre-rendered pages, so they are exactly
   what the site shows, and written to dist/chrome/<page>.json:

     { head, header, footer }

   head:   the stylesheet and font-preload links and the inline theme script
   header: the <header class="site-header"> as pre-rendered
   footer: the <footer class="site-footer"> as pre-rendered

   sermons.json has Sermons lit in the menu, events.json has Events. The CMS
   Worker reads them from https://www.hopejc.org/chrome/<page>.json. */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
mkdirSync(new URL('chrome/', dist), { recursive: true });

function between(html, open, close) {
  const i = html.indexOf(open);
  if (i < 0) return '';
  const j = html.indexOf(close, i);
  return j < 0 ? '' : html.slice(i, j + close.length);
}

function headParts(html) {
  const head = html.slice(0, html.indexOf('</head>'));
  const out = [];
  for (const m of head.matchAll(/<link\b[^>]*>/g)) {
    const tag = m[0];
    if (/rel="stylesheet"/.test(tag) || (/rel="preload"/.test(tag) && /as="font"/.test(tag))) out.push(tag);
  }
  for (const m of head.matchAll(/<script>([\s\S]*?)<\/script>/g)) out.push(m[0]);
  return out.join('\n');
}

let wrote = 0;
for (const page of ['sermons', 'events']) {
  const file = new URL(`${page}.html`, dist);
  if (!existsSync(file)) { console.warn(`Skipped chrome for ${page}: no dist/${page}.html`); continue; }
  const html = readFileSync(file, 'utf8');
  const header = between(html, '<header class="site-header', '</header>');
  const footer = between(html, '<footer class="site-footer', '</footer>');
  if (!header || !footer) { console.warn(`Skipped chrome for ${page}: header or footer not found`); continue; }
  writeFileSync(new URL(`chrome/${page}.json`, dist), JSON.stringify({ head: headParts(html), header, footer }));
  wrote++;
}
console.log(`Wrote dist/chrome (${wrote} pages)`);
