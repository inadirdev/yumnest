import { motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ChefHat,
  Clock3,
  Heart,
  Leaf,
  MapPin,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DataNotice } from '../components/DataNotice';
import { PersonalizedRecommendations } from '../components/PersonalizedRecommendations';
import { DishCard } from '../components/DishCard';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { RestaurantCard } from '../components/RestaurantCard';
import { SectionHeading } from '../components/SectionHeading';
import {
  cuisineImages,
  dishImages,
  imageForCuisine,
} from '../lib/demoCatalog';
import { useMenuItems } from '../hooks/useMenuItems';
import {
  useRestaurantCuisines,
  useRestaurants,
} from '../hooks/useRestaurants';

const heroImage =
  'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1400&q=90';

export function HomePage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const restaurantsQuery = useRestaurants({ page: 1, limit: 3 });
  const dishesQuery = useMenuItems({ page: 1, limit: 4 });
  const cuisinesQuery = useRestaurantCuisines();
  const liveRestaurants = restaurantsQuery.data?.data ?? [];
  const liveDishes = dishesQuery.data?.data ?? [];
  const availableCuisines = cuisinesQuery.data ?? [];

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = search.trim();
    if (query.length > 100) {
      setSearchError('Search must be 100 characters or fewer.');
      return;
    }
    setSearchError(null);
    navigate(query ? `/restaurants?search=${encodeURIComponent(query)}` : '/restaurants');
  }

  return (
    <>
      <section className="hero-section">
        <div className="page-container hero-grid">
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="hero-copy"
            initial={{ opacity: 0, y: 22 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          >
            <p className="eyebrow hero-eyebrow">
              <span className="eyebrow-line" />
              A fresh kind of food discovery
            </p>
            <h1>
              Find a little
              <br />
              <em>joy</em> in every
              <br />
              good meal.
            </h1>
            <p className="hero-description">
              Meet the neighborhood kitchens, comforting classics, and new
              favorites that make every day taste better.
            </p>
            <form className="hero-search" onSubmit={submitSearch} role="search">
              <label className="hero-search-field">
                <MapPin aria-hidden="true" size={19} />
                <span className="visually-hidden">Search food or cuisine</span>
                <input
                  aria-describedby={searchError ? 'home-search-error' : undefined}
                  aria-invalid={Boolean(searchError)}
                  maxLength={100}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setSearchError(null);
                  }}
                  placeholder="What are you craving?"
                  type="search"
                  value={search}
                />
              </label>
              <button className="button button-green" type="submit">
                <span>Find food</span>
                <ArrowRight aria-hidden="true" size={17} />
              </button>
            </form>
            {searchError && (
              <p className="auth-field-error" id="home-search-error" role="alert">
                {searchError}
              </p>
            )}
            <p className="hero-footnote">
              <Sparkles aria-hidden="true" size={15} />
              The good stuff is closer than you think.
            </p>
          </motion.div>

          <motion.div
            animate={{ opacity: 1, scale: 1 }}
            className="hero-visual"
            initial={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.8, delay: 0.12, ease: 'easeOut' }}
          >
            <div className="hero-image-frame">
              <ImageWithFallback
                alt="A colorful table of fresh food, ready to share"
                className="hero-image"
                fallback={heroImage}
                loading="eager"
                src={heroImage}
              />
            </div>
            <div className="hero-image-label">
              <span className="hero-label-icon">
                <UtensilsCrossed aria-hidden="true" size={17} />
              </span>
              <span>
                <strong>Good things, gathered.</strong>
                <small>Find your next favorite</small>
              </span>
              <ArrowUpRight aria-hidden="true" className="label-arrow" size={17} />
            </div>
            <div className="hero-stamp" aria-hidden="true">
              <span>made for</span>
              <Heart size={20} fill="currentColor" />
              <span>good food</span>
            </div>
            <span className="hero-visual-caption">
              A FEAST FOR THE EVERYDAY
              <ArrowDown aria-hidden="true" size={14} />
            </span>
          </motion.div>
        </div>
        <div className="hero-bottom-note page-container" aria-hidden="true">
          <span>01 / 04</span>
          <span className="hero-bottom-rule" />
          <span>Discover something lovely</span>
        </div>
      </section>

      <PersonalizedRecommendations />

      <section className="cuisine-section section-pad">
        <div className="page-container">
          <SectionHeading
            description="A few lovely places to start, whatever sounds good today."
            eyebrow="A world of good taste"
            title="What are you in the mood for?"
            actionLabel="Explore all"
            actionTo="/restaurants"
          />
          {cuisinesQuery.isLoading ? (
            <DataNotice variant="loading">Loading available cuisines…</DataNotice>
          ) : cuisinesQuery.isError ? (
            <DataNotice
              onRetry={() => void cuisinesQuery.refetch()}
              variant="error"
            >
              Available cuisines could not be loaded.
            </DataNotice>
          ) : availableCuisines.length === 0 ? (
            <DataNotice>
              Cuisine collections will appear when restaurants are listed.
            </DataNotice>
          ) : (
            <div className="cuisine-grid">
              {availableCuisines.map((cuisine, index) => (
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  key={cuisine}
                  transition={{ delay: index * 0.07, duration: 0.45 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                >
                  <Link
                    className="cuisine-card"
                    style={{
                      backgroundImage: `url("${cuisineImages[cuisine] ?? imageForCuisine(cuisine)}")`,
                    }}
                    to={`/restaurants?cuisine=${encodeURIComponent(cuisine)}`}
                  >
                    <span className="cuisine-card-shade" />
                    <span className="cuisine-card-copy">
                      <span>Explore local kitchens</span>
                      <strong>{cuisine}</strong>
                    </span>
                    <span className="cuisine-arrow">
                      <ArrowUpRight aria-hidden="true" size={18} />
                    </span>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="featured-section section-pad" id="featured">
        <div className="page-container">
          <SectionHeading
            description="Independent kitchens and familiar favorites, all worth a seat at your table."
            eyebrow="The neighborhood, served"
            title="A few places we love"
            actionLabel="See all restaurants"
            actionTo="/restaurants"
          />
          {restaurantsQuery.isLoading ? (
            <div aria-busy="true" className="restaurant-grid">
              {Array.from({ length: 3 }, (_, index) => (
                <div className="restaurant-skeleton" key={index}>
                  <span />
                  <div>
                    <i />
                    <i />
                  </div>
                </div>
              ))}
            </div>
          ) : restaurantsQuery.isError ? (
            <DataNotice
              onRetry={() => void restaurantsQuery.refetch()}
              variant="error"
            >
              Live restaurant listings are unavailable right now.
            </DataNotice>
          ) : liveRestaurants.length === 0 ? (
            <DataNotice>
              No restaurants are listed yet. Check back when local kitchens
              join Yumnest.
            </DataNotice>
          ) : (
              <div className="restaurant-grid">
                {liveRestaurants.map((restaurant, index) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    key={restaurant.id}
                    transition={{ delay: index * 0.08, duration: 0.45 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                  >
                    <RestaurantCard
                      image={imageForCuisine(restaurant.cuisine)}
                      restaurant={restaurant}
                    />
                  </motion.div>
                ))}
              </div>
          )}
        </div>
      </section>

      <section className="dishes-section section-pad" id="dishes">
        <div className="page-container">
          <SectionHeading
            description="The sort of dishes that make you pause after the first bite."
            eyebrow="Worth a second look"
            title="Good things on the menu"
            actionLabel="Browse the menu"
            actionTo="/restaurants"
          />
          {dishesQuery.isLoading ? (
            <div aria-busy="true" className="dish-grid">
              {Array.from({ length: 4 }, (_, index) => (
                <div className="dish-skeleton" key={index}>
                  <span />
                  <i />
                  <i />
                </div>
              ))}
            </div>
          ) : dishesQuery.isError ? (
            <DataNotice
              onRetry={() => void dishesQuery.refetch()}
              variant="error"
            >
              Live menu items could not be loaded.
            </DataNotice>
          ) : liveDishes.length === 0 ? (
            <DataNotice>No menu items are currently available.</DataNotice>
          ) : (
              <div className="dish-grid">
                {liveDishes.map((dish, index) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    key={dish.id}
                    transition={{ delay: index * 0.06, duration: 0.45 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                  >
                    <DishCard
                      dish={dish}
                      image={dish.imageUrl || dishImages[index % dishImages.length]}
                    />
                  </motion.div>
                ))}
              </div>
          )}
        </div>
      </section>

      <section className="promo-section">
        <div className="page-container promo-inner">
          <div className="promo-mark" aria-hidden="true">
            <Leaf size={31} strokeWidth={1.5} />
          </div>
          <div className="promo-copy">
            <span className="eyebrow">Take the scenic route to dinner</span>
            <h2>Make room for something lovely.</h2>
            <p>New favorites, old comforts, and everything worth sharing.</p>
          </div>
          <Link className="button button-cream" to="/restaurants">
            Find your next bite
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
          <span className="promo-decoration" aria-hidden="true">
            buon appetito
          </span>
        </div>
      </section>

      <section className="why-section section-pad" id="why-yumnest">
        <div className="page-container why-layout">
          <div className="why-copy">
            <span className="eyebrow">The Yumnest feeling</span>
            <h2>
              More than a meal.
              <br />
              <em>A moment to look forward to.</em>
            </h2>
            <p>
              Yumnest makes it a little easier to find food that feels like
              yours. Explore neighborhood spots, follow a craving, and let
              dinner become the best part of the day.
            </p>
            <Link className="text-link" to="/restaurants">
              Find your kind of good
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="why-points">
            <article className="why-point">
              <span className="why-point-icon">
                <MapPin size={21} />
              </span>
              <div>
                <h3>Close to home</h3>
                <p>Find independent kitchens and familiar neighborhood spots.</p>
              </div>
              <span className="why-point-number">01</span>
            </article>
            <article className="why-point">
              <span className="why-point-icon why-point-icon-apricot">
                <ChefHat size={21} />
              </span>
              <div>
                <h3>Made with intention</h3>
                <p>Thoughtful menus, made by people who care about the details.</p>
              </div>
              <span className="why-point-number">02</span>
            </article>
            <article className="why-point">
              <span className="why-point-icon why-point-icon-blush">
                <Clock3 size={21} />
              </span>
              <div>
                <h3>Easy to explore</h3>
                <p>Follow a craving and find something new at your own pace.</p>
              </div>
              <span className="why-point-number">03</span>
            </article>
          </div>
        </div>
      </section>

      <section className="closing-section">
        <div className="page-container closing-inner">
          <span className="eyebrow">Your next favorite is waiting</span>
          <h2>Come hungry.<br /><em>Leave happy.</em></h2>
          <Link className="button button-green" to="/restaurants">
            Explore restaurants
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
          <span className="closing-deco closing-deco-one" aria-hidden="true">
            <Heart size={25} />
          </span>
          <span className="closing-deco closing-deco-two" aria-hidden="true">
            <UtensilsCrossed size={26} />
          </span>
        </div>
      </section>
    </>
  );
}
