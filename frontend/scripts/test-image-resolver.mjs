import assert from 'node:assert/strict';
import {
  createImageRegistry,
  normalizeImageName,
  resolveDishImage,
  resolveNamedImage,
} from '../src/lib/imageResolverCore.js';

const placeholder = '/dish-placeholder.svg';
const fixture = createImageRegistry([
  { path: 'pepperoni-pizza.jpg', url: '/pepperoni-pizza.jpg' },
  { path: 'bbq-chicken-pizza.webp', url: '/bbq-chicken-pizza.webp' },
  { path: 'chicken-biryani.webp', url: '/chicken-biryani.webp' },
  { path: 'chicken-biryani.jpg', url: '/chicken-biryani.jpg' },
  { path: 'chicken-karahi.jpg', url: '/chicken-karahi.jpg' },
  { path: 'chicken-tikka.jpg', url: '/chicken-tikka.jpg' },
  { path: 'mini-tiramisu.webp', url: '/mini-tiramisu.webp' },
  { path: 'rose-lemonade.webp', url: '/rose-lemonade.webp' },
  { path: 'saffron-courtyard/garden-herb-salad.webp', url: '/garden-herb-salad.webp' },
  { path: 'sugar-steam/salted-caramel-tart.jpg', url: '/owner-specific-tart.jpg' },
]);
const restaurantRegistry = createImageRegistry([
  { path: 'sugar-steam.webp', url: '/sugar-steam.webp' },
]);

assert.equal(normalizeImageName('  New York Cheesecake Slice '), 'new-york-cheesecake-slice');
assert.equal(normalizeImageName('Street & Spice'), 'street-spice');
assert.equal(normalizeImageName('Forno Rosso Pizza Co.'), 'forno-rosso-pizza-co');
assert.equal(normalizeImageName('Crème Brûlée'), 'creme-brulee');

const resolveDish = (name, imageUrl = null, restaurantName = undefined) =>
  resolveDishImage({
    name,
    imageUrl,
    restaurantName,
    ...fixture,
    placeholder,
  });

assert.equal(resolveDish('Chicken Biryani'), '/chicken-biryani.webp');
assert.equal(resolveDish('BBQ Chicken Pizza'), '/bbq-chicken-pizza.webp');
assert.equal(resolveDish('Mini Tiramisu'), '/mini-tiramisu.webp');
assert.equal(resolveDish('Garden Herb Salad', null, 'Saffron Courtyard'), '/garden-herb-salad.webp');
assert.equal(resolveDish('Rose Lemonade'), '/rose-lemonade.webp');
assert.equal(
  resolveNamedImage({
    name: 'Sugar & Steam',
    images: restaurantRegistry.images,
    placeholder: '/restaurant-placeholder.svg',
  }),
  '/sugar-steam.webp',
);
assert.equal(resolveDish('Pepperoni and Mozzarella Pizza'), '/pepperoni-pizza.jpg');
assert.equal(resolveDish('Lahori Chicken Karahi'), '/chicken-karahi.jpg');
assert.equal(resolveDish('Charcoal Chicken Tikka'), '/chicken-tikka.jpg');
assert.equal(
  resolveDish('Chicken Biryani', null, 'Saffron Courtyard'),
  '/chicken-biryani.webp',
);
assert.equal(resolveDish('Unknown Dish', 'not a url'), placeholder);
assert.equal(resolveDish('Unknown Dish', 'data:image/png;base64,abc'), placeholder);
assert.equal(
  resolveDish('Seeded Dish', 'https://images.unsplash.com/photo-example'),
  placeholder,
);
assert.equal(
  resolveDish('Garden Herb Salad', 'http://localhost:3000/api/uploads/intentional.jpg'),
  'http://localhost:3000/api/uploads/intentional.jpg',
);
assert.equal(
  resolveDish('Salted Caramel Tart', null, 'Sugar & Steam'),
  '/owner-specific-tart.jpg',
);

const reverseRegistry = createImageRegistry([
  { path: 'chicken-biryani.jpg', url: '/chicken-biryani.jpg' },
  { path: 'chicken-biryani.webp', url: '/chicken-biryani.webp' },
]);
assert.equal(reverseRegistry.images['chicken-biryani'], '/chicken-biryani.webp');
assert.equal(
  resolveDishImage({
    name: 'Chicken Biryani',
    images: createImageRegistry([
      { path: 'chicken-biryani.jpg', url: '/chicken-biryani.jpg' },
    ]).images,
    restaurantOverrides: {},
    placeholder,
  }),
  '/chicken-biryani.jpg',
);
assert.equal(
  resolveNamedImage({
    name: 'Yumnest Garden',
    imageUrl: 'https://images.unsplash.com/restaurant-stock',
    images: { 'yumnest-garden': '/yumnest-garden.jpg' },
    placeholder: '/restaurant-placeholder.svg',
  }),
  '/yumnest-garden.jpg',
);

console.log('Image resolver checks passed (18 assertions).');