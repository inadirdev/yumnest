import pg from 'pg';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/menu/dish-photos.ts', import.meta.url), 'utf8');
const pairs = [...source.matchAll(/'([^']+)': crop\('([^']+)'\)/g)].map((match) => ({
  name: match[1],
  id: match[2],
}));
const ids = pairs.map((pair) => pair.id);
const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
if (duplicates.length > 0 || pairs.length !== 81) {
  console.log('bad map', pairs.length, duplicates.join(','));
  process.exit(1);
}

const client = new pg.Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
});
await client.connect();
let updated = 0;
for (const pair of pairs) {
  const url = `https://images.unsplash.com/photo-${pair.id}?auto=format&fit=crop&w=900&q=80`;
  const result = await client.query(
    'UPDATE menu_items SET image_url = $1 WHERE name = $2',
    [url, pair.name],
  );
  updated += result.rowCount ?? 0;
}
const missing = await client.query(
  `SELECT name FROM menu_items WHERE image_url IS NULL OR image_url = ''`,
);
console.log('updated', updated);
console.log('still blank', missing.rows.map((row) => row.name).join(', ') || '(none)');
await client.end();
