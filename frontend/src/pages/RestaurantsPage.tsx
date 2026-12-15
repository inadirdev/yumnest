import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataNotice } from '../components/DataNotice';
import { RestaurantCard } from '../components/RestaurantCard';
import { SectionHeading } from '../components/SectionHeading';
import { useRestaurantCuisines, useRestaurants } from '../hooks/useRestaurants';
import { imageForCuisine } from '../lib/demoCatalog';

export function RestaurantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') ?? '';
  const initialCuisine = searchParams.get('cuisine') ?? '';
  const searchError =
    initialSearch.trim().length > 100
      ? 'Search must be 100 characters or fewer.'
      : null;
  const cuisineError =
    initialCuisine.trim().length > 100
      ? 'Cuisine must be 100 characters or fewer.'
      : null;
  const requestedPage = Number(searchParams.get('page') || 1);
  const pageError =
    Number.isSafeInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= 1000
      ? null
      : 'Page must be a whole number from 1 to 1000.';
  const filtersAreValid =
    searchError === null && cuisineError === null && pageError === null;
  const page = pageError ? 1 : requestedPage;
  const query = useRestaurants(
    {
      page,
      limit: 12,
      search: initialSearch.trim() || undefined,
      cuisine: initialCuisine.trim() || undefined,
      sort:
        searchParams.get('sort') === 'name' ||
        searchParams.get('sort') === 'rating'
          ? (searchParams.get('sort') as 'name' | 'rating')
          : undefined,
    },
    filtersAreValid,
  );
  const cuisineQuery = useRestaurantCuisines();
  const restaurants = query.data?.data ?? [];
  const hasFilters = Boolean(initialSearch || initialCuisine);
  const totalPages = query.data?.pagination.totalPages ?? 0;

  function submitSearch(search: string, cuisine: string) {
    const trimmedSearch = search.trim();
    const trimmedCuisine = cuisine.trim();
    if (trimmedSearch.length > 100 || trimmedCuisine.length > 100) {
      return;
    }
    const params = new URLSearchParams();
    if (trimmedSearch) params.set('search', trimmedSearch);
    if (trimmedCuisine) params.set('cuisine', trimmedCuisine);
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
          {(searchError || cuisineError || pageError) && (
            <DataNotice variant="error">
              {searchError ?? cuisineError ?? pageError}
            </DataNotice>
          )}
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
              searchError || cuisineError
                ? 'Use a shorter search or cuisine so the directory can look it up.'
                : pageError
                  ? 'Choose a page from 1 to 1000.'
                  : hasFilters
                    ? 'Showing live restaurants matching all selected filters.'
                    : 'Take your time. There is something good around every corner.'
            }
            eyebrow="The Yumnest directory"
            title={
              searchError || cuisineError
                ? 'That search is a little too long'
                : pageError
                  ? 'That page is not available'
                  : hasFilters
                    ? 'Your search, served'
                    : 'Places to love'
            }
          />

          {filtersAreValid && query.isLoading && (
            <div aria-busy="true" className="restaurant-grid">
              {Array.from({ length: 3 }, (_, index) => (
                <div className="restaurant-skeleton" key={index}>
                  <span />
                  <div><i /><i /></div>
                </div>
              ))}
            </div>
          )}

          {filtersAreValid && !query.isLoading && query.isError && (
            <DataNotice
              onRetry={() => void query.refetch()}
              variant="error"
            >
              The live restaurant directory is unavailable. Please try again.
            </DataNotice>
          )}

          {filtersAreValid &&
            !query.isLoading &&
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
              {restaurants.map((restaurant) => (
                <RestaurantCard
                  image={imageForCuisine(restaurant.cuisine)}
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
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedSearch = search.trim();
    const trimmedCuisine = cuisine.trim();
    if (trimmedSearch.length > 100) {
      setFormError('Search must be 100 characters or fewer.');
      return;
    }
    if (trimmedCuisine.length > 100) {
      setFormError('Cuisine must be 100 characters or fewer.');
      return;
    }
    setFormError(null);
    onSubmit(trimmedSearch, trimmedCuisine);
  }

  return (
    <form className="listing-search" onSubmit={handleSubmit} role="search">
      <label>
        <span className="visually-hidden">Search by restaurant or cuisine</span>
        <Search aria-hidden="true" size={18} />
        <input
          aria-describedby={formError ? 'restaurant-search-error' : undefined}
          aria-invalid={Boolean(formError)}
          maxLength={100}
          onChange={(event) => {
            setSearch(event.target.value);
            setFormError(null);
          }}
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
      {formError && (
        <p className="auth-field-error" id="restaurant-search-error" role="alert">
          {formError}
        </p>
      )}
    </form>
  );
}
