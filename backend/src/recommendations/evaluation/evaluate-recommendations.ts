import { rankByPopularity, rankMenu } from '../recommendation-scoring';
import {
  buildSyntheticDataset,
  historyForCustomer,
  type SyntheticDataset,
} from './synthetic-dataset';

export interface MetricSet {
  hitRateAt10: number;
  precisionAt5: number;
  meanReciprocalRank: number;
  coverage: number;
  acceptanceRate: number;
}

export interface EvaluationReport {
  dataset: {
    seed: number;
    customers: number;
    restaurants: number;
    menuItems: number;
    orders: number;
  };
  customersEvaluated: number;
  hybrid: MetricSet;
  popularityBaseline: MetricSet;
  improvement: {
    hitRateAt10PercentagePoints: number;
    precisionAt5PercentagePoints: number;
    meanReciprocalRankPercentagePoints: number;
    coveragePercentagePoints: number;
    acceptanceRatePercentagePoints: number;
  };
  note: string;
}

export function evaluateRecommender(
  dataset: SyntheticDataset = buildSyntheticDataset(),
): EvaluationReport {
  const training = dataset.orders.filter(
    (order) => order.createdAt < dataset.holdoutAt,
  );
  const popularity = new Map<string, number>();
  for (const order of training) {
    popularity.set(
      order.itemId,
      (popularity.get(order.itemId) ?? 0) + order.quantity,
    );
  }
  const items = dataset.items.map((item) => ({
    ...item,
    orderCount: popularity.get(item.id) ?? 0,
  }));
  const catalogSize = items.filter(
    (item) => item.isAvailable && item.restaurantOpen,
  ).length;
  const hybrid = emptyTotals();
  const baseline = emptyTotals();

  for (const customer of dataset.customers) {
    const history = historyForCustomer(
      dataset,
      customer.id,
      dataset.holdoutAt,
    );
    const ranked = rankMenu(
      items,
      customer.preference,
      history,
      items.length,
    );
    const popular = rankByPopularity(
      items,
      customer.preference,
      items.length,
    );
    collect(hybrid, ranked.map((item) => item.itemId), customer.holdoutItemId);
    collect(baseline, popular, customer.holdoutItemId);
  }

  const hybridMetrics = finalize(hybrid, dataset.customers.length, catalogSize);
  const baselineMetrics = finalize(
    baseline,
    dataset.customers.length,
    catalogSize,
  );
  return {
    dataset: {
      seed: dataset.seed,
      customers: dataset.customers.length,
      restaurants: new Set(dataset.items.map((item) => item.restaurantId)).size,
      menuItems: dataset.items.length,
      orders: dataset.orders.length,
    },
    customersEvaluated: dataset.customers.length,
    hybrid: hybridMetrics,
    popularityBaseline: baselineMetrics,
    improvement: {
      hitRateAt10PercentagePoints: points(
        hybridMetrics.hitRateAt10,
        baselineMetrics.hitRateAt10,
      ),
      precisionAt5PercentagePoints: points(
        hybridMetrics.precisionAt5,
        baselineMetrics.precisionAt5,
      ),
      meanReciprocalRankPercentagePoints: points(
        hybridMetrics.meanReciprocalRank,
        baselineMetrics.meanReciprocalRank,
      ),
      coveragePercentagePoints: points(
        hybridMetrics.coverage,
        baselineMetrics.coverage,
      ),
      acceptanceRatePercentagePoints: points(
        hybridMetrics.acceptanceRate,
        baselineMetrics.acceptanceRate,
      ),
    },
    note:
      'In-memory synthetic dataset only. No rows were written to the Yumnest database. Each customer’s most recent order was held out, and both models used the same open-kitchen and dietary filters. Acceptance rate is the share of shown recommendations that match the dish the customer ordered next.',
  };
}

interface Totals {
  hits: number;
  precision: number;
  reciprocal: number;
  impressions: number;
  acceptances: number;
  covered: Set<string>;
}

function emptyTotals(): Totals {
  return {
    hits: 0,
    precision: 0,
    reciprocal: 0,
    impressions: 0,
    acceptances: 0,
    covered: new Set<string>(),
  };
}

function collect(totals: Totals, rankedIds: string[], relevantId: string): void {
  const top10 = rankedIds.slice(0, 10);
  const top5 = rankedIds.slice(0, 5);
  if (top10.includes(relevantId)) totals.hits += 1;
  totals.precision += (top5.includes(relevantId) ? 1 : 0) / 5;
  const rank = rankedIds.indexOf(relevantId);
  if (rank >= 0) totals.reciprocal += 1 / (rank + 1);
  totals.impressions += top10.length;
  if (top10.includes(relevantId)) totals.acceptances += 1;
  for (const id of top10) totals.covered.add(id);
}

function finalize(totals: Totals, customers: number, catalogSize: number): MetricSet {
  return {
    hitRateAt10: ratio(totals.hits, customers),
    precisionAt5: ratio(totals.precision, customers),
    meanReciprocalRank: ratio(totals.reciprocal, customers),
    coverage: ratio(totals.covered.size, catalogSize),
    acceptanceRate: ratio(totals.acceptances, totals.impressions),
  };
}

function points(proposed: number, baseline: number): number {
  return Number(((proposed - baseline) * 100).toFixed(2));
}

function ratio(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Number((part / whole).toFixed(4));
}
