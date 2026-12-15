import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { getApiErrorMessage } from '../lib/apiError';
import { getMyRestaurants } from '../services/restaurantManagementService';
import { downloadSalesPdf, getSales } from '../services/platformService';
import './platform.css';

export function SalesPage() {
  const restaurantsQuery = useQuery({
    queryKey: ['my-restaurants'],
    queryFn: getMyRestaurants,
  });
  const [restaurantId, setRestaurantId] = useState('');
  const selectedId = restaurantId || restaurantsQuery.data?.[0]?.id || '';
  const salesQuery = useQuery({
    queryKey: ['sales', selectedId],
    queryFn: () => getSales(selectedId),
    enabled: Boolean(selectedId),
  });
  const [error, setError] = useState<string | null>(null);

  async function download() {
    if (!selectedId) return;
    setError(null);
    try {
      const blob = await downloadSalesPdf(selectedId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'yumnest-sales.pdf';
      link.click();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(getApiErrorMessage(downloadError, 'The PDF could not be downloaded.'));
    }
  }

  const report = salesQuery.data;
  return (
    <OwnerWorkspace
      eyebrow="How the kitchen is doing"
      lede="See which days were busy and which dishes guests ordered most, then download the same numbers as a PDF."
      title="Sales"
    >
        <label className="platform-inline studio-picker">
          Restaurant
          <select onChange={(event) => setRestaurantId(event.target.value)} value={selectedId}>
            {(restaurantsQuery.data ?? []).map((restaurant) => (
              <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>
            ))}
          </select>
        </label>
        {report && (
          <div className="platform-card">
            <p>{report.orderCount} orders · PKR {report.revenue} from {report.from} to {report.to}</p>
            <div className="platform-chart">
              <ResponsiveContainer height="100%" width="100%">
                <BarChart data={report.days}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="orders" fill="#183d32" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <ul>
              {report.topItems.map((item) => (
                <li key={item.name}>{item.name} · {item.quantity} sold · PKR {item.revenue}</li>
              ))}
            </ul>
            <button className="button button-green" onClick={() => void download()} type="button">
              Download PDF
            </button>
          </div>
        )}
        {error && <p className="platform-error">{error}</p>}
        {salesQuery.isError && (
          <p className="platform-error">{getApiErrorMessage(salesQuery.error, 'Sales could not be loaded.')}</p>
        )}
    </OwnerWorkspace>
  );
}
