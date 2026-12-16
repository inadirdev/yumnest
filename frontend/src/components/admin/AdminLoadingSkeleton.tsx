export function AdminLoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-label="Loading data" className="admin-skeleton-list" role="status">
      {Array.from({ length: rows }, (_, index) => (
        <span className="admin-skeleton-row" key={index} />
      ))}
    </div>
  );
}