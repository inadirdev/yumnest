import { ChevronLeft, ChevronRight } from 'lucide-react';

export function AdminPagination({
  page,
  totalPages,
  total,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onChange: (page: number) => void;
}) {
  if (total === 0) return null;
  const pages = Math.max(totalPages, 1);

  return (
    <div className="admin-pagination">
      <span>{total.toLocaleString()} matching records</span>
      <div className="admin-pagination-controls">
        <button
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          type="button"
        >
          <ChevronLeft size={17} /> Previous
        </button>
        <span>Page {page} of {pages}</span>
        <button
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          type="button"
        >
          Next <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}