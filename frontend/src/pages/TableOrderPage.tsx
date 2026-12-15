import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { getTableByToken } from '../services/platformService';
import './platform.css';

const TABLE_KEY = 'yumnest.table';

export function rememberTable(table: {
  qrToken: string;
  restaurantId: string;
  label: string;
  restaurantName: string;
}) {
  sessionStorage.setItem(TABLE_KEY, JSON.stringify(table));
}

export function readRememberedTable(): {
  qrToken: string;
  restaurantId: string;
  label: string;
  restaurantName: string;
} | null {
  const raw = sessionStorage.getItem(TABLE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      qrToken?: string;
      restaurantId?: string;
      label?: string;
      restaurantName?: string;
    };
    if (!parsed.qrToken || !parsed.restaurantId || !parsed.label) return null;
    return {
      qrToken: parsed.qrToken,
      restaurantId: parsed.restaurantId,
      label: parsed.label,
      restaurantName: parsed.restaurantName ?? 'this restaurant',
    };
  } catch {
    return null;
  }
}

export function TableOrderPage() {
  const { token = '' } = useParams();
  const tableQuery = useQuery({
    queryKey: ['table-token', token],
    queryFn: () => getTableByToken(token),
    enabled: /^[a-f0-9]{20,64}$/i.test(token),
  });
  const table = tableQuery.data;

  return (
    <section className="platform-page">
      <div className="page-container">
        <span className="eyebrow">You are at the table</span>
        <h1>{table ? `${table.label} at ${table.restaurantName}` : 'Table ordering'}</h1>
        {tableQuery.isError && <p className="platform-error">This table code is not active.</p>}
        {table && (
          <div className="platform-card">
            <p>Order from the menu for this table. The kitchen receives it as a dine-in order.</p>
            <Link
              className="button button-green"
              onClick={() =>
                rememberTable({
                  qrToken: table.qrToken,
                  restaurantId: table.restaurantId,
                  label: table.label,
                  restaurantName: table.restaurantName,
                })
              }
              to={`/restaurants/${table.restaurantId}`}
            >
              Open the menu
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
