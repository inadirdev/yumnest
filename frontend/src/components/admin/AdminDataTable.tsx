import type { ReactNode } from 'react';

export interface AdminColumn<T> {
  key: string;
  heading: string;
  render: (row: T) => ReactNode;
  className?: string;
}

export function AdminDataTable<T extends { id: string }>({
  rows,
  columns,
  emptyMessage = 'No matching records found.',
}: {
  rows: T[];
  columns: AdminColumn<T>[];
  emptyMessage?: string;
}) {
  return (
    <div className="admin-table-scroll">
      <table className="admin-data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th className={column.className} key={column.key} scope="col">
                {column.heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => (
                <td className={column.className} key={column.key}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          )) : (
            <tr>
              <td className="admin-table-empty" colSpan={columns.length}>{emptyMessage}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}