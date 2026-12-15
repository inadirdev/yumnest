import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, MapPin, Pencil, Plus, Store, Utensils, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../auth/useAuth';
import { DataNotice } from '../components/DataNotice';
import { RestaurantSectionNav } from '../components/RestaurantSectionNav';
import { getApiErrorMessage } from '../lib/apiError';
import './platform.css';
import {
  createRestaurant,
  deactivateRestaurant,
  getMyRestaurants,
  updateRestaurant,
} from '../services/restaurantManagementService';
import type {
  OwnerRestaurant,
  RestaurantProfileInput,
} from '../services/restaurantManagementService';
import { RestaurantProfileDialog } from './RestaurantProfileDialog';
import './RestaurantDashboardPage.css';

const countFormatter = new Intl.NumberFormat('en-PK');

type ProfileDialogState =
  | { kind: 'create' }
  | { kind: 'edit'; restaurant: OwnerRestaurant };

export function RestaurantDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [profileDialog, setProfileDialog] =
    useState<ProfileDialogState | null>(null);
  const [pendingDeactivation, setPendingDeactivation] =
    useState<OwnerRestaurant | null>(null);
  const [deactivationError, setDeactivationError] = useState<string | null>(null);
  const restaurantsQuery = useQuery({
    queryKey: ['owner-restaurants', user?.id],
    queryFn: getMyRestaurants,
    enabled: Boolean(user),
  });
  const restaurants = restaurantsQuery.data ?? [];
  const refreshRestaurantCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['owner-restaurants', user?.id] }),
      queryClient.invalidateQueries({ queryKey: ['restaurants'] }),
      queryClient.invalidateQueries({ queryKey: ['restaurant'] }),
      queryClient.invalidateQueries({ queryKey: ['restaurant-cuisines'] }),
      queryClient.invalidateQueries({ queryKey: ['menu-items'] }),
      queryClient.invalidateQueries({ queryKey: ['menu-item'] }),
    ]);
  };
  const createMutation = useMutation({
    mutationFn: createRestaurant,
    onSuccess: async () => {
      await refreshRestaurantCaches();
      toast.success('Restaurant created successfully.');
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: RestaurantProfileInput }) =>
      updateRestaurant(id, input),
    onSuccess: async () => {
      await refreshRestaurantCaches();
      toast.success('Restaurant profile updated.');
    },
  });
  const deactivateMutation = useMutation({
    mutationFn: deactivateRestaurant,
    onSuccess: async () => {
      await refreshRestaurantCaches();
      setPendingDeactivation(null);
      setDeactivationError(null);
      toast.success('Restaurant deactivated. Its record and menu items remain preserved.');
    },
    onError: (error) => {
      setDeactivationError(
        getApiErrorMessage(error, 'The restaurant could not be deactivated.'),
      );
    },
  });

  function openCreateDialog() {
    createMutation.reset();
    updateMutation.reset();
    setProfileDialog({ kind: 'create' });
  }

  function openEditDialog(restaurant: OwnerRestaurant) {
    createMutation.reset();
    updateMutation.reset();
    setProfileDialog({ kind: 'edit', restaurant });
  }

  function openDeactivationDialog(restaurant: OwnerRestaurant) {
    deactivateMutation.reset();
    setDeactivationError(null);
    setPendingDeactivation(restaurant);
  }

  async function saveProfile(input: RestaurantProfileInput) {
    if (profileDialog?.kind === 'create') {
      await createMutation.mutateAsync(input);
    } else if (profileDialog?.kind === 'edit') {
      await updateMutation.mutateAsync({
        id: profileDialog.restaurant.id,
        input,
      });
    }
  }

  return (
    <section className="restaurant-dashboard">
      <header className="restaurant-dashboard-hero">
        <div className="page-container restaurant-dashboard-hero-inner">
          <span className="eyebrow">Your owner workspace</span>
          <h1>
            Welcome, <em>{user?.fullName.split(' ')[0] ?? 'there'}.</em>
          </h1>
          <p>
            Keep an eye on your restaurants, then open Kitchen orders to confirm,
            prepare, and send each order out.
          </p>
        </div>
      </header>

      <div className="page-container restaurant-dashboard-content">
        <RestaurantSectionNav />
        <div className="restaurant-dashboard-heading">
          <div>
            <span className="eyebrow">Your places</span>
            <h2>Your restaurants</h2>
          </div>
          <div className="restaurant-dashboard-heading-actions">
            {!restaurantsQuery.isLoading && restaurants.length > 0 && (
              <span className="restaurant-dashboard-total">
                {countFormatter.format(restaurants.length)}{' '}
                {restaurants.length === 1 ? 'restaurant' : 'restaurants'}
              </span>
            )}
            <Link
              className="button button-outline"
              to="/restaurant-dashboard/orders"
            >
              Kitchen orders
            </Link>
            <button
              className="button button-green restaurant-dashboard-create"
              onClick={openCreateDialog}
              type="button"
            >
              <Plus aria-hidden="true" size={17} />
              Create restaurant
            </button>
          </div>
        </div>

        {restaurantsQuery.isLoading && <RestaurantsLoadingState />}

        {restaurantsQuery.isError && !restaurantsQuery.data && (
          <DataNotice
            onRetry={() => void restaurantsQuery.refetch()}
            variant="error"
          >
            {getApiErrorMessage(
              restaurantsQuery.error,
              'Your restaurants could not be loaded. Please try again.',
            )}
          </DataNotice>
        )}

        {restaurantsQuery.isError && restaurantsQuery.data && (
          <DataNotice
            onRetry={() => void restaurantsQuery.refetch()}
            variant="error"
          >
            Your restaurants could not be refreshed. The restaurants already
            loaded are still shown below.
          </DataNotice>
        )}

        {!restaurantsQuery.isLoading &&
          !restaurantsQuery.isError &&
          restaurants.length === 0 && (
            <RestaurantsEmptyState onCreate={openCreateDialog} />
          )}

        {restaurants.length > 0 && (
          <div className="restaurant-dashboard-grid">
            {restaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                onDeactivate={openDeactivationDialog}
                onEdit={openEditDialog}
                restaurant={restaurant}
              />
            ))}
          </div>
        )}
      </div>

      {profileDialog && (
        <RestaurantProfileDialog
          key={
            profileDialog.kind === 'edit'
              ? `edit-${profileDialog.restaurant.id}`
              : 'create'
          }
          isSaving={createMutation.isPending || updateMutation.isPending}
          onClose={() => setProfileDialog(null)}
          onSave={saveProfile}
          restaurant={
            profileDialog.kind === 'edit' ? profileDialog.restaurant : null
          }
        />
      )}

      {pendingDeactivation && (
        <RestaurantDeactivationDialog
          error={deactivationError}
          isDeactivating={deactivateMutation.isPending}
          onClose={() => setPendingDeactivation(null)}
          onConfirm={() =>
            deactivateMutation.mutate(pendingDeactivation.id)
          }
          restaurant={pendingDeactivation}
        />
      )}
    </section>
  );
}

