import { RecommendationCache } from './recommendation-cache';

describe('recommendation cache', () => {
  it('keeps a customer result for 15 minutes and then drops it', () => {
    let now = 1_000;
    const cache = new RecommendationCache<string>(15 * 60 * 1000, () => now);
    cache.set('customer-1:10', 'fresh');
    expect(cache.get('customer-1:10')).toBe('fresh');
    now += 15 * 60 * 1000 - 1;
    expect(cache.get('customer-1:10')).toBe('fresh');
    now += 1;
    expect(cache.get('customer-1:10')).toBeUndefined();
  });

  it('forgets a customer without clearing anyone else', () => {
    const cache = new RecommendationCache<string>();
    cache.set('customer-1:10', 'one');
    cache.set('customer-2:10', 'two');
    cache.invalidateUser('customer-1');
    expect(cache.get('customer-1:10')).toBeUndefined();
    expect(cache.get('customer-2:10')).toBe('two');
  });
});
