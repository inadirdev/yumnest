import {
  conflictsWithDiet,
  isWithinHistoryWindow,
  type OrderedDish,
  type ScoringItem,
  type ScoringPreference,
} from '../recommendation-scoring';

export interface SyntheticOrder {
  customerId: string;
  itemId: string;
  quantity: number;
  createdAt: number;
}

export interface SyntheticCustomer {
  id: string;
  preference: ScoringPreference;
  holdoutItemId: string;
}

export interface SyntheticDataset {
  seed: number;
  holdoutAt: number;
  customers: SyntheticCustomer[];
  items: ScoringItem[];
  orders: SyntheticOrder[];
}

const RESTAURANTS: Array<{ name: string; cuisine: string; dishes: string[] }> = [
  {
    name: 'Saffron Courtyard',
    cuisine: 'Pakistani',
    dishes: [
      'Chicken Karahi',
      'Beef Nihari',
      'Chicken Biryani',
      'Mutton Pulao',
      'Seekh Kebab',
      'Chicken Tikka',
      'Fish Tikka',
      'Chicken Handi',
      'Haleem',
      'Chapli Kebab',
      'Daal Makhni',
      'Palak Paneer',
      'Aloo Gobi',
      'Vegetable Biryani',
      'Fresh Salad',
      'Garlic Naan',
      'Mint Raita',
      'Gulab Jamun',
      'Vegetable Samosa',
    ],
  },
  {
    name: 'Tavola Verde',
    cuisine: 'Italian',
    dishes: [
      'Creamy Mushroom Risotto',
      'Tomato Basil Pasta',
      'Chicken Alfredo',
      'Beef Lasagna',
      'Pesto Pasta',
      'Four Cheese Ravioli',
      'Vegetable Lasagna',
      'Mushroom Gnocchi',
      'Garlic Bread',
      'Caprese Salad',
      'Tiramisu',
      'Panna Cotta',
      'Minestrone Soup',
      'Eggplant Parmesan',
      'Shrimp Scampi',
      'Meatball Pasta',
      'Fennel Salad',
      'Olive Focaccia',
      'Lemon Sorbet',
    ],
  },
  {
    name: 'Jade Lantern Kitchen',
    cuisine: 'Chinese',
    dishes: [
      'Chicken Chow Mein',
      'Beef Stir Fry',
      'Sweet and Sour Chicken',
      'Vegetable Fried Rice',
      'Tofu Noodles',
      'Prawn Dumplings',
      'Chicken Manchurian',
      'Egg Fried Rice',
      'Hot and Sour Soup',
      'Vegetable Spring Rolls',
      'Garlic Broccoli',
      'Mapo Tofu',
      'Beef Noodles',
      'Fish in Ginger',
      'Chicken Dumplings',
      'Cucumber Salad',
      'Vegetable Wonton Soup',
      'Sesame Noodles',
      'Mango Pudding',
    ],
  },
  {
    name: 'Bun Theory',
    cuisine: 'Burgers',
    dishes: [
      'Chicken Burger',
      'Beef Burger',
      'Mushroom Swiss Burger',
      'Veggie Bean Burger',
      'Fish Burger',
      'Double Cheese Burger',
      'Grilled Chicken Wrap',
      'Cheese Fries',
      'Onion Rings',
      'Crunchy Garden Salad',
      'Bacon Burger',
      'Zinger Burger',
      'Halloumi Burger',
      'Sweet Potato Fries',
      'Coleslaw',
      'Chocolate Shake',
      'Vanilla Shake',
      'Corn on the Cob',
      'Apple Juice',
    ],
  },
  {
    name: 'Forno Rosso',
    cuisine: 'Pizza',
    dishes: [
      'Margherita Pizza',
      'Pepperoni Pizza',
      'Vegetable Pizza',
      'Chicken Tikka Pizza',
      'Four Cheese Pizza',
      'Mushroom Pizza',
      'BBQ Chicken Pizza',
      'Paneer Pizza',
      'Garlic Breadsticks',
      'Garden Salad',
      'Beef Supreme Pizza',
      'Prawn Pizza',
      'Olive Pizza',
      'Tomato Soup',
      'Tiramisu Cup',
      'Lemonade',
      'Mozzarella Sticks',
      'Veggie Calzone',
      'Cheese Calzone',
    ],
  },
  {
    name: 'Ember and Tandoor',
    cuisine: 'BBQ',
    dishes: [
      'Chicken Skewers',
      'Beef Ribs',
      'Lamb Chops',
      'Grilled Fish',
      'Vegetable Skewers',
      'Chicken Wings',
      'Seekh Skewers',
      'Grilled Corn',
      'Potato Salad',
      'Coleslaw Cup',
      'Smoked Beef Brisket',
      'Paneer Tikka Skewer',
      'Grilled Mushrooms',
      'Cornbread',
      'Fruit Cup',
      'Iced Tea',
      'Grilled Pineapple',
      'Chicken Drumsticks',
      'Mint Lemonade',
    ],
  },
  {
    name: 'Street and Spice',
    cuisine: 'Fast Food',
    dishes: [
      'Chicken Nuggets',
      'Beef Tacos',
      'Fries',
      'Vegetable Wrap',
      'Fish Sandwich',
      'Cheese Quesadilla',
      'Chicken Wrap',
      'Onion Rings Basket',
      'Side Salad',
      'Chocolate Sundae',
      'Bacon Fries',
      'Bean Burrito',
      'Cheese Nachos',
      'Fruit Smoothie',
      'Cola Float',
      'Mozzarella Bites',
      'Veggie Nuggets',
      'Chicken Popcorn',
      'Mango Juice',
    ],
  },
  {
    name: 'Sugar and Steam',
    cuisine: 'Desserts and Beverages',
    dishes: [
      'Tiramisu Bowl',
      'Gulab Jamun Bowl',
      'Chocolate Cake',
      'Fruit Salad',
      'Mango Lassi',
      'Vanilla Ice Cream',
      'Pistachio Kulfi',
      'Brownie',
      'Cheesecake',
      'Strawberry Shake',
      'Black Coffee',
      'Green Tea',
      'Fresh Juice',
      'Coconut Water',
      'Chocolate Mousse',
      'Carrot Halwa',
      'Fruit Custard',
      'Almond Milk',
      'Date Bar',
    ],
  },
];

