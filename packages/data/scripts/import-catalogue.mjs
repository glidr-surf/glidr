// Usage: SB_URL=... SB_SERVICE_KEY=... node scripts/import-catalogue.mjs
// App builds up to 1.0.0 (5) load every board at once and break on a catalogue this size: import
// into production only once testers have a newer build.
// Loads catalogue/boards.json into shapers and boards. Safe to re-run: a model keeps its id, and a
// board or shaper someone already added under the same name is updated rather than duplicated.
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const catalogue = JSON.parse(readFileSync(new URL('../catalogue/boards.json', import.meta.url), 'utf8'));
const sb = createClient(process.env.SB_URL, process.env.SB_SERVICE_KEY, { auth: { persistSession: false } });

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
/** Same name in, same uuid out. */
const idFor = (key) => {
  const h = createHash('sha1').update(`glidr:${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const ok = ({ data, error }) => { if (error) throw error; return data; };
async function all(table, columns) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const page = ok(await sb.from(table).select(columns).order('id').range(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}
async function save(table, rows) {
  for (let i = 0; i < rows.length; i += 500) ok(await sb.from(table).upsert(rows.slice(i, i + 500)).select('id'));
}

const shaperIds = new Map((await all('shapers', 'id, name')).map((s) => [norm(s.name), s.id]));
const newShapers = [...new Set(catalogue.map((b) => b.shaper))].filter((name) => !shaperIds.has(norm(name)));
await save('shapers', newShapers.map((name) => ({ id: idFor(norm(name)), name, status: 'approved' })));
for (const name of newShapers) shaperIds.set(norm(name), idFor(norm(name)));

const existing = new Map((await all('boards', '*')).map((b) => [`${b.shaper_id}/${norm(b.name)}`, b]));
const rows = catalogue.map((b) => {
  const shaper_id = shaperIds.get(norm(b.shaper));
  const old = existing.get(`${shaper_id}/${norm(b.name)}`);
  const catalogueFields = { name: b.name, stock_sizes: b.sizes.length ? b.sizes : null, source_url: b.url };
  if (old) return { ...old, ...catalogueFields };
  // The standard size is the middle of the stock range.
  const [length = null, width = null, thickness = null, volume = null] = b.sizes[Math.floor(b.sizes.length / 2)] ?? [];
  return { id: idFor(`${norm(b.shaper)}/${norm(b.name)}`), shaper_id, type: b.type, status: 'approved', length, width, thickness, volume, ...catalogueFields };
});
// Rows in one request must share the same columns, so updates and inserts go separately.
await save('boards', rows.filter((r) => 'created_at' in r));
await save('boards', rows.filter((r) => !('created_at' in r)));
console.log(`${rows.length} boards (${rows.filter((r) => 'created_at' in r).length} already there), ${newShapers.length} new shapers`);
