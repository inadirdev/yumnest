export const HISTORY_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

const STOP_WORDS = new Set([
  'and',
  'the',
  'with',
  'for',
  'from',
  'into',
  'over',
  'under',
  'a',
  'an',
  'of',
  'or',
  'to',
  'in',
  'on',
  'at',
  'by',
]);

const MEAT_WORDS = new Set([
  'chicken',
  'beef',
  'mutton',
  'lamb',
  'fish',
  'prawn',
  'shrimp',
  'kebab',
  'kebabs',
  'nihari',
  'haleem',
  'zinger',
  'brisket',
  'meatball',
  'meatballs',
  'scampi',
  'drumstick',
  'drumsticks',
  'tenders',
  'boti',
  'seekh',
  'ribs',
  'chops',
  'sausage',
  'turkey',
  'duck',
  'crab',
  'lobster',
  'steak',
  'meat',
  'pepperoni',
  'bacon',
  'pork',
  'ham',
  'salami',
]);

const PORK_WORDS = new Set([
  'pork',
  'bacon',
  'pepperoni',
  'ham',
  'salami',
  'prosciutto',
]);

const DAIRY_EGG_WORDS = new Set([
  'cheese',
  'mozzarella',
  'paneer',
  'butter',
  'buttermilk',
  'yogurt',
  'milk',
  'cream',
  'creamy',
  'lassi',
  'raita',
  'kulfi',
  'ghee',
  'malai',
  'makhni',
  'egg',
  'eggs',
  'mayo',
  'mayonnaise',
  'honey',
  'custard',
  'tiramisu',
  'cheesecake',
  'mousse',
  'waffle',
  'waffles',
  'brownie',
  'brownies',
  'cookie',
  'cookies',
  'shake',
  'malt',
  'latte',
  'chai',
  'pesto',
  'lasagna',
  'risotto',
  'naan',
  'paratha',
  'jamun',
  'swiss',
  'parmesan',
  'panna',
  'caprese',
  'pudding',
  'halloumi',
  'coleslaw',
]);

const VEGGIE_QUALIFIERS = new Set([
  'vegetable',
  'vegetables',
  'veg',
  'veggie',
  'bean',
  'beans',
  'mushroom',
  'mushrooms',
  'garden',
  'halloumi',
  'paneer',
  'aloo',
  'falafel',
  'tofu',
  'salad',
]);

const MEAT_TAGS = new Set([
  'meat',
  'chicken',
  'beef',
  'mutton',
  'seafood',
  'non-vegetarian',
  'nonvegetarian',
]);

const DAIRY_TAGS = new Set(['dairy', 'egg', 'eggs', 'cheese', 'milk']);

export interface ScoringItem {
  id: string;
  name: string;
  restaurantId: string;
  restaurantName: string;
  price: number;
  cuisine: string;
  dietaryTags: string[];
  isAvailable: boolean;
  restaurantOpen: boolean;
  rating: number | null;
  orderCount: number;
  imageUrl?: string | null;
  hasCustomizations?: boolean;
}

export interface ScoringPreference {
  preferredCuisines: string[];
  dietaryRestrictions: string[];
  minPrice: number | null;
  maxPrice: number | null;
}

export interface OrderedDish {
  itemId: string;
  name: string;
  cuisine: string;
  dietaryTags: string[];
  quantity: number;
}

export interface RankedDish {
  itemId: string;
  name: string;
  restaurantId: string;
  restaurantName: string;
  cuisine: string;
  price: number;
  score: number;
  reasons: string[];
  imageUrl: string | null;
  rating: number | null;
  hasCustomizations: boolean;
  orderCount: number;
}

export interface ScoringWeights {
  history: number;
  cuisine: number;
  price: number;
  rating: number;
}

export function isWithinHistoryWindow(orderTime: number, now: number): boolean {
  return orderTime <= now && now - orderTime <= HISTORY_WINDOW_MS;
}

export function isRestaurantOpen(
  opensAt: string | null | undefined,
  closesAt: string | null | undefined,
  now: Date,
): boolean {
  if (!opensAt || !closesAt) return true;
  const open = timeToMinutes(opensAt);
  const close = timeToMinutes(closesAt);
  if (open == null || close == null || open === close) return true;
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (open < close) return minutes >= open && minutes <= close;
  return minutes >= open || minutes <= close;
}