export function buildSyntheticDataset(seed = 20261213): SyntheticDataset {
  const random = mulberry32(seed);
  const items = buildItems();
  const start = Date.parse('2026-09-01T12:00:00Z');
  const holdoutAt = start + 75 * 24 * 60 * 60 * 1000;
  const customers: SyntheticCustomer[] = [];
  const orders: SyntheticOrder[] = [];

  for (let index = 0; index < 40; index += 1) {
    const customerId = `customer-${index + 1}`;
    const primary = RESTAURANTS[index % RESTAURANTS.length]?.cuisine ?? 'Pakistani';
    const secondary =
      RESTAURANTS[(index + 3) % RESTAURANTS.length]?.cuisine ?? primary;
    const dietaryRestrictions =
      index % 10 === 0
        ? ['vegetarian']
        : index % 10 === 1
          ? ['vegan']
          : index % 10 === 2
            ? ['halal']
            : [];
    const [minPrice, maxPrice] =
      index % 3 === 0
        ? [200, 700]
        : index % 3 === 1
          ? [400, 1200]
          : [800, 2000];
    const preference: ScoringPreference = {
      preferredCuisines: [primary, secondary],
      dietaryRestrictions,
      minPrice,
      maxPrice,
    };
    const favorite = chooseFavorite(items, preference, primary, index);
    let holdoutItemId = favorite.id;
    for (let orderIndex = 0; orderIndex < 50; orderIndex += 1) {
      const item = chooseOrderItem(
        items,
        preference,
        primary,
        secondary,
        favorite,
        random,
      );
      const createdAt =
        orderIndex === 49
          ? holdoutAt
          : start + Math.round((orderIndex / 48) * 70 * 24 * 60 * 60 * 1000);
      if (orderIndex === 49) holdoutItemId = item.id;
      orders.push({
        customerId,
        itemId: item.id,
        quantity: 1,
        createdAt,
      });
    }
    customers.push({ id: customerId, preference, holdoutItemId });
  }

  return { seed, holdoutAt, customers, items, orders };
}

