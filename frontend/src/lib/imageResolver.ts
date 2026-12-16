import dishPlaceholder from '../assets/images/placeholders/dish-placeholder.svg';
import restaurantPlaceholder from '../assets/images/placeholders/restaurant-placeholder.svg';
import categoryPlaceholder from '../assets/images/placeholders/category-placeholder.svg';
import {
  createImageRegistry,
  normalizeImageName,
  resolveDishImage,
  resolveNamedImage,
} from './imageResolverCore.js';

const dishFiles = import.meta.glob<string>(
  ['../assets/images/dishes/*.{webp,WEBP,jpg,JPG,jpeg,JPEG,png,PNG,avif,AVIF}', '../assets/images/dishes/**/*.{webp,WEBP,jpg,JPG,jpeg,JPEG,png,PNG,avif,AVIF}'],
  { eager: true, import: 'default', query: '?url' },
);
const restaurantFiles = import.meta.glob<string>(
  ['../assets/images/restaurants/*.{webp,WEBP,jpg,JPG,jpeg,JPEG,png,PNG,avif,AVIF}', '../assets/images/restaurants/**/*.{webp,WEBP,jpg,JPG,jpeg,JPEG,png,PNG,avif,AVIF}'],
  { eager: true, import: 'default', query: '?url' },
);
const categoryFiles = import.meta.glob<string>(
  ['../assets/images/categories/*.{webp,WEBP,jpg,JPG,jpeg,JPEG,png,PNG,avif,AVIF}', '../assets/images/categories/**/*.{webp,WEBP,jpg,JPG,jpeg,JPEG,png,PNG,avif,AVIF}'],
  { eager: true, import: 'default', query: '?url' },
);
const heroFiles = import.meta.glob<string>(
  ['../assets/images/hero/*.{webp,WEBP,jpg,JPG,jpeg,JPEG,png,PNG,avif,AVIF}', '../assets/images/hero/**/*.{webp,WEBP,jpg,JPG,jpeg,JPEG,png,PNG,avif,AVIF}'],
  { eager: true, import: 'default', query: '?url' },
);

const dishRegistry = createImageRegistry(toAssetEntries(dishFiles, 'dishes'));
const restaurantRegistry = createImageRegistry(toAssetEntries(restaurantFiles, 'restaurants'));
const categoryRegistry = createImageRegistry(toAssetEntries(categoryFiles, 'categories'));
const heroRegistry = createImageRegistry(toAssetEntries(heroFiles, 'hero'));

const categoryAliases: Record<string, string> = {
  'bbq-grill': 'bbq',
  'pakistani-cuisine': 'pakistani',
  'chinese-cuisine': 'chinese',
  'pizza-pasta': 'pizza',
};

export const dishPlaceholderImage = dishPlaceholder;
export const restaurantPlaceholderImage = restaurantPlaceholder;
export const categoryPlaceholderImage = categoryPlaceholder;

export function getDishImage(
  name: string,
  imageUrl?: string | null,
  restaurantName?: string | null,
): string {
  return resolveDishImage({
    name,
    imageUrl,
    restaurantName,
    ...dishRegistry,
    placeholder: dishPlaceholder,
  });
}

export function getRestaurantImage(name: string, imageUrl?: string | null): string {
  return resolveNamedImage({
    name,
    imageUrl,
    images: restaurantRegistry.images,
    placeholder: restaurantPlaceholder,
  });
}

export function getCategoryImage(name: string): string {
  const slug = normalizeImageName(name);
  return categoryRegistry.images[slug] ??
    categoryRegistry.images[categoryAliases[slug]] ??
    categoryPlaceholder;
}

export function getHeroImage(): string {
  return heroRegistry.images['home-hero-table'] ??
    heroRegistry.images['hero-food'] ??
    dishPlaceholder;
}

function toAssetEntries(
  assets: Record<string, string>,
  directory: string,
): Array<{ path: string; url: string }> {
  const prefix = `../assets/images/${directory}/`;
  return Object.entries(assets).map(([path, url]) => ({
    path: path.startsWith(prefix) ? path.slice(prefix.length) : path,
    url,
  }));
}