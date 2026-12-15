import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { DataSource, In } from 'typeorm';
import { Category } from './categories/entities/category.entity';
import { dishPhotoFor } from './menu/dish-photos';
import { MenuItem } from './menu/entities/menu-item.entity';
import type {
  MenuCustomizationGroup,
  MenuCustomizationOption,
} from './menu/entities/menu-item.entity';
import {
  Restaurant,
  RestaurantApproval,
} from './restaurants/entities/restaurant.entity';
import { User, UserRole } from './users/entities/user.entity';

interface SeedCustomizationOption {
  name: string;
  price: string;
}

interface SeedCustomizationGroup {
  name: string;
  minSelections: number;
  maxSelections: number;
  options: SeedCustomizationOption[];
}

interface SeedMenuItem {
  key: string;
  name: string;
  category: string;
  price: string;
  preparationTime: number;
  description: string;
  dietaryTags?: string[];
  customizationGroups?: SeedCustomizationGroup[];
  isAvailable?: boolean;
}

interface SeedRestaurant {
  key: string;
  name: string;
  description: string;
  cuisine: string;
  address: string;
  city: string;
  phone?: string;
  imageUrl?: string;
  menuItems: SeedMenuItem[];
}

interface SeedCounts {
  inserted: number;
  updated: number;
  skipped: number;
}

const spiceGroup: SeedCustomizationGroup = {
  name: 'Spice level',
  minSelections: 1,
  maxSelections: 1,
  options: [
    { name: 'Mild', price: '0.00' },
    { name: 'Medium', price: '0.00' },
    { name: 'Hot', price: '0.00' },
  ],
};

const drinkSize: SeedCustomizationGroup = {
  name: 'Size',
  minSelections: 1,
  maxSelections: 1,
  options: [
    { name: 'Regular', price: '0.00' },
    { name: 'Large', price: '120.00' },
  ],
};

const burgerExtras: SeedCustomizationGroup = {
  name: 'Add-ons',
  minSelections: 0,
  maxSelections: 2,
  options: [
    { name: 'Extra cheese', price: '90.00' },
    { name: 'Extra patty', price: '240.00' },
  ],
};

const pizzaSize: SeedCustomizationGroup = {
  name: 'Pizza size',
  minSelections: 1,
  maxSelections: 1,
  options: [
    { name: 'Personal', price: '0.00' },
    { name: 'Medium', price: '280.00' },
    { name: 'Large', price: '520.00' },
  ],
};

const pizzaToppings: SeedCustomizationGroup = {
  name: 'Extra toppings',
  minSelections: 0,
  maxSelections: 3,
  options: [
    { name: 'Extra mozzarella', price: '160.00' },
    { name: 'Olives', price: '100.00' },
    { name: 'Jalapeños', price: '90.00' },
  ],
};

