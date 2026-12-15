import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { notifyCartAddResult } from '../cart/cartMessages';
import type { AddItemResult } from '../cart/cartTypes';
import { useCart } from '../cart/useCart';
import { getApiErrorMessage } from '../lib/apiError';
import { imageForCuisine } from '../lib/demoCatalog';
import {
  getRecommendations,
  recordRecommendationEvent,
  type RecommendedDish,
} from '../services/platformService';
import type { MenuItem } from '../types/catalog';
import { ImageWithFallback } from './ImageWithFallback';
import '../pages/platform.css';

export function PersonalizedRecommendations() {
  const { user } = useAuth();
  const { addItem } = useCart();
  const queryClient = useQueryClient();
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const query = useQuery({
    queryKey: ['recommendations', user?.id],
    queryFn: () => getRecommendations(),
    enabled: user?.role === 'CUSTOMER',
  });

  if (user?.role !== 'CUSTOMER') return null;

  async function refresh() {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const data = await getRecommendations(10, true);
      queryClient.setQueryData(['recommendations', user?.id], data);
    } catch (error) {
      setRefreshError(
        getApiErrorMessage(error, 'Recommendations could not be refreshed.'),
      );
    } finally {
      setRefreshing(false);
    }
  }

  const recommendations = query.data?.recommendations ?? [];
  const errorMessage =
    refreshError ??
    (query.isError
      ? getApiErrorMessage(query.error, 'Recommendations could not be loaded.')
      : null);

  return (
    <section className="section-pad for-you" aria-labelledby="for-you-title">
      <div className="page-container">
        <div className="for-you-head">
          <div>
            <span className="eyebrow">For you</span>
            <h2 id="for-you-title">Recommended For You</h2>
            <p>AI-powered food suggestions based on your preferences.</p>
          </div>
          <button
            className="button button-outline"
            disabled={refreshing || query.isPending}
            onClick={() => void refresh()}
            type="button"
          >
            <RefreshCw aria-hidden="true" size={16} />
            Refresh
          </button>
        </div>
        {query.isPending && (
          <p className="for-you-state">Finding dishes that match your taste.</p>
        )}
        {errorMessage && (
          <p className="for-you-state platform-error" role="alert">
            {errorMessage}
          </p>
        )}
        {query.isSuccess && recommendations.length === 0 && (
          <p className="for-you-state">
            No open kitchens have a dish that fits your preferences right now.
          </p>
        )}
        {recommendations.length > 0 && (
          <div className="for-you-grid">
            {recommendations.map((dish) => (
              <RecommendationCard
                dish={dish}
                key={dish.item_id}
                onAdd={() => addRecommendedDish(dish, addItem)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function RecommendationCard({
  dish,
  onAdd,
}: {
  dish: RecommendedDish;
  onAdd: () => void;
}) {
  const image = imageForCuisine(dish.cuisine);
  const match = `${Math.round(dish.score * 100)}% match`;

  function rememberClick() {
    void recordRecommendationEvent({
      itemId: dish.item_id,
      eventType: 'CLICK',
      score: dish.score,
    }).catch(() => undefined);
  }

  return (
    <article className="dish-card for-you-card">
      <div className="dish-card-image-wrap">
        <ImageWithFallback
          alt={dish.name}
          className="dish-card-image"
          fallback={image}
          src={dish.image_url || image}
        />
        <span className="dish-time">{match}</span>
      </div>
      <div className="dish-card-copy">
        <span className="dish-category">{dish.cuisine}</span>
        <h3>
          <Link onClick={rememberClick} to={`/menu/${dish.item_id}`}>
            {dish.name}
          </Link>
        </h3>
        <p>{dish.restaurant}</p>
        {dish.rating != null && (
          <p className="for-you-rating">Restaurant rating {dish.rating.toFixed(1)}</p>
        )}
        {dish.reasons.length > 0 && (
          <ul className="for-you-reasons">
            {dish.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
        <div className="dish-card-bottom">
          <span className="dish-price">PKR {formatPrice(dish.price)}</span>
        </div>
        {dish.has_customizations ? (
          <Link
            className="dish-add-button"
            onClick={rememberClick}
            to={`/menu/${dish.item_id}`}
          >
            Choose options
            <Plus aria-hidden="true" size={15} />
          </Link>
        ) : (
          <button className="dish-add-button" onClick={onAdd} type="button">
            Add to cart
            <Plus aria-hidden="true" size={15} />
          </button>
        )}
      </div>
    </article>
  );
}

function addRecommendedDish(
  dish: RecommendedDish,
  addItem: (item: MenuItem) => AddItemResult,
) {
  const item = toCartItem(dish);
  const result = addItem(item);
  notifyCartAddResult(result, item);
  if (result === 'added') {
    void recordRecommendationEvent({
      itemId: dish.item_id,
      eventType: 'ADD_TO_CART',
      score: dish.score,
    }).catch(() => undefined);
  }
}

function toCartItem(dish: RecommendedDish): MenuItem {
  return {
    id: dish.item_id,
    restaurantId: dish.restaurant_id,
    restaurant: { id: dish.restaurant_id, name: dish.restaurant },
    categoryId: '',
    category: { id: '', name: dish.cuisine, description: null, imageUrl: null },
    name: dish.name,
    description: null,
    price: dish.price.toFixed(2),
    imageUrl: dish.image_url,
    preparationTime: 0,
    isAvailable: true,
    dietaryTags: [],
    customizationGroups: [],
    createdAt: '',
    updatedAt: '',
  };
}

function formatPrice(price: number): string {
  return Number.isInteger(price) ? String(price) : price.toFixed(2);
}

export function RecommendationsStrip() {
  return <PersonalizedRecommendations />;
}
