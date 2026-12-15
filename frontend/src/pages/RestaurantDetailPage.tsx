import { ArrowLeft, ArrowRight, MapPin, Phone, Star } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DataNotice } from '../components/DataNotice';
import { DishCard } from '../components/DishCard';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { useMenuItems, useRestaurantMenuCategories } from '../hooks/useMenuItems';
import { useRestaurant } from '../hooks/useRestaurants';
import { dishImages, restaurantImages } from '../lib/demoCatalog';
import { isUuid } from '../lib/uuid';
import { getActiveOffers, getReviews } from '../services/platformService';
import './platform.css';

const menuPageSize = 9;

export function RestaurantDetailPage() {
  const { id = '' } = useParams();
  const isValidId = isUuid(id);
  const restaurantQuery = useRestaurant(isValidId ? id : '');
  const offersQuery = useQuery({
    queryKey: ['active-offers', id],
    queryFn: () => getActiveOffers(id),
    enabled: isValidId,
  });
  const categoriesQuery = useRestaurantMenuCategories(
    isValidId ? id : '',
    isValidId && restaurantQuery.isSuccess,
  );
  const [menuState, setMenuState] = useState({
    restaurantId: id,
    categoryId: '',
    page: 1,
    sort: 'newest',
    minPrice: '',
    maxPrice: '',
  });
  const categoryId =
    menuState.restaurantId === id ? menuState.categoryId : '';
  const page = menuState.restaurantId === id ? menuState.page : 1;
  const sort = menuState.restaurantId === id ? menuState.sort : 'newest';
  const minPrice = menuState.restaurantId === id ? menuState.minPrice : '';
  const maxPrice = menuState.restaurantId === id ? menuState.maxPrice : '';
  const pricePattern = /^\d{1,8}(?:\.\d{1,2})?$/;
  const menuQuery = useMenuItems(
    {
      restaurantId: isValidId ? id : undefined,
      categoryId: isUuid(categoryId) ? categoryId : undefined,
      page,
      limit: menuPageSize,
      includeUnavailable: true,
      ...(sort !== 'newest'
        ? { sort: sort as 'price_asc' | 'price_desc' | 'name' }
        : {}),
      ...(pricePattern.test(minPrice) ? { minPrice } : {}),
      ...(pricePattern.test(maxPrice) ? { maxPrice } : {}),
    },
    isValidId && restaurantQuery.isSuccess,
  );

  function changePage(nextPage: number) {
    setMenuState({
      restaurantId: id,
      categoryId,
      page: nextPage,
      sort,
      minPrice,
      maxPrice,
    });
  }

  const restaurant = restaurantQuery.data;
  const menuItems =
    menuQuery.data?.data.filter(
      (menuItem) => menuItem.restaurantId === restaurant?.id,
    ) ?? [];
  const totalPages = menuQuery.data?.pagination.totalPages ?? 0;
  const notFound = getHttpStatus(restaurantQuery.error) === 404;

  return (
    <section className="detail-page section-pad">
      <div className="page-container">
        <Link className="text-link detail-back" to="/restaurants">
          <ArrowLeft size={16} />
          Back to restaurants
        </Link>

        {!isValidId && (
          <div className="detail-unavailable">
            <h1>Restaurant not found</h1>
            <p>This restaurant address is not valid.</p>
            <Link className="button button-green" to="/restaurants">
              Explore restaurants
            </Link>
          </div>
        )}

        {isValidId && restaurantQuery.isLoading && (
          <div aria-busy="true" className="restaurant-detail-skeleton">
            <span />
            <div><i /><i /><i /></div>
          </div>
        )}

        {isValidId && !restaurantQuery.isLoading && !restaurant && (
          <div className="detail-unavailable">
            {notFound ? (
              <>
                <h1>Restaurant not found</h1>
                <p>This restaurant may no longer be available on Yumnest.</p>
                <Link className="button button-green" to="/restaurants">
                  Explore restaurants
                </Link>
              </>
            ) : (
              <>
                <DataNotice
                  onRetry={() => void restaurantQuery.refetch()}
                  variant="error"
                >
                  Restaurant details could not be loaded.
                </DataNotice>
                <Link className="button button-green" to="/restaurants">
                  Back to restaurants
                </Link>
              </>
            )}
          </div>
        )}

        {restaurant && (
          <>
            <article className="restaurant-profile">
              <div className="restaurant-profile-image">
                <ImageWithFallback
                  alt={`${restaurant.name} restaurant`}
                  className="detail-image"
                  fallback={restaurantImages[0]}
                  src={restaurant.imageUrl}
                />
              </div>
              <div className="restaurant-profile-copy">
                <span className="eyebrow">{restaurant.cuisine}</span>
                <h1>{restaurant.name}</h1>
                <p className="restaurant-profile-description">
                  {restaurant.description || 'Restaurant description not provided.'}
                </p>
                <div className="restaurant-profile-meta">
                  <span>
                    <MapPin aria-hidden="true" size={16} />
                    {formatRestaurantLocation(restaurant.address, restaurant.city)}
                  </span>
                  {restaurant.phone && (
                    <a href={`tel:${restaurant.phone}`}>
                      <Phone aria-hidden="true" size={15} />
                      {restaurant.phone}
                    </a>
                  )}
                  {Number(restaurant.rating) > 0 && (
                    <span>
                      <Star aria-hidden="true" fill="currentColor" size={15} />
                      {Number(restaurant.rating).toFixed(1)} rating
                    </span>
                  )}
                  <span className="restaurant-listing-status">
                    {restaurant.isActive
                      ? 'Currently listed on Yumnest'
                      : 'Currently unavailable'}
                  </span>
                </div>
              </div>
            </article>

            {(offersQuery.data?.length ?? 0) > 0 && (
              <div className="offer-ribbon" aria-label="Current offers">
                {offersQuery.data?.map((offer) => {
                  const value = Number(offer.discountValue);
                  const shown = Number.isFinite(value)
                    ? value.toLocaleString('en-PK', { maximumFractionDigits: 0 })
                    : offer.discountValue;
                  return (
                    <article className="offer-chip" key={offer.id}>
                      <div className="offer-chip-amount">
                        {offer.discountType === 'PERCENTAGE' ? `${shown}%` : `Rs ${shown}`}
                      </div>
                      <div className="offer-chip-copy">
                        <strong>{offer.code}</strong>
                        <p>{offer.title}</p>
                        <span>
                          {offer.description || 'Use this code at checkout.'}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <section aria-labelledby="restaurant-menu-heading" className="restaurant-menu" id="restaurant-menu">
              <div className="restaurant-menu-heading">
                <div>
                  <span className="eyebrow">From this kitchen</span>
                  <h2 id="restaurant-menu-heading">On the menu</h2>
                </div>
                <label className="restaurant-category-filter">
                  <span>Filter by category</span>
                  <select
                    disabled={
                      categoriesQuery.isLoading ||
                      !categoriesQuery.data?.length
                    }
                    onChange={(event) => {
                      setMenuState({
                        restaurantId: id,
                        categoryId: event.target.value,
                        page: 1,
                        sort,
                        minPrice,
                        maxPrice,
                      });
                    }}
                    value={categoryId}
                  >
                    <option value="">
                      {categoriesQuery.isLoading
                        ? 'Loading categories…'
                        : 'All categories'}
                    </option>
                    {(categoriesQuery.data ?? []).map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="platform-inline">
                <label>
                  Sort
                  <select
                    onChange={(event) =>
                      setMenuState({
                        restaurantId: id,
                        categoryId,
                        page: 1,
                        sort: event.target.value,
                        minPrice,
                        maxPrice,
                      })
                    }
                    value={sort}
                  >
                    <option value="newest">Newest</option>
                    <option value="price_asc">Price, low to high</option>
                    <option value="price_desc">Price, high to low</option>
                    <option value="name">Name</option>
                  </select>
                </label>
                <label>
                  Min price
                  <input
                    inputMode="decimal"
                    onChange={(event) =>
                      setMenuState({
                        restaurantId: id,
                        categoryId,
                        page: 1,
                        sort,
                        minPrice: event.target.value,
                        maxPrice,
                      })
                    }
                    value={minPrice}
                  />
                </label>
                <label>
                  Max price
                  <input
                    inputMode="decimal"
                    onChange={(event) =>
                      setMenuState({
                        restaurantId: id,
                        categoryId,
                        page: 1,
                        sort,
                        minPrice,
                        maxPrice: event.target.value,
                      })
                    }
                    value={maxPrice}
                  />
                </label>
              </div>

              {categoriesQuery.isError && (
                <DataNotice variant="error">
                  Menu categories could not be loaded.
                </DataNotice>
              )}

              {menuQuery.isLoading && (
                <div aria-busy="true" className="dish-grid">
                  {Array.from({ length: 3 }, (_, index) => (
                    <div className="dish-skeleton" key={index}>
                      <span />
                      <i />
                      <i />
                    </div>
                  ))}
                </div>
              )}

              {!menuQuery.isLoading && menuQuery.isError && (
                <DataNotice
                  onRetry={() => void menuQuery.refetch()}
                  variant="error"
                >
                  This restaurant’s menu could not be loaded.
                </DataNotice>
              )}

              {!menuQuery.isLoading &&
                !menuQuery.isError &&
                menuItems.length === 0 && (
                  <div className="empty-state">
                    <h2>
                      {categoryId
                        ? 'No menu items in this category'
                        : 'No menu items listed yet'}
                    </h2>
                    <p>
                      {categoryId
                        ? 'Try another category or view the full menu.'
                        : 'This restaurant has not added any menu items yet.'}
                    </p>
                    {categoryId && (
                      <button
                        className="text-link"
                        onClick={() => {
                          setMenuState({
                            restaurantId: id,
                            categoryId: '',
                            page: 1,
                            sort,
                            minPrice,
                            maxPrice,
                          });
                        }}
                        type="button"
                      >
                        View the full menu
                        <ArrowRight size={16} />
                      </button>
                    )}
                  </div>
                )}

              {!menuQuery.isLoading &&
                !menuQuery.isError &&
                menuItems.length > 0 && (
                  <div className="dish-grid">
                    {menuItems.map((menuItem, index) => (
                      <DishCard
                        dish={menuItem}
                        image={menuItem.imageUrl || dishImages[index % dishImages.length]}
                        key={menuItem.id}
                      />
                    ))}
                  </div>
                )}

              {!menuQuery.isLoading &&
                !menuQuery.isError &&
                totalPages > 1 && (
                  <div className="pagination">
                    <button
                      aria-label="Previous menu page"
                      className="pagination-button"
                      disabled={page <= 1}
                      onClick={() => changePage(page - 1)}
                      type="button"
                    >
                      <ArrowLeft size={17} />
                    </button>
                    <span>Page {page} of {totalPages}</span>
                    <button
                      aria-label="Next menu page"
                      className="pagination-button"
                      disabled={page >= totalPages}
                      onClick={() => changePage(page + 1)}
                      type="button"
                    >
                      <ArrowRight size={17} />
                    </button>
                  </div>
                )}
            </section>
            <RestaurantReviews restaurantId={restaurant.id} />
          </>
        )}
      </div>
    </section>
  );
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  if ('response' in error) {
    const response = error.response;
    if (
      typeof response === 'object' &&
      response !== null &&
      'status' in response &&
      typeof response.status === 'number'
    ) {
      return response.status;
    }
  }

  return 'status' in error && typeof error.status === 'number'
    ? error.status
    : undefined;
}

function formatRestaurantLocation(address: string, city: string): string {
  const normalizedAddress = address.trim();
  const normalizedCity = city.trim();
  if (
    normalizedAddress.toLowerCase().endsWith(normalizedCity.toLowerCase())
  ) {
    return normalizedAddress;
  }
  return `${normalizedAddress}, ${normalizedCity}`;
}

function RestaurantReviews({ restaurantId }: { restaurantId: string }) {
  const reviewsQuery = useQuery({
    queryKey: ['reviews', restaurantId],
    queryFn: () => getReviews(restaurantId),
  });
  const reviews = reviewsQuery.data ?? [];
  return (
    <section className="review-list">
      <h2>Reviews</h2>
      {reviews.length === 0 && <p>No reviews yet.</p>}
      {reviews.map((review) => (
        <article className="review-card" key={review.id}>
          <strong>{review.customerName}</strong>
          <p>{review.rating} / 5</p>
          {review.comment && <p>{review.comment}</p>}
        </article>
      ))}
    </section>
  );
}
