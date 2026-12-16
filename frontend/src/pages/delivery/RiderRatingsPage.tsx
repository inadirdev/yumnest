import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { getMyRiderScore } from '../../services/orderService';

export function RiderRatingsPage() {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['my-rider-score', user?.id], queryFn: getMyRiderScore, enabled: Boolean(user), refetchInterval: 60_000 });
  const average = query.data?.averageRating ?? 0;
  return (
    <div className="delivery-page">
      <div className="role-page-heading"><div><p className="role-page-eyebrow">Customer feedback</p><h2>My ratings</h2><p>Your average rating is based on actual customer ratings for delivered orders.</p></div></div>
      {query.isLoading && <div aria-label="Loading ratings" className="role-loading-line" />}
      {query.isError && <div className="role-empty-state"><Star size={23} /><h3>Ratings could not be loaded</h3><p>Try again to refresh your performance summary.</p><button className="role-button" onClick={() => void query.refetch()} type="button">Retry</button></div>}
      {query.isSuccess && query.data.ratingCount === 0 && <div className="role-empty-state"><Star size={23} /><h3>No ratings yet</h3><p>Customers can rate a delivery after it has been completed.</p></div>}
      {query.isSuccess && query.data.ratingCount > 0 && <section className="delivery-rating-summary"><div className="delivery-rating-average"><strong>{average.toFixed(1)}</strong><span className="delivery-rating-stars" aria-label={`${average.toFixed(1)} out of 5`} role="img">{Array.from({ length: 5 }, (_, index) => <Star fill={index < Math.round(average) ? 'currentColor' : 'none'} key={index} size={16} />)}</span></div><div className="delivery-rating-copy"><strong>{query.data.ratingCount} customer ratings</strong><br />Your current average across deliveries that customers have rated.<p>Individual rating comments and a distribution breakdown are not exposed by the current rider API.</p></div></section>}
    </div>
  );
}