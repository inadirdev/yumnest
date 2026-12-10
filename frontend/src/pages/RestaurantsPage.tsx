import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataNotice } from '../components/DataNotice';
import { RestaurantCard } from '../components/RestaurantCard';
import { SectionHeading } from '../components/SectionHeading';
import { useRestaurantCuisines, useRestaurants } from '../hooks/useRestaurants';
import { restaurantImages } from '../lib/demoCatalog';

export function RestaurantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') ?? '';
  const initialCuisine = searchParams.get('cuisine') ?? '';
  const requestedPage = Number(searchParams.get('page') || 1);
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
  const query = useRestaurants({
    page,
    limit: 12,
    search: initialSearch || undefined,
    cuisine: initialCuisine || undefined,
  });
  const cuisineQuery = useRestaurantCuisines();
  const restaurants = query.data?.data ?? [];
  const hasFilters = Boolean(initialSearch || initialCuisine);
  const totalPages = query.data?.pagination.totalPages ?? 0;

  function submitSearch(search: string, cuisine: string) {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (cuisine.trim()) params.set('cuisine', cuisine.trim());
    setSearchParams(params);
  }

  function changePage(nextPage: number) {
    const params = new URLSearchParams(searchParams);
    params.set('page', String(nextPage));
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="listing-page">
      <section className="listing-hero">
        <div className="page-container listing-hero-inner">
          <span className="eyebrow">Good places, good plates</span>
          <h1>Find a table<br /><em>that feels like yours.</em></h1>
          <p>Explore the kitchens and flavors that make a day feel special.</p>
          <RestaurantSearchForm
            cuisines={cuisineQuery.data ?? []}
            initialCuisine={initialCuisine}
            initialSearch={initialSearch}
            isLoadingCuisines={cuisineQuery.isLoading}
            key={`${initialSearch}:${initialCuisine}`}
            onSubmit={submitSearch}
          />
          {cuisineQuery.isError && (
            <DataNotice variant="error">
              Cuisine choices could not be loaded. You can still search by
              restaurant name.
            </DataNotice>
          )}
        </div>
      </section>

      <section className="listing-results section-pad">
        <div className="page-container">
          <SectionHeading
            description={
              hasFilters
                ? 'Showing live restaurants matching all selected filters.'
                : 'Take your time. There is something good around every corner.'
            }
            eyebrow="The Yumnest directory"
            title={
              hasFilters
                ? 'Your search, served'
                : 'Places to love'
            }
          />

          {query.isLoading && (
            <div aria-busy="true" className="restaurant-grid">
              {Array.from({ length: 3 }, (_, index) => (
                <div className="restaurant-skeleton" key={index}>
                  <span />
                  <div><i /><i /></div>
                </div>
              ))}
            </div>
          )}

          {!query.isLoading && query.isError && (
            <DataNotice
              onRetry={() => void query.refetch()}
              variant="error"
            >
              The live restaurant directory is unavailable. Please try again.
            </DataNotice>
          )}

          {!query.isLoading &&
            !query.isError &&
            restaurants.length === 0 && (
              <div className="empty-state">
                <span className="empty-state-icon"><Search size={22} /></span>
                <h2>{hasFilters ? 'No restaurants found' : 'No restaurants listed yet'}</h2>
                <p>
                  {hasFilters
                    ? 'Try a different restaurant name or cuisine.'
                    : 'Restaurants will appear here when they are available on Yumnest.'}
                </p>
                <button
                  className="text-link"
                  onClick={() => setSearchParams({})}
                  type="button"
                >
                  Clear search
                  <ArrowRight size={16} />
                </button>
              </div>
            )}

          {!query.isLoading && !query.isError && restaurants.length > 0 && (
            <div className="restaurant-grid">
              {restaurants.map((restaurant, index) => (
                <RestaurantCard
                  image={restaurantImages[index % restaurantImages.length]}
                  key={restaurant.id}
                  restaurant={restaurant}
                />
              ))}
            </div>
          )}

          {!query.isLoading && !query.isError && totalPages > 1 && (
            <div className="pagination">
              <button
                aria-label="Previous page"
                className="pagination-button"
                disabled={page <= 1}
                onClick={() => changePage(page - 1)}
                type="button"
              >
                <ArrowLeft size={17} />
              </button>
              <span>Page {page} of {totalPages}</span>
              <button
                aria-label="Next page"
                className="pagination-button"
                disabled={page >= totalPages}
                onClick={() => changePage(page + 1)}
                type="button"
              >
                <ArrowRight size={17} />
              </button>
            </div>
          )}

          <div className="listing-back-link">
            <Link className="text-link" to="/">
              <ArrowLeft size={16} />
              Back to Yumnest
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

interface RestaurantSearchFormProps {
  initialSearch: string;
  initialCuisine: string;
  cuisines: string[];
  isLoadingCuisines: boolean;
  onSubmit: (search: string, cuisine: string) => void;
}

function RestaurantSearchForm({
  initialSearch,
  initialCuisine,
  cuisines,
  isLoadingCuisines,
  onSubmit,
}: RestaurantSearchFormProps) {
  const [search, setSearch] = useState(initialSearch);
  const [cuisine, setCuisine] = useState(initialCuisine);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(search, cuisine);
  }

  return (
    <form className="listing-search" onSubmit={handleSubmit} role="search">
      <label>
        <span className="visually-hidden">Search by restaurant or cuisine</span>
        <Search aria-hidden="true" size={18} />
        <input
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Restaurant or cuisine"
          type="search"
          value={search}
        />
      </label>
      <label>
        <span className="visually-hidden">Filter by cuisine</span>
        <select
          disabled={isLoadingCuisines}
          onChange={(event) => setCuisine(event.target.value)}
          value={cuisine}
        >
          <option value="">
            {isLoadingCuisines ? 'Loading cuisines…' : 'All cuisines'}
          </option>
          {initialCuisine && !cuisines.includes(initialCuisine) && (
            <option value={initialCuisine}>{initialCuisine}</option>
          )}
          {cuisines.map((availableCuisine) => (
            <option key={availableCuisine} value={availableCuisine}>
              {availableCuisine}
            </option>
          ))}
        </select>
      </label>
      <button className="button button-green" type="submit">
        Search
        <ArrowRight aria-hidden="true" size={17} />
      </button>
    </form>
  );
}
