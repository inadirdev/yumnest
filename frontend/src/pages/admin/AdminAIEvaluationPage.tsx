import { BrainCircuit, Database, Info, ShoppingBag, Store, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminEmptyState } from '../../components/admin/AdminEmptyState';
import { AdminLoadingSkeleton } from '../../components/admin/AdminLoadingSkeleton';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { getApiErrorMessage } from '../../lib/apiError';
import { getRecommendationEvaluation } from '../../services/platformService';
import type { RecommendationEvaluation } from '../../services/platformService';

const metricDefinitions = [
  {
    key: 'hitRateAt10',
    label: 'Hit Rate @ 10',
    shortLabel: 'Hit Rate @ 10',
    description: 'Share of held-out next orders found in the top ten recommendations.',
    improvement: 'hitRateAt10PercentagePoints',
  },
  {
    key: 'precisionAt5',
    label: 'Precision @ 5',
    shortLabel: 'Precision @ 5',
    description: 'Average precision in the first five recommendation positions.',
    improvement: 'precisionAt5PercentagePoints',
  },
  {
    key: 'meanReciprocalRank',
    label: 'Mean Reciprocal Rank',
    shortLabel: 'Mean reciprocal rank',
    description: 'Rewards placing the relevant dish nearer the top of the list.',
    improvement: 'meanReciprocalRankPercentagePoints',
  },
  {
    key: 'coverage',
    label: 'Catalog Coverage',
    shortLabel: 'Catalog coverage',
    description: 'Share of the eligible catalog surfaced by the model.',
    improvement: 'coveragePercentagePoints',
  },
  {
    key: 'acceptanceRate',
    label: 'Synthetic Acceptance',
    shortLabel: 'Synthetic acceptance',
    description: 'Offline share of shown recommendations matching the next held-out order.',
    improvement: 'acceptanceRatePercentagePoints',
  },
] as const;

function percentage(value: number) {
  return new Intl.NumberFormat('en-PK', { style: 'percent', maximumFractionDigits: 1 }).format(value);
}

function metricValue(metrics: RecommendationEvaluation['hybrid'], key: string) {
  return metrics[key as keyof RecommendationEvaluation['hybrid']];
}