const seedRestaurants: SeedRestaurant[] = [
  {
    key: 'saffron-courtyard',
    name: 'Saffron Courtyard',
    description:
      'Comforting Pakistani classics, slow-cooked curries, and fresh tandoor breads.',
    cuisine: 'Pakistani',
    address: 'F-7 Markaz',
    city: 'Islamabad',
    menuItems: [
      menu('lahori-chicken-karahi', 'Lahori Chicken Karahi', 'Pakistani Cuisine', '1450.00', 35, 'Chicken simmered with tomatoes, ginger, and fresh green chillies.', ['halal', 'spicy'], [spiceGroup]),
      menu('beef-nihari', 'Slow-Cooked Beef Nihari', 'Pakistani Cuisine', '1250.00', 30, 'Tender beef in a fragrant, overnight-simmered gravy.', ['halal'], [spiceGroup]),
      menu('chicken-biryani', 'Saffron Chicken Biryani', 'Biryani & Rice', '780.00', 25, 'Aromatic basmati rice layered with spiced chicken and herbs.', ['halal', 'spicy'], [spiceGroup]),
      menu('mutton-pulao', 'Mutton Yakhni Pulao', 'Biryani & Rice', '1150.00', 30, 'Long-grain rice cooked in a gently spiced mutton broth.', ['halal']),
      menu('seekh-kebab', 'Beef Seekh Kebab', 'BBQ & Grill', '850.00', 22, 'Chargrilled minced beef kebabs with mint chutney.', ['halal', 'spicy']),
      menu('aloo-paratha', 'Aloo Paratha', 'Pakistani Cuisine', '320.00', 18, 'Crisp, griddled flatbread filled with seasoned potato.', ['vegetarian']),
      menu('chicken-handi', 'Creamy Chicken Handi', 'Pakistani Cuisine', '1380.00', 32, 'Chicken and tomatoes finished with cream and crushed spices.', ['halal'], [spiceGroup]),
      menu('daal-makhni', 'Daal Makhni', 'Pakistani Cuisine', '590.00', 25, 'Black lentils simmered slowly with butter and warming spices.', ['vegetarian', 'gluten-free']),
      menu('gulab-jamun', 'Warm Gulab Jamun', 'Desserts', '280.00', 8, 'Soft milk dumplings served warm in cardamom syrup.', ['vegetarian']),
      menu('mango-lassi', 'Mango Lassi', 'Beverages', '350.00', 5, 'Chilled yogurt blended with ripe mango.', ['vegetarian', 'contains-dairy'], [drinkSize]),
    ],
  },
  {
    key: 'street-and-spice',
    name: 'Street & Spice',
    description:
      'Quick, satisfying street-food favorites made fresh with bright sauces and bold seasoning.',
    cuisine: 'Fast Food',
    address: 'G-9 Markaz',
    city: 'Islamabad',
    menuItems: [
      menu('crispy-chicken-burger', 'Crispy Chicken Burger', 'Fast Food', '690.00', 18, 'Crunchy chicken, lettuce, and house sauce in a toasted bun.', ['halal'], [burgerExtras]),
      menu('zinger-wrap', 'Zinger Chicken Wrap', 'Fast Food', '620.00', 16, 'Crispy chicken wrapped with slaw and a tangy dressing.', ['halal', 'spicy'], [spiceGroup]),
      menu('loaded-fries', 'Loaded Masala Fries', 'Fast Food', '480.00', 12, 'Golden fries tossed with masala and a creamy drizzle.', ['vegetarian', 'spicy']),
      menu('chicken-nuggets', 'Crispy Chicken Bites', 'Fast Food', '560.00', 14, 'Bite-sized chicken pieces with a choice of dipping sauce.', ['halal']),
      menu('club-sandwich', 'Triple-Decker Club Sandwich', 'Fast Food', '720.00', 18, 'Grilled chicken, egg, lettuce, and tomato between toasted bread.', ['halal']),
      menu('chicken-tenders', 'Buttermilk Chicken Tenders', 'Fast Food', '740.00', 18, 'Tender chicken strips in a crisp golden coating.', ['halal']),
      menu('grilled-wrap', 'Grilled Chicken Wrap', 'Fast Food', '640.00', 16, 'Grilled chicken with crisp greens and lemon-herb sauce.', ['halal']),
      menu('onion-rings', 'Crispy Onion Rings', 'Fast Food', '360.00', 10, 'Sweet onion rings in a light, crunchy coating.', ['vegetarian']),
      menu('fudge-brownie', 'Chocolate Fudge Brownie', 'Desserts', '320.00', 8, 'A rich, soft-centred chocolate brownie.', ['vegetarian', 'contains-dairy']),
      menu('fresh-lemonade', 'Fresh Mint Lemonade', 'Beverages', '290.00', 5, 'Fresh lemon and mint served over ice.', ['vegan'], [drinkSize], false),
    ],
  },
  {
    key: 'tavola-verde',
    name: 'Tavola Verde',
    description:
      'A relaxed Italian kitchen serving handmade pasta, wood-fired flavors, and familiar desserts.',
    cuisine: 'Italian',
    address: 'F-6 Super Market',
    city: 'Islamabad',
    menuItems: [
      menu('margherita-flatbread', 'Margherita Flatbread', 'Pizza & Pasta', '1050.00', 20, 'Tomato, mozzarella, and basil on a crisp baked base.', ['vegetarian', 'contains-dairy'], [pizzaSize]),
      menu('four-cheese-pizza', 'Four-Cheese Pizza', 'Pizza & Pasta', '1450.00', 22, 'A baked blend of mozzarella, cheddar, parmesan, and blue cheese.', ['vegetarian', 'contains-dairy'], [pizzaSize]),
      menu('spaghetti-pomodoro', 'Spaghetti Pomodoro', 'Pizza & Pasta', '980.00', 22, 'Spaghetti with slow-cooked tomato, garlic, and basil.', ['vegetarian']),
      menu('pesto-penne', 'Pesto Penne', 'Pizza & Pasta', '1120.00', 22, 'Penne tossed in basil pesto with parmesan.', ['vegetarian', 'contains-dairy']),
      menu('beef-lasagna', 'Classic Beef Lasagna', 'Pizza & Pasta', '1380.00', 28, 'Layered pasta with slow-braised beef and béchamel.', ['halal', 'contains-dairy']),
      menu('garlic-focaccia', 'Rosemary Garlic Focaccia', 'Pizza & Pasta', '420.00', 12, 'Olive-oil focaccia baked with rosemary and roasted garlic.', ['vegan']),
      menu('caprese-salad', 'Tomato and Mozzarella Salad', 'Pizza & Pasta', '760.00', 10, 'Ripe tomato, fresh mozzarella, basil, and olive oil.', ['vegetarian', 'contains-dairy']),
      menu('mushroom-risotto', 'Creamy Mushroom Risotto', 'Pizza & Pasta', '1250.00', 26, 'Slow-stirred rice with mushrooms and parmesan.', ['vegetarian', 'contains-dairy']),
      menu('tiramisu-cup', 'Tiramisu Cup', 'Desserts', '520.00', 8, 'Coffee-soaked sponge layered with mascarpone cream.', ['vegetarian', 'contains-dairy']),
      menu('sparkling-citrus', 'Sparkling Citrus Cooler', 'Beverages', '380.00', 5, 'A bright orange and lemon soda with fresh citrus.', ['vegan'], [drinkSize]),
    ],
  },
  {
    key: 'jade-lantern',
    name: 'Jade Lantern Kitchen',
    description:
      'Chinese-inspired wok dishes, savory noodles, and fresh dumplings cooked to order.',
    cuisine: 'Chinese',
    address: 'Blue Area, Jinnah Avenue',
    city: 'Islamabad',
    menuItems: [
      menu('chicken-chow-mein', 'Chicken Chow Mein', 'Chinese Cuisine', '880.00', 18, 'Wok-tossed noodles with chicken and crisp vegetables.', ['halal']),
      menu('beef-chilli', 'Beef Chilli Dry', 'Chinese Cuisine', '1180.00', 20, 'Tender beef with peppers, onions, and a savory chilli glaze.', ['halal', 'spicy'], [spiceGroup]),
      menu('chicken-manchurian', 'Chicken Manchurian', 'Chinese Cuisine', '990.00', 20, 'Crisp chicken pieces in a tangy house-made sauce.', ['halal']),
      menu('vegetable-fried-rice', 'Vegetable Fried Rice', 'Chinese Cuisine', '620.00', 15, 'Steamed rice wok-fried with seasonal vegetables.', ['vegan']),
      menu('sweet-sour-chicken', 'Sweet and Sour Chicken', 'Chinese Cuisine', '950.00', 19, 'Chicken, pineapple, and peppers in a bright sweet-sour sauce.', ['halal']),
      menu('chicken-dumplings', 'Chicken Dumplings', 'Chinese Cuisine', '680.00', 16, 'Steamed dumplings filled with seasoned chicken.', ['halal']),
      menu('vegetable-spring-rolls', 'Vegetable Spring Rolls', 'Chinese Cuisine', '420.00', 12, 'Crisp rolls filled with cabbage, carrot, and glass noodles.', ['vegan']),
      menu('szechuan-noodles', 'Szechuan Chilli Noodles', 'Chinese Cuisine', '820.00', 17, 'Noodles tossed with garlic, vegetables, and warming chilli oil.', ['vegan', 'spicy'], [spiceGroup]),
      menu('hot-sour-soup', 'Hot and Sour Soup', 'Chinese Cuisine', '390.00', 10, 'A warming broth with mushrooms, vegetables, and gentle heat.', ['vegan', 'spicy'], [spiceGroup]),
      menu('jasmine-iced-tea', 'Jasmine Iced Tea', 'Beverages', '300.00', 5, 'Lightly brewed jasmine tea served chilled.', ['vegan'], [drinkSize], false),
    ],
  },
  {
    key: 'ember-and-tandoor',
    name: 'Ember & Tandoor',
    description:
      'Smoky charcoal-grilled meats and traditional tandoor sides served straight from the fire.',
    cuisine: 'BBQ',
    address: 'I-8 Markaz',
    city: 'Islamabad',
    menuItems: [
      menu('chicken-tikka', 'Charcoal Chicken Tikka', 'BBQ & Grill', '980.00', 25, 'Chicken marinated with yogurt and spices, grilled over charcoal.', ['halal', 'spicy'], [spiceGroup]),
      menu('malai-boti', 'Creamy Malai Boti', 'BBQ & Grill', '1120.00', 24, 'Tender chicken pieces marinated with cream and mild spices.', ['halal', 'contains-dairy']),
      menu('seekh-kebabs', 'Smoky Beef Seekh Kebabs', 'BBQ & Grill', '920.00', 22, 'Minced beef skewers grilled with herbs and ground spices.', ['halal', 'spicy'], [spiceGroup]),
      menu('beef-ribs', 'Slow-Grilled Beef Ribs', 'BBQ & Grill', '1850.00', 38, 'Beef ribs glazed lightly and finished over a charcoal grill.', ['halal']),
      menu('charred-wings', 'Charred Chicken Wings', 'BBQ & Grill', '790.00', 22, 'Grilled wings tossed with lemon, garlic, and house spice.', ['halal', 'spicy'], [spiceGroup]),
      menu('lamb-chops', 'Herb-Grilled Lamb Chops', 'BBQ & Grill', '1980.00', 32, 'Lamb chops grilled with herbs and a squeeze of lemon.', ['halal']),
      menu('charred-corn', 'Charred Masala Corn', 'BBQ & Grill', '360.00', 12, 'Sweet corn grilled over flame with lime and spice.', ['vegetarian', 'spicy']),
      menu('tandoori-naan', 'Fresh Tandoori Naan', 'Pakistani Cuisine', '120.00', 7, 'Soft naan baked to order in a clay tandoor.', ['vegetarian']),
      menu('mint-raita', 'Mint Cucumber Raita', 'Pakistani Cuisine', '180.00', 5, 'Cool yogurt with cucumber, mint, and toasted cumin.', ['vegetarian', 'contains-dairy']),
      menu('kulfi-pistachio', 'Pistachio Kulfi', 'Desserts', '340.00', 5, 'Traditional frozen milk dessert with pistachio.', ['vegetarian', 'contains-dairy']),
    ],
  },
  {
    key: 'bun-theory',
    name: 'Bun Theory',
    description:
      'Griddled burgers, hand-cut sides, and playful shakes built with fresh, simple ingredients.',
    cuisine: 'Burgers',
    address: 'Bahria Town Phase 7',
    city: 'Rawalpindi',
    menuItems: [
      menu('classic-smash-burger', 'Classic Smash Burger', 'Fast Food', '820.00', 16, 'A griddled beef patty with pickles, onion, and house sauce.', ['halal'], [burgerExtras]),
      menu('double-stack-burger', 'Double Stack Burger', 'Fast Food', '1120.00', 18, 'Two beef patties layered with cheddar and crisp lettuce.', ['halal'], [burgerExtras]),
      menu('grilled-chicken-burger', 'Grilled Chicken Burger', 'Fast Food', '760.00', 17, 'Juicy grilled chicken with lettuce and lemon pepper mayo.', ['halal'], [burgerExtras]),
      menu('mushroom-swiss-burger', 'Mushroom Swiss Burger', 'Fast Food', '980.00', 18, 'Beef patty topped with sautéed mushrooms and Swiss cheese.', ['halal', 'contains-dairy'], [burgerExtras]),
      menu('spicy-crunch-burger', 'Spicy Crunch Burger', 'Fast Food', '860.00', 17, 'Crispy chicken, chilli slaw, and a cooling yogurt sauce.', ['halal', 'spicy'], [spiceGroup]),
      menu('garden-bean-burger', 'Garden Bean Burger', 'Fast Food', '720.00', 17, 'A seasoned bean patty with tomato, greens, and tahini sauce.', ['vegetarian']),
      menu('hand-cut-fries', 'Hand-Cut Fries', 'Fast Food', '320.00', 10, 'Golden hand-cut potatoes with a pinch of sea salt.', ['vegan']),
      menu('onion-rings-stack', 'Onion Ring Stack', 'Fast Food', '390.00', 11, 'Crisp onion rings with a smoky dipping sauce.', ['vegetarian']),
      menu('vanilla-malt-shake', 'Vanilla Malt Shake', 'Beverages', '480.00', 7, 'A thick vanilla shake blended with malt and chilled milk.', ['vegetarian', 'contains-dairy'], [drinkSize]),
      menu('warm-cookie', 'Warm Chocolate Cookie', 'Desserts', '260.00', 8, 'A freshly baked cookie with dark chocolate pieces.', ['vegetarian', 'contains-dairy']),
    ],
  },
  {
    key: 'forno-rosso',
    name: 'Forno Rosso Pizza Co.',
    description:
      'Oven-baked pizzas with slow-made dough, balanced sauces, and generous seasonal toppings.',
    cuisine: 'Pizza',
    address: 'Saddar, Bank Road',
    city: 'Rawalpindi',
    menuItems: [
      menu('pepperoni-pizza', 'Pepperoni and Mozzarella Pizza', 'Pizza & Pasta', '1380.00', 22, 'Tomato sauce, mozzarella, and halal beef pepperoni.', ['halal', 'contains-dairy'], [pizzaSize, pizzaToppings]),
      menu('smoky-chicken-pizza', 'Smoky Chicken Pizza', 'Pizza & Pasta', '1320.00', 22, 'Smoky chicken, mozzarella, red onion, and herb sauce.', ['halal', 'contains-dairy'], [pizzaSize, pizzaToppings]),
      menu('garden-veggie-pizza', 'Garden Vegetable Pizza', 'Pizza & Pasta', '1180.00', 21, 'Mushrooms, peppers, olives, and mozzarella over tomato.', ['vegetarian', 'contains-dairy'], [pizzaSize, pizzaToppings]),
      menu('bbq-chicken-pizza', 'BBQ Chicken Pizza', 'Pizza & Pasta', '1420.00', 22, 'Grilled chicken, barbecue glaze, onion, and mozzarella.', ['halal', 'contains-dairy'], [pizzaSize, pizzaToppings]),
      menu('four-cheese-pie', 'Four Cheese Oven Pie', 'Pizza & Pasta', '1500.00', 22, 'A rich blend of four cheeses baked on a crisp base.', ['vegetarian', 'contains-dairy'], [pizzaSize]),
      menu('garlic-bread', 'Oven Garlic Bread', 'Pizza & Pasta', '390.00', 10, 'Toasted bread with garlic, herbs, and olive oil.', ['vegetarian']),
      menu('lemon-pepper-wings', 'Lemon Pepper Wings', 'Fast Food', '780.00', 18, 'Oven-finished chicken wings with lemon pepper seasoning.', ['halal']),
      menu('garden-salad', 'Garden Herb Salad', 'Pizza & Pasta', '520.00', 8, 'Crisp greens, cucumber, tomato, and house herb dressing.', ['vegetarian']),
      menu('mini-tiramisu', 'Mini Tiramisu', 'Desserts', '470.00', 6, 'Coffee-soaked sponge with a light mascarpone cream.', ['vegetarian', 'contains-dairy']),
      menu('blood-orange-soda', 'Blood Orange Soda', 'Beverages', '360.00', 5, 'Sparkling citrus soda served cold.', ['vegan'], [drinkSize]),
    ],
  },
  {
    key: 'sugar-and-steam',
    name: 'Sugar & Steam',
    description:
      'Small-batch pastries, delicate desserts, and carefully brewed drinks for a sweet pause.',
    cuisine: 'Desserts and Beverages',
    address: 'F-10 Markaz',
    city: 'Islamabad',
    menuItems: [
      menu('new-york-cheesecake', 'New York Cheesecake Slice', 'Desserts', '540.00', 7, 'Creamy baked cheesecake on a buttery biscuit base.', ['vegetarian', 'contains-dairy']),
      menu('double-chocolate-brownie', 'Double Chocolate Brownie', 'Desserts', '360.00', 7, 'A dense cocoa brownie with dark chocolate chunks.', ['vegetarian', 'contains-dairy']),
      menu('berry-waffles', 'Warm Berry Waffles', 'Desserts', '680.00', 12, 'Golden waffles topped with berries and light cream.', ['vegetarian', 'contains-dairy']),
      menu('chocolate-mousse', 'Silky Chocolate Mousse', 'Desserts', '420.00', 6, 'Whipped chocolate mousse finished with cocoa.', ['vegetarian', 'contains-dairy']),
      menu('seasonal-fruit-tart', 'Seasonal Fruit Tart', 'Desserts', '490.00', 8, 'Buttery tart shell filled with vanilla custard and fruit.', ['vegetarian', 'contains-dairy']),
      menu('butter-cookies', 'Brown Butter Cookies', 'Desserts', '300.00', 8, 'Soft-centred cookies with browned butter and vanilla.', ['vegetarian', 'contains-dairy']),
      menu('flat-white', 'Flat White', 'Beverages', '420.00', 5, 'Double espresso finished with silky steamed milk.', ['vegetarian', 'contains-dairy'], [drinkSize]),
      menu('karak-chai', 'Karak Chai', 'Beverages', '250.00', 6, 'Strong black tea simmered with milk and warm spices.', ['vegetarian', 'contains-dairy']),
      menu('iced-latte', 'Iced Vanilla Latte', 'Beverages', '470.00', 5, 'Chilled espresso, milk, and a little vanilla.', ['vegetarian', 'contains-dairy'], [drinkSize]),
      menu('rose-lemonade', 'Rose Lemonade', 'Beverages', '330.00', 5, 'Fresh lemonade with a gentle rose aroma.', ['vegan'], [drinkSize], false),
    ],
  },
  {
    key: 'yumnest-garden',
    name: 'Yumnest Garden',
    description:
      'A modern restaurant serving delicious food with a premium dining experience.',
    cuisine: 'Pakistani',
    address: 'Main University Road, Islamabad',
    city: 'Islamabad',
    phone: '03001234567',
    imageUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4',
    menuItems: [
      menu(
        'chicken-biryani',
        'Chicken Biryani',
        'Biryani & Rice',
        '650.00',
        25,
        'Aromatic basmati rice with spiced chicken and traditional herbs.',
        ['halal'],
      ),
    ],
  },
];