export function scoringWeights(hasHistory: boolean): ScoringWeights {
  if (hasHistory) {
    return { history: 0.4, cuisine: 0.2, price: 0.2, rating: 0.2 };
  }
  // The 0.40 history weight is shared across the remaining 0.60, so each becomes 1/3.
  const share = 1 / 3;
  return { history: 0, cuisine: share, price: share, rating: share };
}

export function dishTags(input: {
  name: string;
  cuisine: string;
  dietaryTags: string[];
}): string[] {
  const tags = new Set<string>();
  const cuisine = input.cuisine.trim().toLowerCase();
  if (cuisine) tags.add(`cuisine:${cuisine}`);
  for (const tag of input.dietaryTags) {
    const normalized = tag.trim().toLowerCase();
    if (normalized) tags.add(`diet:${normalized}`);
  }
  const name = input.name.trim().toLowerCase().replace(/\s+/g, ' ');
  if (name) tags.add(`dish:${name}`);
  for (const word of name.split(/[^a-z0-9]+/)) {
    if (word.length > 2 && !STOP_WORDS.has(word)) tags.add(`word:${word}`);
  }
  return [...tags];
}

export function conflictsWithDiet(
  name: string,
  dietaryTags: string[],
  restrictions: string[],
): boolean {
  const normalized = restrictions
    .map((restriction) => restriction.trim().toLowerCase())
    .filter(Boolean);
  if (normalized.length === 0) return false;

  const tags = new Set(
    dietaryTags.map((tag) => tag.trim().toLowerCase()).filter(Boolean),
  );
  const tokens = tokensOf(`${name} ${[...tags].join(' ')}`);
  const veggieDish = [...VEGGIE_QUALIFIERS].some((word) => tokens.has(word));
  const conditionalMeat = ['burger', 'nugget', 'nuggets', 'wings'];
  const meat =
    [...MEAT_WORDS].some((word) => tokens.has(word)) ||
    (!veggieDish && conditionalMeat.some((word) => tokens.has(word))) ||
    `${name}`.toLowerCase().includes('club sandwich');
  const dairyText = `${name} ${[...tags].join(' ')}`
    .toLowerCase()
    .replace(/almond milk/g, 'almond drink');
  const dairyTokens = tokensOf(dairyText);
  const dairyOrEgg =
    [...DAIRY_EGG_WORDS].some((word) => dairyTokens.has(word)) ||
    dairyText.includes('flat white');
  const pork = [...PORK_WORDS].some((word) => tokens.has(word));
  const taggedMeat = [...tags].some((tag) => MEAT_TAGS.has(tag));
  const taggedDairy = [...tags].some((tag) => DAIRY_TAGS.has(tag));
  const taggedVegan = tags.has('vegan');
  const taggedVegetarian = taggedVegan || tags.has('vegetarian');

  return normalized.some((restriction) => {
    if (restriction === 'vegetarian' || restriction === 'veg') {
      if (taggedVegetarian && !meat && !taggedMeat) return false;
      return meat || taggedMeat;
    }
    if (restriction === 'vegan') {
      if (taggedVegan && !meat && !dairyOrEgg && !taggedMeat && !taggedDairy) {
        return false;
      }
      return meat || dairyOrEgg || taggedMeat || taggedDairy;
    }
    if (restriction === 'halal') return pork || tags.has('pork');
    return tokens.has(restriction) || tags.has(restriction);
  });
}

export function priceFit(
  price: number,
  minPrice: number | null,
  maxPrice: number | null,
): number {
  if (!Number.isFinite(price) || price < 0) return 0;
  if (minPrice == null && maxPrice == null) return 1;
  const below = minPrice != null && price < minPrice;
  const above = maxPrice != null && price > maxPrice;
  if (!below && !above) return 1;
  const span =
    minPrice != null && maxPrice != null
      ? Math.max(maxPrice - minPrice, 1)
      : Math.max(minPrice ?? maxPrice ?? 1, 1);
  const distance =
    below && minPrice != null
      ? minPrice - price
      : maxPrice != null
        ? price - maxPrice
        : 0;
  return clamp(1 - distance / span, 0, 1);
}

