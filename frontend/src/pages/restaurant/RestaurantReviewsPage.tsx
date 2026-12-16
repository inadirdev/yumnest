import { useQuery } from '@tanstack/react-query';
import { MessageSquareText, Star } from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { useRestaurantWorkspace } from '../../contexts/RestaurantWorkspaceContext';
import { getReviews } from '../../services/platformService';

export function RestaurantReviewsPage() {
  const { user } = useAuth();
  const { restaurants, selectedRestaurantId } = useRestaurantWorkspace();
  const restaurantIds = selectedRestaurantId ? [selectedRestaurantId] : restaurants.map((restaurant) => restaurant.id);
  const query = useQuery({
    queryKey: ['owner-reviews', user?.id, restaurantIds],
    queryFn: async () => (await Promise.all(restaurantIds.map(async (restaurantId) => {
      const restaurant = restaurants.find((item) => item.id === restaurantId);
      const reviews = await getReviews(restaurantId);
      return reviews.map((review) => ({ ...review, restaurantName: restaurant?.name ?? 'Restaurant' }));
    }))).flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    enabled: restaurantIds.length > 0,
  });
  const average = query.data?.length ? query.data.reduce((sum, review) => sum + review.rating, 0) / query.data.length : 0;

  return (
    <div className="restaurant-page">
      <div className="role-page-heading"><div><p className="role-page-eyebrow">Guest feedback</p><h2>Customer reviews</h2><p>Feedback for restaurants owned by your account.</p></div></div>
      <section className="role-panel">
        <div className="role-panel-heading"><div><h3>Rating summary</h3><p>{query.data?.length ?? 0} reviews in selected scope</p></div></div>
        <div className="restaurant-rating-summary"><strong>{average ? average.toFixed(1) : '—'}</strong><span aria-label={`${average.toFixed(1)} out of 5 stars`} className="restaurant-rating-stars">{Array.from({ length: 5 }, (_, index) => <Star fill={index < Math.round(average) ? 'currentColor' : 'none'} key={index} size={19} />)}</span><span className="restaurant-rating-copy">Average customer rating</span></div>
      </section>
      {query.isLoading ? <div aria-label="Loading reviews" className="role-loading-line" /> : query.error ? <div className="role-empty-state"><MessageSquareText size={22} /><h3>Reviews could not be loaded</h3><p>Refresh the page and try again.</p></div> : query.data?.length ? (
        <section className="role-panel"><div className="role-panel-heading"><div><h3>Recent feedback</h3><p>Reviews are read-only and scoped to your restaurants.</p></div></div><div className="restaurant-review-list">
          {query.data.map((review) => <article className="restaurant-review-item" key={review.id}><div className="restaurant-review-top"><div><strong>{review.customerName}</strong><span>{review.restaurantName} · {new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium' }).format(new Date(review.createdAt))}</span></div><span className="restaurant-review-rating"><Star fill="currentColor" size={14} /> {review.rating.toFixed(1)}</span></div><p>{review.comment || 'No written comment provided.'}</p></article>)}
        </div></section>
      ) : <div className="role-empty-state"><MessageSquareText size={22} /><h3>No customer reviews yet</h3><p>When customers leave feedback for your restaurants, it will appear here.</p></div>}
    </div>
  );
}