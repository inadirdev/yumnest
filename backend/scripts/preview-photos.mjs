import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const source = await readFile(new URL('../src/menu/dish-photos.ts', import.meta.url), 'utf8');
const pairs = [...source.matchAll(/'([^']+)': crop\('([^']+)'\)/g)].map((match) => ({
  name: match[1],
  id: match[2],
}));
const ids = pairs.map((pair) => pair.id);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
console.log('dishes', pairs.length, 'unique', new Set(ids).size);
if (duplicates.length) {
  console.log('duplicates', [...new Set(duplicates)].join(', '));
}
const folder = join(process.cwd(), 'scripts', 'photo-preview');
await mkdir(folder, { recursive: true });
for (const pair of pairs) {
  const safe = pair.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  const response = await fetch(
    `https://images.unsplash.com/photo-${pair.id}?auto=format&fit=crop&w=320&q=50`,
  );
  if (!response.ok) {
    console.log('fail', pair.name, response.status);
    continue;
  }
  await writeFile(join(folder, `${safe}.jpg`), Buffer.from(await response.arrayBuffer()));
}
console.log('saved', folder);
