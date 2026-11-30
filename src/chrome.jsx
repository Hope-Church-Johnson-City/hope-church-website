/* The site's header and footer for pages the CMS builds (2026-11-30).

   hopejc.org/sermons/<...> and events made after the last site build are
   served by the CMS Worker through vercel.json rewrites. They used to carry a
   hand-copied snapshot of the header, which went stale when the header
   changed: after the floating pill and new menus, its old dropdown had no
   styles left and spilled its text over the page.

   Now the build writes the pre-rendered header, footer and <head> styles to
   dist/chrome/*.json (scripts/postbuild-chrome.mjs), the Worker puts them in
   its pages inside [data-hope-chrome] hosts, and this script (built on its own
   to /assets/site-chrome.js by vite.chrome.config.js) brings them to life with
   the same components the site uses. Clicking a link loads that page. */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { SiteHeader, Footer } from './components/shared.jsx';
import { pathFor, keyForPath } from './nav.js';
import { applyPillSpace } from './pillSpace.js';

const onNav = (key) => { window.location.href = pathFor(key); };
const current = keyForPath(window.location.pathname);

function mount(name, element) {
  const host = document.querySelector(`[data-hope-chrome="${name}"]`);
  if (host) createRoot(host).render(element);
}

mount('header', <SiteHeader onNav={onNav} current={current} />);
mount('footer', <Footer onNav={onNav} />);

const pill = () => applyPillSpace(document.querySelector('main'));
requestAnimationFrame(pill);
let t;
window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(pill, 120); });
