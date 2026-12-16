import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createImageRegistry,
  DISH_IMAGE_ALIASES,
  normalizeImageName,
  SUPPORTED_IMAGE_EXTENSIONS,
} from '../src/lib/imageResolverCore.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = path.resolve(frontendRoot, '..');
const imageRoot = path.join(frontendRoot, 'src', 'assets', 'images');
const catalogPath = path.join(projectRoot, 'backend', 'src', 'seed.ts');
const inventoryPath = path.join(frontendRoot, 'MISSING_IMAGES.md');
const imageDirectories = ['dishes', 'restaurants', 'categories', 'hero', 'banners'];
const requestedRestaurantCoverNames = [
  'Saffron Courtyard',
  'Street & Spice',
  'Tavola Verde',
  'Jade Lantern Kitchen',
  'Ember & Tandoor',
  'Bun Theory',
  'Forno Rosso Pizza Co.',
  'Sugar & Steam',
  'Yumnest Garden',
  'The Laurel House',
];

const catalogSource = await readFile(catalogPath, 'utf8');
const catalog = readSeedCatalog(catalogSource);
const dishFiles = await readAssetFiles(path.join(imageRoot, 'dishes'));
const restaurantFiles = await readAssetFiles(path.join(imageRoot, 'restaurants'));
const allAssetFiles = (await Promise.all(
  imageDirectories.map((directory) => readAssetFiles(path.join(imageRoot, directory))),
)).flat();
const supportedDishFiles = dishFiles.filter((file) => isSupportedImage(file.relativePath));
const supportedRestaurantFiles = restaurantFiles.filter((file) => isSupportedImage(file.relativePath));
const dishRegistry = createImageRegistry(supportedDishFiles.map((file) => ({
  path: file.relativePath,
  url: file.relativePath,
})));
const restaurantRegistry = createImageRegistry(supportedRestaurantFiles.map((file) => ({
  path: file.relativePath,
  url: file.relativePath,
})));

const dishRows = catalog.dishes.map((dish) => {
  const dishSlug = normalizeImageName(dish.name);
  const restaurantSlug = normalizeImageName(dish.restaurant);
  const alias = DISH_IMAGE_ALIASES[dishSlug];
  const restaurantOverride = dishRegistry.restaurantOverrides[`${restaurantSlug}--${dishSlug}`];
  const matchedPath = restaurantOverride ??
    dishRegistry.images[dishSlug] ??
    (alias ? dishRegistry.images[alias] : undefined);
  return {
    ...dish,
    expectedFilename: `${dishSlug}.webp`,
    matchedPath,
    available: Boolean(matchedPath),
    searchPhrase: `${dish.name} ${dish.restaurant} plated menu food photography`,
  };
});

const seededRestaurantNames = new Set(catalog.restaurants.map((restaurant) => normalizeImageName(restaurant.name)));
const restaurantNames = [...new Set([
  ...catalog.restaurants.map((restaurant) => restaurant.name),
  ...requestedRestaurantCoverNames,
])];
const restaurantRows = restaurantNames.map((name) => {
  const restaurantSlug = normalizeImageName(name);
  const matchedPath = restaurantRegistry.images[restaurantSlug];
  return {
    name,
    expectedFilename: `${restaurantSlug}.webp`,
    matchedPath,
    available: Boolean(matchedPath),
    inSeedCatalog: seededRestaurantNames.has(restaurantSlug),
    searchPhrase: `${name} restaurant interior exterior food photography`,
  };
});

const unsupportedFiles = allAssetFiles.filter((file) => !isSupportedImage(file.relativePath));
const dishDuplicates = duplicateEntries(dishRegistry.duplicates);
const restaurantDuplicates = duplicateEntries(restaurantRegistry.duplicates);
const usedDishPaths = new Set(dishRows.map((dish) => dish.matchedPath).filter(Boolean));
const unusedDishFiles = supportedDishFiles.filter((file) => !usedDishPaths.has(file.relativePath));
const localImageCount = allAssetFiles.filter((file) => isSupportedImage(file.relativePath)).length;

