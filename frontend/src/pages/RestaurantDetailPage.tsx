import { ArrowLeft, ArrowRight, MapPin, Phone, Star } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DataNotice } from '../components/DataNotice';
import { DishCard } from '../components/DishCard';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { useMenuItems, useRestaurantMenuCategories } from '../hooks/useMenuItems';
import { useRestaurant } from '../hooks/useRestaurants';
import { dishImages, restaurantImages } from '../lib/demoCatalog';

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const menuPageSize = 9;

export function RestaurantDetailPage() {
  const { id = '' } = useParams();
  const isValidId = uuidPattern.test(id);
  const restaurantQuery = useRestaurant(isValidId ? id : '');
  const categoriesQuery = useRestaurantMenuCategories(
    isValidId ? id : '',
    isValidId && restaurantQuery.isSuccess,
  );
  const [menuState, setMenuState] = useState({
    restaurantId: id,
    categoryId: '',
    page: 1,
  });
  const categoryId =
    menuState.restaurantId === id ? menuState.categoryId : '';
  const page = menuState.restaurantId === id ? menuState.page : 1;
  const menuQuery = useMenuItems(
    {
      restaurantId: isValidId ? id : undefined,
      categoryId: categoryId || undefined,
      page,
      limit: menuPageSize,
      includeUnavailable: true,
    },
    isValidId && restaurantQuery.isSuccess,
  );

  function changePage(nextPage: number) {
    setMenuState({ restaurantId: id, categoryId, page: nextPage });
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
                        image={dishImages[index % dishImages.length]}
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