function RestaurantCard({
  restaurant,
  onEdit,
  onDeactivate,
}: {
  restaurant: OwnerRestaurant;
  onEdit: (restaurant: OwnerRestaurant) => void;
  onDeactivate: (restaurant: OwnerRestaurant) => void;
}) {
  return (
    <article className="owner-restaurant-card">
      <div className="owner-restaurant-card-top">
        <span className="owner-restaurant-icon" aria-hidden="true">
          <Store size={21} />
        </span>
        <span
          className={`owner-restaurant-status${restaurant.isActive ? ' is-active' : ' is-inactive'}`}
        >
          <span aria-hidden="true" />
          {restaurant.isActive ? 'Active' : 'Inactive'}
        </span>
      </div>

      <div className="owner-restaurant-card-title">
        <h3>{restaurant.name}</h3>
        <p>{restaurant.cuisine}</p>
      </div>

      <p className="owner-restaurant-address">
        <MapPin aria-hidden="true" size={17} />
        <span>
          {restaurant.address}, {restaurant.city}
        </span>
      </p>

      <div className="owner-restaurant-menu-count">
        <Utensils aria-hidden="true" size={17} />
        <span>
          {countFormatter.format(restaurant.menuItemCount)}{' '}
          {restaurant.menuItemCount === 1 ? 'menu item' : 'menu items'}
        </span>
      </div>

      <div className="owner-restaurant-actions">
        <button
          className="button button-outline owner-restaurant-action"
          onClick={() => onEdit(restaurant)}
          type="button"
        >
          <Pencil aria-hidden="true" size={15} />
          Edit profile
        </button>
        {restaurant.isActive && (
          <button
            className="button owner-restaurant-action owner-restaurant-deactivate"
            onClick={() => onDeactivate(restaurant)}
            type="button"
          >
            <Archive aria-hidden="true" size={15} />
            Deactivate
          </button>
        )}
      </div>
    </article>
  );
}

function RestaurantsLoadingState() {
  return (
    <div
      aria-label="Loading your restaurants"
      className="restaurant-dashboard-grid"
      role="status"
    >
      {[0, 1, 2].map((item) => (
        <div className="owner-restaurant-skeleton" key={item} />
      ))}
    </div>
  );
}

function RestaurantsEmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="restaurant-dashboard-empty">
      <span className="owner-restaurant-icon" aria-hidden="true">
        <Store size={23} />
      </span>
      <span className="eyebrow">A fresh start</span>
      <h3>No restaurants linked yet</h3>
      <p>
        Create your first restaurant profile to start building your owner workspace.
      </p>
      <button
        className="button button-green"
        onClick={onCreate}
        type="button"
      >
        <Plus aria-hidden="true" size={17} />
        Create restaurant
      </button>
    </div>
  );
}

function RestaurantDeactivationDialog({
  restaurant,
  error,
  isDeactivating,
  onClose,
  onConfirm,
}: {
  restaurant: OwnerRestaurant;
  error: string | null;
  isDeactivating: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="restaurant-dialog-backdrop">
      <section
        aria-describedby="restaurant-deactivation-description"
        aria-labelledby="restaurant-deactivation-title"
        aria-modal="true"
        className="restaurant-deactivation-dialog"
        role="dialog"
      >
        <div className="restaurant-dialog-heading">
          <div>
            <span className="eyebrow">Confirm status change</span>
            <h2 id="restaurant-deactivation-title">Deactivate restaurant?</h2>
          </div>
          <button
            aria-label="Close deactivation confirmation"
            className="restaurant-dialog-close"
            disabled={isDeactivating}
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" size={19} />
          </button>
        </div>
        <p id="restaurant-deactivation-description">
          <strong>{restaurant.name}</strong> will become inactive and stop
          appearing in public restaurant listings. This is not permanent
          deletion: the restaurant record and its menu items will be preserved.
          There is no reactivation action in this workspace.
        </p>
        {error && (
          <p className="restaurant-profile-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="restaurant-dialog-actions">
          <button
            className="button button-outline"
            disabled={isDeactivating}
            onClick={onClose}
            type="button"
          >
            Keep active
          </button>
          <button
            className="button restaurant-confirm-deactivation"
            disabled={isDeactivating}
            onClick={onConfirm}
            type="button"
          >
            {isDeactivating ? 'Deactivating…' : 'Confirm deactivation'}
          </button>
        </div>
      </section>
    </div>
  );
}