if (catalog.dishes.length === 0 || catalog.restaurants.length === 0) {
  throw new Error(`No seed catalog entries were parsed from ${catalogPath}`);
}

const markdown = renderInventory({
  catalogPath: path.relative(projectRoot, catalogPath).replaceAll('\\', '/'),
  dishRows,
  dishFiles: supportedDishFiles,
  dishDuplicates,
  unusedDishFiles,
  restaurantRows,
  restaurantFiles: supportedRestaurantFiles,
  restaurantDuplicates,
  unsupportedFiles,
  localImageCount,
});

await writeFile(inventoryPath, markdown, 'utf8');

const matchedDishCount = dishRows.filter((dish) => dish.available).length;
const matchedRestaurantCount = restaurantRows.filter((restaurant) => restaurant.available).length;
console.log(`Seeded menu items expected: ${dishRows.length}`);
console.log(`Local dish images found: ${supportedDishFiles.length}`);
console.log(`Menu items matched: ${matchedDishCount}; missing: ${dishRows.length - matchedDishCount}`);
console.log(`Restaurant covers expected: ${restaurantRows.length}`);
console.log(`Restaurant covers matched: ${matchedRestaurantCount}; missing: ${restaurantRows.length - matchedRestaurantCount}`);
console.log(`Total local photographs found: ${localImageCount}`);
console.log(`Duplicate normalized names: ${dishDuplicates.length + restaurantDuplicates.length}`);
console.log(`Unsupported extensions: ${unsupportedFiles.length}`);
console.log(`Unused dish images: ${unusedDishFiles.length}`);
console.log(`Inventory written to ${path.relative(frontendRoot, inventoryPath).replaceAll('\\', '/')}`);

async function readAssetFiles(directory, relativeDirectory = '') {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === 'ENOENT') return [];
    throw error;
  }

  const files = [];
  for (const entry of entries) {
    const absolutePath = path.join(directory, entry.name);
    const relativePath = path.join(relativeDirectory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await readAssetFiles(absolutePath, relativePath));
    } else if (entry.isFile()) {
      files.push({ absolutePath, relativePath: relativePath.replaceAll('\\', '/') });
    }
  }
  return files;
}

function isSupportedImage(filePath) {
  return SUPPORTED_IMAGE_EXTENSIONS.includes(path.extname(filePath).toLowerCase());
}

