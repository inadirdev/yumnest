import { Clock3, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { notifyCartAddResult } from '../cart/cartMessages';
import { useCart } from '../cart/useCart';
import { getDishImage } from '../lib/imageResolver';
import type { MenuItem } from '../types/catalog';
import { ImageWithFallback } from './ImageWithFallback';

interface DishCardProps {
  dish: MenuItem;
}

export function DishCard({ dish }: DishCardProps) {
  const { addItem } = useCart();
  const hasCustomizations = dish.customizationGroups.length > 0;

  return (
    <article className="dish-card">
      <div className="dish-card-image-wrap">
        <ImageWithFallback
          alt={dish.name}
          className="dish-card-image"
          src={getDishImage(dish.name, dish.imageUrl, dish.restaurant.name)}
        />
        <span className="dish-time">
          <Clock3 size={13} aria-hidden="true" />
          {dish.preparationTime} min
        </span>
      </div>
      <div className="dish-card-copy">
        <span className="dish-category">{dish.category.name}</span>
        <h3>
          {dish.isAvailable ? (
            <Link to={`/menu/${dish.id}`}>{dish.name}</Link>
          ) : (
            dish.name
          )}
        </h3>
        <p>{dish.restaurant.name}</p>
        <div className="dish-card-bottom">
          <span className="dish-price">PKR {dish.price}</span>
          <span
            className={dish.isAvailable ? 'dish-available' : 'dish-unavailable'}
          >
            {dish.isAvailable ? 'Available' : 'Unavailable'}
          </span>
        </div>
        {dish.isAvailable &&
          (hasCustomizations ? (
            <Link
              className="dish-add-button"
              to={`/menu/${dish.id}`}
            >
              Choose options
              <Plus aria-hidden="true" size={15} />
            </Link>
          ) : (
            <button
              className="dish-add-button"
              onClick={() =>
                notifyCartAddResult(addItem(dish), dish)
              }
              type="button"
            >
              Add to cart
              <Plus aria-hidden="true" size={15} />
            </button>
          ))}
      </div>
    </article>
  );
}
