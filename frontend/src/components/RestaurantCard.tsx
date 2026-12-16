import { ArrowUpRight, MapPin, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  getRestaurantImage,
  restaurantPlaceholderImage,
} from '../lib/imageResolver';
import type { Restaurant } from '../types/catalog';
import { ImageWithFallback } from './ImageWithFallback';

interface RestaurantCardProps {
  restaurant: Restaurant;
}

export function RestaurantCard({ restaurant }: RestaurantCardProps) {
  const rating = Number(restaurant.rating);

  return (
    <article className="restaurant-card">
      <div className="restaurant-card-image-wrap">
        <ImageWithFallback
          alt={`${restaurant.name} dining`}
          className="restaurant-card-image"
          fallback={restaurantPlaceholderImage}
          src={getRestaurantImage(restaurant.name, restaurant.imageUrl)}
        />
        <span className="restaurant-cuisine">{restaurant.cuisine}</span>
      </div>
      <div className="restaurant-card-content">
        <div className="restaurant-card-title-row">
          <h3>
            <Link to={`/restaurants/${restaurant.id}`}>{restaurant.name}</Link>
          </h3>
          {rating > 0 && (
            <span className="rating">
              <Star size={14} fill="currentColor" aria-hidden="true" />
              {rating.toFixed(1)}
            </span>
          )}
        </div>
        <p className="restaurant-description">
          {restaurant.description || 'Restaurant description not provided.'}
        </p>
        <div className="restaurant-card-bottom">
          <span className="location-meta">
            <MapPin size={14} aria-hidden="true" />
            {restaurant.city}
          </span>
          <Link
            aria-label={`View ${restaurant.name}`}
            className="round-link"
            to={`/restaurants/${restaurant.id}`}
          >
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