function readSeedCatalog(source) {
  const arrayStart = source.indexOf('const seedRestaurants: SeedRestaurant[] = [');
  const arrayEnd = source.indexOf('\n];', arrayStart);
  if (arrayStart < 0 || arrayEnd < 0) {
    throw new Error('Could not locate the static seedRestaurants catalog in backend/src/seed.ts');
  }
  const arraySource = source.slice(arrayStart, arrayEnd);
  const restaurants = [];
  const dishes = [];
  const restaurantPattern = /\{\s*key:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'[\s\S]*?menuItems:\s*\[([\s\S]*?)\n\s*\],\s*\n\s*\}/g;
  const dishPattern = /menu\(\s*'[^']+'\s*,\s*'([^']+)'\s*,\s*'([^']+)'/g;

  for (const match of arraySource.matchAll(restaurantPattern)) {
    const [, key, name, menuSource] = match;
    restaurants.push({ key, name });
    for (const dishMatch of menuSource.matchAll(dishPattern)) {
      dishes.push({ restaurant: name, name: dishMatch[1], category: dishMatch[2] });
    }
  }
  return { restaurants, dishes };
}

function duplicateEntries(duplicates) {
  return Object.entries(duplicates)
    .filter(([, files]) => files.length > 1)
    .map(([name, files]) => ({ name, files }));
}

function renderInventory({
  catalogPath: source,
  dishRows,
  dishFiles,
  dishDuplicates,
  unusedDishFiles,
  restaurantRows,
  restaurantFiles,
  restaurantDuplicates,
  unsupportedFiles,
  localImageCount,
}) {
  const missingDishes = dishRows.filter((dish) => !dish.available).length;
  const missingRestaurants = restaurantRows.filter((restaurant) => !restaurant.available).length;
  const lines = [
    '# Yumnest Local Image Inventory',
    '',
    `Generated by \`npm run images:check\`. Catalog source: \`${source}\` (parsed as text; no database or seed script is run).`,
    '',
    '## Summary',
    '',
    `- Expected seeded dish images: **${dishRows.length}**`,
    `- Local dish images found: **${dishFiles.length}**`,
    `- Matched seeded dishes: **${dishRows.length - missingDishes}**`,
    `- Missing seeded dish images: **${missingDishes}**`,
    `- Checked-in seed restaurant entries: **${restaurantRows.filter((restaurant) => restaurant.inSeedCatalog).length}**`,
    `- Requested restaurant cover filenames: **${restaurantRows.length}**`,
    `- Requested names not present in the seed catalog: **${restaurantRows.filter((restaurant) => !restaurant.inSeedCatalog).length}**`,
    `- Local restaurant images found: **${restaurantFiles.length}**`,
    `- Missing requested restaurant covers: **${missingRestaurants}**`,
    `- Total local photographs found in image folders: **${localImageCount}**`,
    `- Duplicate normalized filenames: **${dishDuplicates.length + restaurantDuplicates.length}**`,
    `- Unsupported file extensions: **${unsupportedFiles.length}**`,
    `- Unused dish images: **${unusedDishFiles.length}**`,
    '',
    'Extensions recognized by the application: `.webp`, `.jpg`, `.jpeg`, `.png`, `.avif`.',
    '',
    '## Seeded dish catalog',
    '',
    '| Restaurant | Menu item | Expected filename | Recommended search phrase | Status | Target directory |',
    '|---|---|---|---|---|---|',
    ...dishRows.map((dish) => `| ${escapeCell(dish.restaurant)} | ${escapeCell(dish.name)} | \`${escapeCell(dish.expectedFilename)}\` | ${escapeCell(dish.searchPhrase)} | ${dish.available ? `AVAILABLE (${escapeCell(dish.matchedPath)})` : 'MISSING'} | \`src/assets/images/dishes/\` |`),
    '',
    '## Requested restaurant covers',
    '',
    '| Restaurant | Expected filename | Recommended search phrase | Status | Target directory |',
    '|---|---|---|---|---|',
    ...restaurantRows.map((restaurant) => `| ${escapeCell(restaurant.name)} | \`${escapeCell(restaurant.expectedFilename)}\` | ${escapeCell(restaurant.searchPhrase)} | ${restaurant.available ? `AVAILABLE (${escapeCell(restaurant.matchedPath)})` : `MISSING${restaurant.inSeedCatalog ? '' : ' (not in seed catalog)'}`} | \`src/assets/images/restaurants/\` |`),
    '',
    '## Asset audit details',
    '',
    '### Duplicate normalized filenames',
    '',
    ...renderList([...dishDuplicates, ...restaurantDuplicates].map((duplicate) => `${duplicate.name}: ${duplicate.files.join(', ')}`)),
    '',
    '### Unsupported extensions',
    '',
    ...renderList(unsupportedFiles.map((file) => file.relativePath)),
    '',
    '### Unused dish photographs',
    '',
    ...renderList(unusedDishFiles.map((file) => file.relativePath)),
    '',
    '## Additional database catalog items',
    '',
    'This generated inventory covers the checked-in seed catalog only. To include additional production menu records, export them separately with a read-only query and append/compare their restaurant and menu-item names; this tool does not connect to PostgreSQL or modify database data.',
    '',
  ];
  return lines.join('\n');
}

function renderList(items) {
  return items.length > 0 ? items.map((item) => `- ${item}`) : ['- None'];
}

function escapeCell(value) {
  return String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
}