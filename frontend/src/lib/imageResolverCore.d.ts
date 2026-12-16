export const SUPPORTED_IMAGE_EXTENSIONS: readonly string[];
export const DISH_IMAGE_ALIASES: Readonly<Record<string, string>>;

export interface ImageAssetEntry {
  path: string;
  url: string;
}

export interface ImageRegistry {
  images: Record<string, string>;
  restaurantOverrides: Record<string, string>;
  duplicates: Record<string, string[]>;
}

export function normalizeImageName(value: unknown): string;
export function createImageRegistry(assetEntries: ImageAssetEntry[]): ImageRegistry;
export function isTrustedImageUrl(value: unknown): value is string;
export function isOwnerUploadedImageUrl(value: unknown): boolean;
export function resolveDishImage(input: {
  name: string;
  imageUrl?: string | null;
  restaurantName?: string | null;
  images: Record<string, string>;
  restaurantOverrides: Record<string, string>;
  placeholder: string;
}): string;
export function resolveNamedImage(input: {
  name: string;
  imageUrl?: string | null;
  images: Record<string, string>;
  placeholder: string;
}): string;