export function rankMenu(
  items: ScoringItem[],
  preference: ScoringPreference | null,
  history: OrderedDish[],
  limit = 10,
): RankedDish[] {
  const eligible = eligibleItems(items, preference);
  const weights = scoringWeights(history.length > 0);
  const historyCounts = historyTagCounts(history);
  const popularity = normalize(
    eligible.map((item) => popularityRaw(item.rating, item.orderCount)),
  );
  const ranked = eligible.map((item, index) => {
    const historyScore =
      weights.history === 0
        ? 0
        : cosineSimilarity(historyCounts, dishTags(item));
    const cuisineScore = cuisineMatch(item.cuisine, preference);
    const priceScore = priceFit(
      item.price,
      preference?.minPrice ?? null,
      preference?.maxPrice ?? null,
    );
    const ratingScore = popularity[index] ?? 0;
    const score = clamp(
      weights.history * historyScore +
        weights.cuisine * cuisineScore +
        weights.price * priceScore +
        weights.rating * ratingScore,
      0,
      1,
    );
    return {
      item,
      score,
      reasons: explanation({
        item,
        preference,
        history,
        weights,
        historyScore,
        cuisineScore,
        priceScore,
        ratingScore,
      }),
    };
  });
  ranked.sort(
    (left, right) =>
      right.score - left.score ||
      left.item.name.localeCompare(right.item.name),
  );
  const seen = new Set<string>();
  const unique: RankedDish[] = [];
  for (const entry of ranked) {
    const key = entry.item.name.trim().toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({
      itemId: entry.item.id,
      name: entry.item.name,
      restaurantId: entry.item.restaurantId,
      restaurantName: entry.item.restaurantName,
      cuisine: entry.item.cuisine,
      price: roundMoney(entry.item.price),
      score: Number(entry.score.toFixed(4)),
      reasons: entry.reasons,
      imageUrl: entry.item.imageUrl ?? null,
      rating: entry.item.rating,
      hasCustomizations: entry.item.hasCustomizations === true,
      orderCount: entry.item.orderCount,
    });
  }
  const size = Number.isInteger(limit) && limit > 0 ? limit : 10;
  return unique.slice(0, size);
}

export function rankByPopularity(
  items: ScoringItem[],
  preference: ScoringPreference | null,
  limit = 10,
): string[] {
  const ranked = eligibleItems(items, preference).sort(
    (left, right) =>
      right.orderCount - left.orderCount ||
      (right.rating ?? 0) - (left.rating ?? 0) ||
      left.name.localeCompare(right.name),
  );
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const item of ranked) {
    const key = item.name.trim().toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) continue;
    seen.add(key);
    ids.push(item.id);
    if (ids.length === limit) break;
  }
  return ids;
}

function eligibleItems(
  items: ScoringItem[],
  preference: ScoringPreference | null,
): ScoringItem[] {
  const restrictions = preference?.dietaryRestrictions ?? [];
  return items.filter(
    (item) =>
      item.isAvailable &&
      item.restaurantOpen &&
      !conflictsWithDiet(item.name, item.dietaryTags, restrictions),
  );
}

function cuisineMatch(
  cuisine: string,
  preference: ScoringPreference | null,
): number {
  const preferred = (preference?.preferredCuisines ?? [])
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  if (preferred.length === 0) return 0;
  return preferred.includes(cuisine.trim().toLowerCase()) ? 1 : 0;
}

function popularityRaw(rating: number | null, orderCount: number): number {
  const safeCount =
    Number.isFinite(orderCount) && orderCount > 0 ? orderCount : 0;
  const ratingPart =
    rating == null || !Number.isFinite(rating) ? 0 : clamp(rating / 5, 0, 1);
  if (safeCount === 0 && ratingPart === 0) return 0;
  if (safeCount === 0) return ratingPart;
  return 0.5 * ratingPart + 0.5 * Math.log10(safeCount + 1);
}

function normalize(values: number[]): number[] {
  if (values.length === 0) return [];
  let min = values[0] ?? 0;
  let max = values[0] ?? 0;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (max === min) return values.map((value) => (value <= 0 ? 0 : 1));
  return values.map((value) => clamp((value - min) / (max - min), 0, 1));
}

function historyTagCounts(history: OrderedDish[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const line of history) {
    const quantity =
      Number.isFinite(line.quantity) && line.quantity > 0 ? line.quantity : 0;
    if (quantity === 0) continue;
    for (const tag of dishTags(line)) {
      counts.set(tag, (counts.get(tag) ?? 0) + quantity);
    }
  }
  return counts;
}

