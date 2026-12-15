import { conflictsWithDiet } from '../recommendation-scoring';
import { evaluateRecommender } from './evaluate-recommendations';
import { buildSyntheticDataset } from './synthetic-dataset';

describe('recommendation evaluation', () => {
  it('builds a reproducible dataset and reports both models', () => {
    const first = buildSyntheticDataset();
    const second = buildSyntheticDataset();
    expect(first.customers).toHaveLength(40);
    expect(new Set(first.items.map((item) => item.restaurantId)).size).toBe(8);
    expect(first.items.length).toBeGreaterThanOrEqual(145);
    expect(first.items.length).toBeLessThanOrEqual(160);
    expect(first.orders).toHaveLength(2000);
    expect(second).toEqual(first);

    for (const customer of first.customers) {
      const holdout = first.orders.find(
        (order) =>
          order.customerId === customer.id && order.createdAt === first.holdoutAt,
      );
      const dish = first.items.find((item) => item.id === holdout?.itemId);
      expect(dish?.isAvailable).toBe(true);
      expect(
        conflictsWithDiet(
          dish?.name ?? '',
          dish?.dietaryTags ?? [],
          customer.preference.dietaryRestrictions,
        ),
      ).toBe(false);
    }

    const report = evaluateRecommender(first);
    expect(evaluateRecommender(second)).toEqual(report);
    for (const metrics of [report.hybrid, report.popularityBaseline]) {
      for (const value of Object.values(metrics)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
    expect(report.dataset.orders).toBe(2000);
    expect(report.note).toContain('No rows were written');
  });
});