const requiredCategoryNames = [
  'BBQ & Grill',
  'Beverages',
  'Biryani & Rice',
  'Chinese Cuisine',
  'Desserts',
  'Fast Food',
  'Pakistani Cuisine',
  'Pizza & Pasta',
];

const namespaceUuid = 'd8f6dd65-8cc6-4b2f-ae13-3b15d5a39a74';

function menu(
  key: string,
  name: string,
  category: string,
  price: string,
  preparationTime: number,
  description: string,
  dietaryTags: string[] = [],
  customizationGroups: SeedCustomizationGroup[] = [],
  isAvailable = true,
): SeedMenuItem {
  return {
    key,
    name,
    category,
    price,
    preparationTime,
    description,
    dietaryTags,
    customizationGroups,
    isAvailable,
  };
}

function stableUuid(key: string): string {
  const namespace = Buffer.from(namespaceUuid.replace(/-/g, ''), 'hex');
  const digest = createHash('sha1')
    .update(namespace)
    .update(key)
    .digest();
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = digest.subarray(0, 16).toString('hex');

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

function requiredEnvironmentValue(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required database setting: ${name}`);
  }
  return value;
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(',')}]`;
  }
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value).sort(([left], [right]) =>
      left.localeCompare(right),
    );
    return `{${entries
      .map(([key, item]) => `${JSON.stringify(key)}:${stableSerialize(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

function customizationGroupsFor(
  restaurantKey: string,
  item: SeedMenuItem,
): MenuCustomizationGroup[] {
  return (item.customizationGroups ?? []).map((group) => {
    const groupKey = `${restaurantKey}/${item.key}/${group.name}`;
    const options: MenuCustomizationOption[] = group.options.map(
      (option, index) => ({
        id: stableUuid(`${groupKey}/option/${index}`),
        name: option.name,
        price: option.price,
        isAvailable: true,
      }),
    );
    return {
      id: stableUuid(`${groupKey}/group`),
      name: group.name,
      minSelections: group.minSelections,
      maxSelections: group.maxSelections,
      options,
    };
  });
}

function sameRestaurant(
  existing: Restaurant,
  expected: Omit<Restaurant, 'id' | 'owner' | 'menuItems' | 'orders' | 'reservations' | 'reviews' | 'offers' | 'createdAt' | 'updatedAt'>,
  ownerId: string,
): boolean {
  return (
    existing.owner.id === ownerId &&
    existing.name === expected.name &&
    existing.description === expected.description &&
    existing.cuisine === expected.cuisine &&
    existing.address === expected.address &&
    existing.city === expected.city &&
    existing.phone === expected.phone &&
    existing.imageUrl === expected.imageUrl &&
    existing.rating === expected.rating &&
    existing.isActive === expected.isActive
  );
}

async function seed(): Promise<void> {
  const dataSource = new DataSource({
    type: 'postgres',
    host: requiredEnvironmentValue('DB_HOST'),
    port: Number(requiredEnvironmentValue('DB_PORT')),
    username: requiredEnvironmentValue('DB_USERNAME'),
    password: requiredEnvironmentValue('DB_PASSWORD'),
    database: requiredEnvironmentValue('DB_DATABASE'),
    entities: [join(__dirname, '**', '*.entity.js')],
    synchronize: false,
  });

  await dataSource.initialize();
  try {
    const counts = await dataSource.transaction(async (manager) => {
      const owner = await manager.findOne(User, {
        where: { role: UserRole.RESTAURANT, isActive: true },
        order: { createdAt: 'ASC' },
      });
      if (!owner) {
        throw new Error(
          'No active RESTAURANT owner exists; create an owner through the approved account workflow before seeding.',
        );
      }

      const categoryRows = await manager.find(Category, {
        where: { name: In(requiredCategoryNames), isActive: true },
      });
      const categories = new Map(
        categoryRows.map((category) => [category.name, category]),
      );
      const missingCategories = requiredCategoryNames.filter(
        (name) => !categories.has(name),
      );
      if (missingCategories.length > 0) {
        throw new Error(
          `Required active categories are missing: ${missingCategories.join(', ')}`,
        );
      }

      const restaurants = await manager.find(Restaurant, {
        relations: { owner: true },
      });
      const restaurantsById = new Map(
        restaurants.map((restaurant) => [restaurant.id, restaurant]),
      );
      const restaurantsByName = new Map(
        restaurants.map((restaurant) => [
          restaurant.name.trim().toLowerCase(),
          restaurant,
        ]),
      );
      const menuItems = await manager.find(MenuItem, {
        relations: { restaurant: true, category: true },
      });
      const menuItemsById = new Map(
        menuItems.map((menuItem) => [menuItem.id, menuItem]),
      );

      const restaurantCounts: SeedCounts = {
        inserted: 0,
        updated: 0,
        skipped: 0,
      };
      const menuCounts: SeedCounts = {
        inserted: 0,
        updated: 0,
        skipped: 0,
      };

      for (const seedRestaurant of seedRestaurants) {
        const restaurantId = stableUuid(`restaurant/${seedRestaurant.key}`);
        const expectedRestaurant = {
          name: seedRestaurant.name,
          description: seedRestaurant.description,
          cuisine: seedRestaurant.cuisine,
          address: seedRestaurant.address,
          city: seedRestaurant.city,
          phone: seedRestaurant.phone ?? null,
          imageUrl: seedRestaurant.imageUrl ?? null,
          rating: '0.0',
          isActive: true,
          approvalStatus: RestaurantApproval.APPROVED,
          opensAt: null,
          closesAt: null,
          latitude: null,
          longitude: null,
        };
        let restaurant = restaurantsById.get(restaurantId);

        if (restaurant) {
          if (restaurant.owner.id !== owner.id) {
            throw new Error(
              `Seed restaurant ${seedRestaurant.name} has an unexpected owner; refusing to reassign it.`,
            );
          }
          if (sameRestaurant(restaurant, expectedRestaurant, owner.id)) {
            restaurantCounts.skipped += 1;
          } else {
            Object.assign(restaurant, expectedRestaurant);
            restaurant = await manager.save(restaurant);
            restaurantCounts.updated += 1;
          }
        } else {
          const nameCollision = restaurantsByName.get(
            seedRestaurant.name.trim().toLowerCase(),
          );
          if (nameCollision) {
            restaurantCounts.skipped += 1;
            menuCounts.skipped += seedRestaurant.menuItems.length;
            continue;
          }

          restaurant = manager.create(Restaurant, {
            id: restaurantId,
            owner,
            ...expectedRestaurant,
          });
          restaurant = await manager.save(restaurant);
          restaurantCounts.inserted += 1;
          restaurantsById.set(restaurant.id, restaurant);
          restaurantsByName.set(
            restaurant.name.trim().toLowerCase(),
            restaurant,
          );
        }

        for (const seedItem of seedRestaurant.menuItems) {
          const menuItemId = stableUuid(
            `menu-item/${seedRestaurant.key}/${seedItem.key}`,
          );
          const category = categories.get(seedItem.category);
          if (!category) {
            throw new Error(
              `No active category is available for ${seedItem.name}.`,
            );
          }

          const expectedItem = {
            restaurant,
            category,
            name: seedItem.name,
            description: seedItem.description,
            price: seedItem.price,
            imageUrl: dishPhotoFor(seedItem.name),
            preparationTime: seedItem.preparationTime,
            isAvailable: seedItem.isAvailable ?? true,
            dietaryTags: seedItem.dietaryTags ?? [],
            customizationGroups: customizationGroupsFor(
              seedRestaurant.key,
              seedItem,
            ),
          };
          let menuItem = menuItemsById.get(menuItemId);

          if (menuItem) {
            if (menuItem.restaurant.id !== restaurant.id) {
              throw new Error(
                `Seed menu item ${seedItem.name} is linked to an unexpected restaurant.`,
              );
            }
            const unchanged =
              menuItem.category.id === category.id &&
              menuItem.name === expectedItem.name &&
              menuItem.description === expectedItem.description &&
              menuItem.price === expectedItem.price &&
              menuItem.imageUrl === expectedItem.imageUrl &&
              menuItem.preparationTime === expectedItem.preparationTime &&
              menuItem.isAvailable === expectedItem.isAvailable &&
              stableSerialize(menuItem.dietaryTags) ===
                stableSerialize(expectedItem.dietaryTags) &&
              stableSerialize(menuItem.customizationGroups) ===
                stableSerialize(expectedItem.customizationGroups);

            if (unchanged) {
              menuCounts.skipped += 1;
            } else {
              Object.assign(menuItem, expectedItem);
              menuItem = await manager.save(menuItem);
              menuCounts.updated += 1;
            }
          } else {
            const naturalKeyCollision = menuItems.find(
              (existing) =>
                existing.restaurant.id === restaurant.id &&
                existing.name.trim().toLowerCase() ===
                  seedItem.name.trim().toLowerCase(),
            );
            if (naturalKeyCollision) {
              menuCounts.skipped += 1;
              continue;
            }

            menuItem = manager.create(MenuItem, {
              id: menuItemId,
              ...expectedItem,
            });
            menuItem = await manager.save(menuItem);
            menuCounts.inserted += 1;
            menuItemsById.set(menuItem.id, menuItem);
            menuItems.push(menuItem);
          }
        }
      }

      return {
        restaurants: restaurantCounts,
        menuItems: menuCounts,
        categories: {
          used: categories.size,
          inserted: 0,
          updated: 0,
          skipped: categories.size,
        },
      };
    });

    console.log(`Seed completed: ${JSON.stringify(counts)}`);
  } finally {
    await dataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Database seeding failed: ${message}`);
  process.exitCode = 1;
});