export function historyForCustomer(
  dataset: SyntheticDataset,
  customerId: string,
  at: number,
): OrderedDish[] {
  const items = new Map(dataset.items.map((item) => [item.id, item]));
  return dataset.orders
    .filter(
      (order) =>
        order.customerId === customerId &&
        isWithinHistoryWindow(order.createdAt, at) &&
        order.createdAt < at,
    )
    .flatMap((order) => {
      const item = items.get(order.itemId);
      if (!item) return [];
      return [
        {
          itemId: item.id,
          name: item.name,
          cuisine: item.cuisine,
          dietaryTags: item.dietaryTags,
          quantity: order.quantity,
        },
      ];
    });
}

function buildItems(): ScoringItem[] {
  const items: ScoringItem[] = [];
  RESTAURANTS.forEach((restaurant, restaurantIndex) => {
    restaurant.dishes.forEach((name, itemIndex) => {
      const sequence = restaurantIndex * restaurant.dishes.length + itemIndex;
      items.push({
        id: `item-${restaurantIndex + 1}-${itemIndex + 1}`,
        name,
        restaurantId: `restaurant-${restaurantIndex + 1}`,
        restaurantName: restaurant.name,
        price: 280 + (sequence * 53) % 1500,
        cuisine: restaurant.cuisine,
        dietaryTags: [],
        isAvailable: sequence % 17 !== 0,
        restaurantOpen: true,
        rating: Number(
          (3.4 + ((restaurantIndex * 5 + itemIndex * 3) % 16) / 10).toFixed(1),
        ),
        orderCount: 0,
        imageUrl: null,
        hasCustomizations: false,
      });
    });
  });
  return items;
}

function chooseFavorite(
  items: ScoringItem[],
  preference: ScoringPreference,
  cuisine: string,
  customerIndex: number,
): ScoringItem {
  const inBudget = items.filter(
    (item) =>
      item.cuisine === cuisine &&
      item.isAvailable &&
      item.price >= (preference.minPrice ?? 0) &&
      item.price <= (preference.maxPrice ?? Number.POSITIVE_INFINITY) &&
      !conflictsWithDiet(item.name, item.dietaryTags, preference.dietaryRestrictions),
  );
  const pool =
    inBudget.length > 0
      ? inBudget
      : items.filter(
          (item) =>
            item.isAvailable &&
            !conflictsWithDiet(
              item.name,
              item.dietaryTags,
              preference.dietaryRestrictions,
            ),
        );
  return pool[customerIndex % pool.length] ?? items[0]!;
}

function chooseOrderItem(
  items: ScoringItem[],
  preference: ScoringPreference,
  primary: string,
  secondary: string,
  favorite: ScoringItem,
  random: () => number,
): ScoringItem {
  const roll = random();
  if (roll < 0.45) return favorite;
  const cuisine = roll < 0.75 ? primary : roll < 0.9 ? secondary : null;
  const pool = items.filter(
    (item) =>
      item.isAvailable &&
      (cuisine == null || item.cuisine === cuisine) &&
      !conflictsWithDiet(
        item.name,
        item.dietaryTags,
        preference.dietaryRestrictions,
      ),
  );
  const choice = pool[Math.floor(random() * pool.length)];
  return choice ?? favorite;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