function cosineSimilarity(counts: Map<string, number>, tags: string[]): number {
  if (counts.size === 0 || tags.length === 0) return 0;
  let historyNorm = 0;
  for (const value of counts.values()) historyNorm += value * value;
  const itemCounts = new Map<string, number>();
  for (const tag of tags) itemCounts.set(tag, (itemCounts.get(tag) ?? 0) + 1);
  let dot = 0;
  let itemNorm = 0;
  for (const [tag, value] of itemCounts) {
    itemNorm += value * value;
    dot += value * (counts.get(tag) ?? 0);
  }
  if (historyNorm === 0 || itemNorm === 0) return 0;
  const score = dot / (Math.sqrt(historyNorm) * Math.sqrt(itemNorm));
  return Number.isFinite(score) ? clamp(score, 0, 1) : 0;
}

function explanation(input: {
  item: ScoringItem;
  preference: ScoringPreference | null;
  history: OrderedDish[];
  weights: ScoringWeights;
  historyScore: number;
  cuisineScore: number;
  priceScore: number;
  ratingScore: number;
}): string[] {
  const factors: Array<{ weight: number; text: string }> = [];
    if (input.weights.history > 0 && input.historyScore > 0) {
    const match = closestHistoryDish(input.item, input.history);
    factors.push({
      weight: input.weights.history * input.historyScore,
      text: match
        ? match.quantity >= 2
          ? `Similar to ${match.name}, which you order often`
          : `Similar to ${match.name}, which you have ordered`
        : 'Similar to dishes you have ordered',
    });
  }
  const preferred = input.preference?.preferredCuisines ?? [];
  if (
    input.weights.cuisine > 0 &&
    input.cuisineScore === 1 &&
    preferred.length > 0
  ) {
    factors.push({
      weight: input.weights.cuisine * input.cuisineScore,
      text: `Matches your preferred ${input.item.cuisine} cuisine`,
    });
  }
  const hasBudget =
    input.preference?.minPrice != null || input.preference?.maxPrice != null;
  if (input.weights.price > 0 && hasBudget && input.priceScore === 1) {
    factors.push({
      weight: input.weights.price * input.priceScore,
      text: 'Fits your preferred price range',
    });
  } else if (input.weights.price > 0 && hasBudget && input.priceScore >= 0.5) {
    factors.push({
      weight: input.weights.price * input.priceScore,
      text: 'Close to your preferred price range',
    });
  }
  const popularityText = popularityReason(input.item);
  if (
    input.weights.rating > 0 &&
    input.ratingScore > 0 &&
    popularityText
  ) {
    factors.push({
      weight: input.weights.rating * input.ratingScore,
      text: popularityText,
    });
  }
  return factors
    .sort((left, right) => right.weight - left.weight)
    .slice(0, 2)
    .map((factor) => factor.text);
}

function closestHistoryDish(
  item: ScoringItem,
  history: OrderedDish[],
): { name: string; quantity: number } | null {
  const target = dishTags(item);
  const grouped = new Map<string, { name: string; quantity: number; tags: string[] }>();
  for (const line of history) {
    const quantity =
      Number.isFinite(line.quantity) && line.quantity > 0 ? line.quantity : 0;
    if (quantity === 0) continue;
    const current = grouped.get(line.itemId) ?? {
      name: line.name,
      quantity: 0,
      tags: dishTags(line),
    };
    current.quantity += quantity;
    grouped.set(line.itemId, current);
  }
  let best: { name: string; quantity: number; score: number } | null = null;
  for (const dish of grouped.values()) {
    const score = cosineSimilarity(
      binaryCounts(contentTags(dish.tags)),
      contentTags(target),
    );
    if (!best || score > best.score) {
      best = { name: dish.name, quantity: dish.quantity, score };
    }
  }
  if (!best || best.score <= 0) return null;
  return { name: best.name, quantity: best.quantity };
}

function contentTags(tags: string[]): string[] {
  return tags.filter((tag) => !tag.startsWith('diet:'));
}

function popularityReason(item: ScoringItem): string | null {
  const wellRated = item.rating != null && item.rating >= 4;
  const popular = item.orderCount >= 5;
  if (wellRated && popular) return 'Highly rated and popular among customers';
  if (wellRated) return 'Highly rated by customers';
  if (popular) return 'Popular among customers';
  return null;
}

function binaryCounts(tags: string[]): Map<string, number> {
  return new Map(tags.map((tag) => [tag, 1]));
}

function tokensOf(value: string): Set<string> {
  return new Set(value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
}

function timeToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
