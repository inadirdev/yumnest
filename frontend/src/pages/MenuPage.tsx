import { ArrowLeft, Clock3, Leaf, MapPin } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { notifyCartAddResult } from '../cart/cartMessages';
import { useCart } from '../cart/useCart';
import { MenuCustomizationSelector } from '../components/MenuCustomizationSelector';
import { DataNotice } from '../components/DataNotice';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { useMenuItem } from '../hooks/useMenuItems';
import { formatMoney, parsePrice } from '../cart/cartValidation';
import { getDishImage } from '../lib/imageResolver';
import { isUuid } from '../lib/uuid';
import type { CustomizationSelection, MenuItem } from '../types/catalog';

export function MenuPage() {
  const { id = '' } = useParams();
  const isValidId = isUuid(id);
  const query = useMenuItem(isValidId ? id : '');
  const item = query.data;

  return (
    <section className="detail-page section-pad">
      <div className="page-container">
        <Link className="text-link detail-back" to="/restaurants">
          <ArrowLeft size={16} />
          Back to restaurants
        </Link>
        {isValidId && query.isLoading && (
          <div aria-busy="true" className="detail-skeleton">
            <span />
            <div><i /><i /><i /></div>
          </div>
        )}
        {!isValidId && (
          <div className="detail-unavailable">
            <h1>Something lovely is still cooking.</h1>
            <p>This menu link is not valid. Try browsing restaurants to find a dish.</p>
            <Link className="button button-green" to="/restaurants">
              Explore restaurants
            </Link>
          </div>
        )}
        {isValidId && query.isError && !query.isLoading && (
          <div className="detail-unavailable">
            <DataNotice onRetry={() => void query.refetch()} variant="error">
              This menu item is not available from the live menu right now.
            </DataNotice>
            <h1>Something lovely is still cooking.</h1>
            <p>Try browsing restaurants to find another dish.</p>
            <Link className="button button-green" to="/restaurants">
              Explore restaurants
            </Link>
          </div>
        )}
        {isValidId && item && <MenuDetail item={item} key={item.id} />}
      </div>
    </section>
  );
}

function MenuDetail({ item }: { item: MenuItem }) {
  const { addItem } = useCart();
  const [selections, setSelections] = useState<CustomizationSelection[]>([]);
  const displayPrice = useMemo(
    () => formatSelectedPrice(item, selections),
    [item, selections],
  );

  function addToCart() {
    for (const group of item.customizationGroups) {
      const count =
        selections.find((selection) => selection.groupId === group.id)
          ?.optionIds.length ?? 0;
      if (count < group.minSelections || count > group.maxSelections) {
        toast.error(`Choose the required options for ${group.name}.`);
        return;
      }
    }

    notifyCartAddResult(addItem(item, selections), item);
  }

  return (
    <article className="menu-detail">
      <div className="menu-detail-image">
        <ImageWithFallback
          alt={item.name}
          className="detail-image"
          src={getDishImage(item.name, item.imageUrl, item.restaurant.name)}
        />
      </div>
      <div className="menu-detail-copy">
        <span className="eyebrow">{item.category.name}</span>
        <h1>{item.name}</h1>
        <p className="menu-detail-restaurant">
          <MapPin size={16} />
          {item.restaurant.name}
        </p>
        <p className="menu-detail-description">
          {item.description || 'Menu item description not provided.'}
        </p>
        <div className="menu-detail-meta">
          <span><Clock3 size={16} /> {item.preparationTime} min</span>
          {item.dietaryTags.map((tag) => (
            <span key={tag}><Leaf size={15} /> {tag}</span>
          ))}
        </div>
        <strong className="menu-detail-price">{displayPrice}</strong>
        <MenuCustomizationSelector
          groups={item.customizationGroups}
          onChange={setSelections}
          selections={selections}
        />
        <button
          className="button button-green menu-add-button"
          onClick={addToCart}
          type="button"
        >
          Add to cart
        </button>
        <Link
          className="button button-outline menu-restaurant-link"
          to={`/restaurants/${item.restaurant.id}`}
        >
          More from this restaurant
        </Link>
      </div>
    </article>
  );
}

function formatSelectedPrice(
  item: MenuItem,
  selections: CustomizationSelection[],
): string {
  const baseCents = parsePrice(item.price);
  if (baseCents === null) {
    return `PKR ${item.price}`;
  }

  let totalCents = baseCents;
  for (const group of item.customizationGroups) {
    const selectedIds = new Set(
      selections.find((selection) => selection.groupId === group.id)?.optionIds ??
        [],
    );
    for (const option of group.options) {
      if (!selectedIds.has(option.id)) {
        continue;
      }
      const optionCents = parsePrice(option.price);
      if (optionCents === null) {
        return `PKR ${item.price}`;
      }
      totalCents += optionCents;
    }
  }

  return formatMoney(totalCents);
}
