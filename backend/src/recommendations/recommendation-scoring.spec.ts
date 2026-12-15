import {
  conflictsWithDiet,
  isRestaurantOpen,
  isWithinHistoryWindow,
  priceFit,
  rankMenu,
  scoringWeights,
  type ScoringItem,
} from './recommendation-scoring';

function item(overrides: Partial<ScoringItem> & Pick<ScoringItem, 'id' | 'name'>): ScoringItem {
  return {
    restaurantId: 'restaurant-1',
    restaurantName: 'Saffron Courtyard',
    price: 650,
    cuisine: 'Pakistani',
    dietaryTags: [],
    isAvailable: true,
    restaurantOpen: true,
    rating: 4.5,
    orderCount: 12,
    ...overrides,
  };
}

describe('recommendation scoring', () => {
  it('keeps meat dishes away from a vegetarian customer', () => {
    const ranked = rankMenu(
      [
        item({ id: 'karahi', name: 'Lahori Chicken Karahi' }),
        item({ id: 'daal', name: 'Daal Makhni', price: 500 }),
      ],
      {
        preferredCuisines: ['Pakistani'],
        dietaryRestrictions: ['vegetarian'],
        minPrice: 200,
        maxPrice: 900,
      },
      [],
    );
    expect(ranked.map((dish) => dish.name)).toEqual(['Daal Makhni']);
  });

  it('recognises dietary conflicts from dish names on the live menu', () => {
    expect(conflictsWithDiet('Classic Smash Burger', [], ['vegetarian'])).toBe(true);
    expect(conflictsWithDiet('Garden Bean Burger', [], ['vegetarian'])).toBe(false);
    expect(conflictsWithDiet('Veggie Nuggets', [], ['vegetarian'])).toBe(false);
    expect(conflictsWithDiet('Pepperoni and Mozzarella Pizza', [], ['halal'])).toBe(true);
    expect(conflictsWithDiet('Vegetable Fried Rice', [], ['vegan'])).toBe(false);
    expect(conflictsWithDiet('Almond Milk', [], ['vegan'])).toBe(false);
    expect(conflictsWithDiet('Daal Makhni', [], ['vegan'])).toBe(true);
    expect(conflictsWithDiet('Daal Makhni', [], ['vegetarian'])).toBe(false);
    expect(conflictsWithDiet('Triple-Decker Club Sandwich', [], ['vegetarian'])).toBe(true);
  });

  it('drops unavailable dishes and dishes from closed restaurants', () => {
    const ranked = rankMenu(
      [
        item({ id: 'closed', name: 'Chicken Biryani', restaurantOpen: false }),
        item({ id: 'gone', name: 'Beef Nihari', isAvailable: false }),
        item({ id: 'open', name: 'Fresh Salad', price: 400 }),
      ],
      emptyPreference(),
      [],
    );
    expect(ranked.map((dish) => dish.itemId)).toEqual(['open']);
  });

  it('checks opening hours, including kitchens that close after midnight', () => {
    const evening = new Date('2026-12-13T18:30:00');
    const afternoon = new Date('2026-12-13T14:00:00');
    expect(isRestaurantOpen('11:00', '23:00', evening)).toBe(true);
    expect(isRestaurantOpen('11:00', '17:00', evening)).toBe(false);
    expect(isRestaurantOpen('18:00', '02:00', evening)).toBe(true);
    expect(isRestaurantOpen('18:00', '02:00', afternoon)).toBe(false);
    expect(isRestaurantOpen(null, null, evening)).toBe(true);
  });

  it('scores a price inside the budget higher than a price outside it', () => {
    expect(priceFit(650, 400, 900)).toBe(1);
    expect(priceFit(1200, 400, 900)).toBeLessThan(1);
    expect(priceFit(1200, 400, 900)).toBeGreaterThan(0);
    expect(priceFit(2000, 400, 900)).toBe(0);
    const ranked = rankMenu(
      [
        item({ id: 'dear', name: 'Beef Nihari', price: 1400, orderCount: 8, rating: 4.6 }),
        item({ id: 'fit', name: 'Chicken Karahi', price: 650, orderCount: 8, rating: 4.6 }),
      ],
      {
        preferredCuisines: [],
        dietaryRestrictions: [],
        minPrice: 400,
        maxPrice: 900,
      },
      [],
    );
    expect(ranked[0]?.itemId).toBe('fit');
    expect(ranked[0]?.reasons).toContain('Fits your preferred price range');
  });

  it('uses cuisine preference and does not invent a cuisine match', () => {
    const ranked = rankMenu(
      [
        item({ id: 'pak', name: 'Chicken Karahi', cuisine: 'Pakistani' }),
        item({
          id: 'it',
          name: 'Tomato Basil Pasta',
          cuisine: 'Italian',
          restaurantName: 'Tavola Verde',
        }),
      ],
      {
        preferredCuisines: ['Italian'],
        dietaryRestrictions: [],
        minPrice: null,
        maxPrice: null,
      },
      [],
    );
    expect(ranked[0]?.itemId).toBe('it');
    expect(ranked[0]?.reasons).toContain('Matches your preferred Italian cuisine');
    expect(ranked[0]?.reasons.join(' ')).not.toContain('price range');
  });

  it('ranks a previously ordered dish above an unrelated dish', () => {
    const history = Array.from({ length: 6 }, () => ({
      itemId: 'karahi',
      name: 'Chicken Karahi',
      cuisine: 'Pakistani',
      dietaryTags: [],
      quantity: 1,
    }));
    const ranked = rankMenu(
      [
        item({ id: 'karahi', name: 'Chicken Karahi', orderCount: 6 }),
        item({
          id: 'cake',
          name: 'Chocolate Cake',
          cuisine: 'Desserts and Beverages',
          restaurantName: 'Sugar and Steam',
          orderCount: 30,
          rating: 4.8,
        }),
      ],
      emptyPreference(),
      history,
    );
    expect(ranked[0]?.itemId).toBe('karahi');
    expect(ranked[0]?.reasons[0]).toContain('Chicken Karahi');
    expect(ranked[0]?.reasons.join(' ')).not.toContain('preferred');
  });

  it('redistributes the history weight for a new customer', () => {
    expect(scoringWeights(false)).toEqual({
      history: 0,
      cuisine: 1 / 3,
      price: 1 / 3,
      rating: 1 / 3,
    });
    const ranked = rankMenu(
      [item({ id: 'salad', name: 'Fresh Salad', cuisine: 'Pakistani', price: 450 })],
      {
        preferredCuisines: ['Pakistani'],
        dietaryRestrictions: [],
        minPrice: 200,
        maxPrice: 800,
      },
      [],
    );
    expect(ranked[0]?.score).toBe(1);
    expect(ranked[0]?.reasons.join(' ')).not.toContain('ordered');
  });

  it('keeps every score between 0 and 1 and removes duplicate dish names', () => {
    const ranked = rankMenu(
      [
        item({ id: 'a', name: 'Chicken Karahi', restaurantId: 'one', price: 700 }),
        item({
          id: 'b',
          name: 'Chicken Karahi',
          restaurantId: 'two',
          restaurantName: 'Other Kitchen',
          price: 500,
        }),
        item({ id: 'c', name: 'Fresh Salad', price: 300, orderCount: 0, rating: null }),
      ],
      emptyPreference(),
      [],
      10,
    );
    expect(ranked.filter((dish) => dish.name === 'Chicken Karahi')).toHaveLength(1);
    for (const dish of ranked) {
      expect(dish.score).toBeGreaterThanOrEqual(0);
      expect(dish.score).toBeLessThanOrEqual(1);
    }
  });

  it('changes the ranking when the customer history changes', () => {
    const dishes = [
      item({ id: 'karahi', name: 'Chicken Karahi' }),
      item({
        id: 'pasta',
        name: 'Tomato Basil Pasta',
        cuisine: 'Italian',
        restaurantName: 'Tavola Verde',
      }),
    ];
    const karahiHistory = [
      {
        itemId: 'karahi',
        name: 'Chicken Karahi',
        cuisine: 'Pakistani',
        dietaryTags: [],
        quantity: 4,
      },
    ];
    const pastaHistory = [
      {
        itemId: 'pasta',
        name: 'Tomato Basil Pasta',
        cuisine: 'Italian',
        dietaryTags: [],
        quantity: 4,
      },
    ];
    expect(rankMenu(dishes, emptyPreference(), karahiHistory)[0]?.itemId).toBe('karahi');
    expect(rankMenu(dishes, emptyPreference(), pastaHistory)[0]?.itemId).toBe('pasta');
  });

  it('does not name an unrelated dish when the only overlap is a dietary tag', () => {
    const ranked = rankMenu(
      [
        item({
          id: 'lassi',
          name: 'Mango Lassi',
          cuisine: 'Pakistani',
          dietaryTags: ['vegetarian'],
          orderCount: 2,
          rating: null,
        }),
      ],
      emptyPreference(),
      [
        {
          itemId: 'salad',
          name: 'Tomato and Mozzarella Salad',
          cuisine: 'Italian',
          dietaryTags: ['vegetarian'],
          quantity: 3,
        },
      ],
    );
    expect(ranked[0]?.reasons.join(' ')).not.toContain('Tomato and Mozzarella Salad');
    expect(ranked[0]?.reasons.join(' ')).toContain('Similar to dishes you have ordered');
  });

  it('limits history to the last 90 days', () => {
    const now = Date.parse('2026-12-13T12:00:00Z');
    const day = 24 * 60 * 60 * 1000;
    expect(isWithinHistoryWindow(now - 90 * day, now)).toBe(true);
    expect(isWithinHistoryWindow(now - 90 * day - 1, now)).toBe(false);
    expect(isWithinHistoryWindow(now + 1, now)).toBe(false);
  });
});

function emptyPreference() {
  return {
    preferredCuisines: [],
    dietaryRestrictions: [],
    minPrice: null,
    maxPrice: null,
  };
}
