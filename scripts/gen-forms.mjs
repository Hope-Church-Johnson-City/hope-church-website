/* Fetches the church's forms from the CMS and writes src/generated/forms.json
   before the build.

   Each form (Connect Card, Contact, Prayer, the serve sign-ups...) is a
   Shepherd page edited in Shepherd. Which address each button opens lives in
   the CMS (dashboard.hopejc.org/forms): Shepherd's page once the form is
   public there, its old Church Center link until then. The apps read the same
   list. A change there, or a form going public in Shepherd, marks the site
   stale, so a rebuild follows.

   Baked in so the pages are complete in their pre-rendered HTML; src/forms.jsx
   still fetches the live list on load.

   Like the other generators, a failure here must never fail the build: keep
   whatever the last successful run wrote. */
import { writeFileSync, existsSync } from 'node:fs';

const API = 'https://media.hopejc.org/api/public/forms';
const OUT = new URL('../src/generated/forms.json', import.meta.url);
// Unique per run so no proxy can hand back a response from a previous build.
const TAG = `${process.pid}-${Date.now().toString(36)}`;

async function main() {
  const res = await fetch(`${API}?b=${TAG}`, {
    headers: { 'user-agent': 'hope-church-build/1.0', 'cache-control': 'no-cache' },
  });
  if (!res.ok) throw new Error(`forms responded ${res.status}`);
  const doc = await res.json();
  if (!doc || !Array.isArray(doc.forms)) throw new Error('unexpected response shape');
  writeFileSync(OUT, JSON.stringify({ forms: doc.forms }, null, 2) + '\n');
  console.log(`Wrote src/generated/forms.json (${doc.forms.length} forms)`);
}

main().catch((err) => {
  console.warn(`gen-forms: ${err.message}`);
  if (existsSync(OUT)) {
    console.warn('gen-forms: keeping the previous file');
  } else {
    // src/forms.jsx imports this file, so it has to exist for the build.
    writeFileSync(OUT, JSON.stringify({ forms: [] }) + '\n');
    console.warn('gen-forms: wrote an empty list; the built-in links stand in');
  }
});
