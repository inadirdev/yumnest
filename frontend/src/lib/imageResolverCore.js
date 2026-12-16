export const SUPPORTED_IMAGE_EXTENSIONS = Object.freeze([
  '.webp',
  '.jpg',
  '.jpeg',
  '.png',
  '.avif',
]);

export const DISH_IMAGE_ALIASES = Object.freeze({
  'lahori-chicken-karahi': 'chicken-karahi',
  'charcoal-chicken-tikka': 'chicken-tikka',
  'fresh-mint-lemonade': 'fresh-lemonade',
  'pepperoni-and-mozzarella-pizza': 'pepperoni-pizza',
});

const extensionPriority = new Map(
  SUPPORTED_IMAGE_EXTENSIONS.map((extension, index) => [extension, index]),
);

export function normalizeImageName(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function createImageRegistry(assetEntries) {
  const images = Object.create(null);
  const restaurantOverrides = Object.create(null);
  const duplicates = Object.create(null);
  const sortedEntries = [...assetEntries].sort((left, right) => {
    const leftExtension = getExtension(left.path);
    const rightExtension = getExtension(right.path);
    return (
      (extensionPriority.get(leftExtension) ?? Number.MAX_SAFE_INTEGER) -
        (extensionPriority.get(rightExtension) ?? Number.MAX_SAFE_INTEGER) ||
      left.path.localeCompare(right.path)
    );
  });

  for (const entry of sortedEntries) {
    const path = entry.path.replaceAll('\\', '/').split(/[?#]/)[0];
    const parts = path.split('/').filter(Boolean);
    const filename = parts.at(-1) ?? '';
    const rawStem = filename.replace(/\.[^.]+$/, '');
    const stem = normalizeImageName(rawStem);
    if (!stem) continue;

    const directoryParts = parts.slice(0, -1).map(normalizeImageName).filter(Boolean);
    const inlineOverride = rawStem.split('--').map(normalizeImageName);
    const isInlineOverride = directoryParts.length === 0 && inlineOverride.length === 2 && inlineOverride.every(Boolean);
    const key = isInlineOverride
      ? `${inlineOverride[0]}--${inlineOverride[1]}`
      : directoryParts.length > 0
        ? `${directoryParts.join('--')}--${stem}`
        : stem;
    const registry = isInlineOverride || directoryParts.length > 0
      ? restaurantOverrides
      : images;

    (duplicates[key] ??= []).push(entry.path);
    if (registry[key] === undefined) registry[key] = entry.url;
  }

  return { images, restaurantOverrides, duplicates };
}

export function isTrustedImageUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return false;
  try {
    const source = value.trim();
    const parsed = source.startsWith('/') && !source.startsWith('//')
      ? new URL(source, 'http://localhost')
      : new URL(source);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return hostname !== 'unsplash.com' && !hostname.endsWith('.unsplash.com');
  } catch {
    return false;
  }
}

export function isOwnerUploadedImageUrl(value) {
  if (!isTrustedImageUrl(value)) return false;
  try {
    const parsed = new URL(value, 'http://localhost');
    return /(?:^|\/)api\/uploads\/[^/]+$/i.test(parsed.pathname) ||
      /(?:^|\/)uploads\/[^/]+$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function resolveDishImage({
  name,
  imageUrl,
  restaurantName,
  images,
  restaurantOverrides,
  placeholder,
}) {
  const dish = normalizeImageName(name);
  const restaurant = normalizeImageName(restaurantName);
  const specific = restaurant && dish
    ? restaurantOverrides[`${restaurant}--${dish}`]
    : undefined;
  if (specific) return specific;

  const localDish = images[dish] ?? images[DISH_IMAGE_ALIASES[dish]];
  if (isOwnerUploadedImageUrl(imageUrl)) return imageUrl;
  if (localDish) return localDish;
  if (isTrustedImageUrl(imageUrl)) return imageUrl;
  return placeholder;
}

export function resolveNamedImage({ name, imageUrl, images, placeholder }) {
  const localImage = images[normalizeImageName(name)];
  if (isOwnerUploadedImageUrl(imageUrl)) return imageUrl;
  if (localImage) return localImage;
  if (isTrustedImageUrl(imageUrl)) return imageUrl;
  return placeholder;
}

function getExtension(path) {
  const filename = path.replaceAll('\\', '/').split(/[?#]/)[0].split('/').at(-1) ?? '';
  return filename.slice(filename.lastIndexOf('.')).toLowerCase();
}