export function AdminAIEvaluationPage() {
  const evaluationQuery = useQuery({
    queryKey: ['recommendation-evaluation'],
    queryFn: getRecommendationEvaluation,
  });
  const report = evaluationQuery.data;
  const chartData = report ? metricDefinitions.map((metric) => ({
    metric: metric.shortLabel,
    'Hybrid model': Number(metricValue(report.hybrid, metric.key)) * 100,
    'Popularity baseline': Number(metricValue(report.popularityBaseline, metric.key)) * 100,
  })) : [];

  return (
    <div className="admin-page">
      <AdminPageHeader title="AI recommender evaluation" description="Offline model evaluation from the authorized recommender evaluation endpoint." />
      <div className="admin-ai-context"><BrainCircuit size={19} /><span>Model quality analysis</span><span className="admin-ai-context-pill">Offline evaluation</span></div>
      {evaluationQuery.isLoading ? <AdminLoadingSkeleton rows={5} /> : evaluationQuery.isError ? (
        <div className="admin-error-panel" role="alert"><div><strong>Evaluation results couldn’t be loaded.</strong><span>{getApiErrorMessage(evaluationQuery.error, 'Please try again.')}</span></div><button className="admin-button admin-button--secondary" onClick={() => void evaluationQuery.refetch()} type="button">Retry</button></div>
      ) : !report ? (
        <AdminEmptyState title="Evaluation unavailable" description="No evaluation report was returned by the recommender service." />
      ) : (
        <>
          <section aria-label="Evaluation dataset size" className="admin-stat-grid admin-stat-grid--compact">
            <AdminStatCard icon={<Users size={19} />} label="Customers" note="Synthetic evaluation dataset" tone="green" value={report.dataset.customers.toLocaleString()} />
            <AdminStatCard icon={<Store size={19} />} label="Restaurants" note="Represented in dataset" tone="orange" value={report.dataset.restaurants.toLocaleString()} />
            <AdminStatCard icon={<Database size={19} />} label="Menu items" note="Candidate catalog size" tone="blue" value={report.dataset.menuItems.toLocaleString()} />
            <AdminStatCard icon={<ShoppingBag size={19} />} label="Orders" note="Held-out evaluation history" tone="purple" value={report.dataset.orders.toLocaleString()} />
          </section>

          <section className="admin-card admin-ai-chart-card">
            <div className="admin-card-heading"><div><h3>Model comparison</h3><p>Hybrid recommender compared with the popularity baseline</p></div><span className="admin-ai-context-pill">{report.customersEvaluated.toLocaleString()} customers evaluated</span></div>
            <div className="admin-ai-chart">
              <ResponsiveContainer height="100%" minHeight={310} width="100%">
                <BarChart data={chartData} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
                  <CartesianGrid stroke="#edf0ee" strokeDasharray="3 3" vertical={false} />
                  <XAxis axisLine={false} dataKey="metric" interval={0} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                  <YAxis axisLine={false} domain={[0, 100]} tickFormatter={(value) => `${value}%`} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                  <Tooltip formatter={(value) => [`${Number(value).toFixed(1)}%`]} />
                  <Legend />
                  <Bar dataKey="Hybrid model" fill="#245746" radius={[5, 5, 0, 0]} barSize={26} />
                  <Bar dataKey="Popularity baseline" fill="#f4a261" radius={[5, 5, 0, 0]} barSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="admin-metric-card-grid" aria-label="Hybrid model performance metrics">
            {metricDefinitions.map((metric) => {
              const score = Number(metricValue(report.hybrid, metric.key));
              const pointsKey = metric.improvement;
              const points = report.improvement[pointsKey];
              return (
                <article className="admin-card admin-metric-card" key={metric.key}>
                  <div className="admin-metric-card-heading"><span>{metric.label}</span><span aria-label={metric.description} title={metric.description}><Info aria-hidden="true" size={15} /></span></div>
                  <strong>{percentage(score)}</strong>
                  <p>{metric.description}</p>
                  <span className={`admin-improvement${points >= 0 ? ' admin-improvement--positive' : ' admin-improvement--negative'}`}>
                    {points > 0 ? '+' : ''}{points.toFixed(2)} pp vs popularity baseline
                  </span>
                </article>
              );
            })}
          </section>

          <section className="admin-card admin-comparison-card">
            <div className="admin-card-heading"><div><h3>Metric comparison</h3><p>Values are sourced directly from the evaluation report.</p></div></div>
            <div className="admin-table-scroll">
              <table className="admin-data-table">
                <thead><tr><th scope="col">Metric</th><th scope="col">Hybrid model</th><th scope="col">Popularity baseline</th><th scope="col">Difference</th><th scope="col">What it measures</th></tr></thead>
                <tbody>{metricDefinitions.map((metric) => {
                  const hybridScore = Number(metricValue(report.hybrid, metric.key));
                  const baselineScore = Number(metricValue(report.popularityBaseline, metric.key));
                  const difference = report.improvement[metric.improvement];
                  return <tr key={metric.key}><th scope="row">{metric.label}</th><td><strong>{percentage(hybridScore)}</strong></td><td>{percentage(baselineScore)}</td><td className={difference >= 0 ? 'admin-positive-value' : 'admin-negative-value'}>{difference > 0 ? '+' : ''}{difference.toFixed(2)} pp</td><td>{metric.description}</td></tr>;
                })}</tbody>
              </table>
            </div>
          </section>

          <aside className="admin-methodology-note">
            <Info size={19} />
            <div><strong>How to interpret this report</strong><p>{report.note}</p><p><b>Synthetic acceptance is not customer conversion.</b> It is an offline metric over a held-out synthetic order; it does not represent real add-to-cart behavior or actual customer choices.</p></div>
          </aside>
        </>
      )}
    </div>
  );
}