import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, MapPin, Pencil, Plus, Star, Store, Utensils, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { DataNotice } from '../components/DataNotice';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { useRestaurantWorkspace } from '../contexts/RestaurantWorkspaceContext';
import { getApiErrorMessage } from '../lib/apiError';
import {
  getRestaurantImage,
  restaurantPlaceholderImage,
} from '../lib/imageResolver';
import './platform.css';
import {
  createRestaurant,
  deactivateRestaurant,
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
  const { restaurants, selectRestaurant, restaurantsLoading, restaurantsError, refreshRestaurants } = useRestaurantWorkspace();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [activeFilter, setActiveFilter] = useState('all');
  const [approvalFilter, setApprovalFilter] = useState('all');
  const [profileDialog, setProfileDialog] =
    useState<ProfileDialogState | null>(null);
  const [pendingDeactivation, setPendingDeactivation] =
    useState<OwnerRestaurant | null>(null);
  const [deactivationError, setDeactivationError] = useState<string | null>(null);
  const cities = [...new Set(restaurants.map((restaurant) => restaurant.city))].sort();
  const filteredRestaurants = useMemo(() => restaurants.filter((restaurant) => {
    const matchesSearch = `${restaurant.name} ${restaurant.cuisine} ${restaurant.city} ${restaurant.address}`.toLowerCase().includes(search.trim().toLowerCase());
    const matchesCity = cityFilter === 'all' || restaurant.city === cityFilter;
    const matchesStatus = activeFilter === 'all' || (activeFilter === 'active' ? restaurant.isActive : !restaurant.isActive);
    const matchesApproval = approvalFilter === 'all' || restaurant.approvalStatus === approvalFilter;
    return matchesSearch && matchesCity && matchesStatus && matchesApproval;
  }), [activeFilter, approvalFilter, cityFilter, restaurants, search]);
  const refreshRestaurantCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['my-restaurants'] }),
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
      <div className="page-container restaurant-dashboard-content">
        <div className="restaurant-dashboard-heading">
          <div>
            <p className="role-page-eyebrow">Business portfolio</p>
            <h2>My restaurants</h2>
          </div>
          <div className="restaurant-dashboard-heading-actions">
            {!restaurantsLoading && restaurants.length > 0 && (
              <span className="restaurant-dashboard-total">
                {countFormatter.format(restaurants.length)}{' '}
                {restaurants.length === 1 ? 'restaurant' : 'restaurants'}
              </span>
            )}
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

        {restaurants.length > 0 && <div className="restaurant-approval-summary" aria-label="Restaurant approval counts">
          {(['APPROVED', 'PENDING', 'REJECTED'] as const).map((status) => <span className={`role-status-badge role-status-badge--${status === 'APPROVED' ? 'success' : status === 'PENDING' ? 'warning' : 'danger'}`} key={status}>{status.toLowerCase()}: {restaurants.filter((restaurant) => restaurant.approvalStatus === status).length}</span>)}
        </div>}

        {restaurantsLoading && <RestaurantsLoadingState />}

        {Boolean(restaurantsError) && restaurants.length === 0 && (
          <DataNotice
            onRetry={() => void refreshRestaurants()}
            variant="error"
          >
            {getApiErrorMessage(
              restaurantsError,
              'Your restaurants could not be loaded. Please try again.',
            )}
          </DataNotice>
        )}

        {Boolean(restaurantsError) && restaurants.length > 0 && (
          <DataNotice
            onRetry={() => void refreshRestaurants()}
            variant="error"
          >
            Your restaurants could not be refreshed. The restaurants already
            loaded are still shown below.
          </DataNotice>
        )}

        {!restaurantsLoading &&
          !restaurantsError &&
          restaurants.length === 0 && (
            <RestaurantsEmptyState onCreate={openCreateDialog} />
          )}

        {restaurants.length > 0 && (
          <>
            <div className="restaurant-filter-bar">
              <input aria-label="Search restaurants" onChange={(event) => setSearch(event.target.value)} placeholder="Search name, cuisine, city or address" type="search" value={search} />
              <select aria-label="Filter by city" onChange={(event) => setCityFilter(event.target.value)} value={cityFilter}>
                <option value="all">All cities</option>
                {cities.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
              <select aria-label="Filter by active status" onChange={(event) => setActiveFilter(event.target.value)} value={activeFilter}>
                <option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
              </select>
              <select aria-label="Filter by approval status" onChange={(event) => setApprovalFilter(event.target.value)} value={approvalFilter}>
                <option value="all">All approvals</option><option value="APPROVED">Approved</option><option value="PENDING">Pending approval</option><option value="REJECTED">Rejected</option>
              </select>
              <span>{filteredRestaurants.length} matching</span>
            </div>
            {filteredRestaurants.length > 0 ? <div className="restaurant-dashboard-grid">
            {filteredRestaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                onDeactivate={openDeactivationDialog}
                onEdit={openEditDialog}
                onSelect={() => selectRestaurant(restaurant.id)}
                restaurant={restaurant}
              />
            ))}
            </div> : <div className="role-empty-state"><Store size={23} /><h3>No matching restaurants</h3><p>Clear or change filters to see your restaurant records.</p><button className="role-button" onClick={() => { setSearch(''); setCityFilter('all'); setActiveFilter('all'); setApprovalFilter('all'); }} type="button">Clear filters</button></div>}
          </>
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
  onSelect,
}: {
  restaurant: OwnerRestaurant;
  onEdit: (restaurant: OwnerRestaurant) => void;
  onDeactivate: (restaurant: OwnerRestaurant) => void;
  onSelect: () => void;
}) {
  return (
    <article className="owner-restaurant-card">
      <div className="owner-restaurant-card-top">
        <ImageWithFallback
          alt={`${restaurant.name} dining`}
          className="owner-restaurant-image"
          fallback={restaurantPlaceholderImage}
          src={getRestaurantImage(restaurant.name, restaurant.imageUrl)}
        />
        <div className="owner-restaurant-statuses">
          <span className={`role-status-badge role-status-badge--${restaurant.approvalStatus === 'APPROVED' ? 'success' : restaurant.approvalStatus === 'PENDING' ? 'warning' : 'danger'}`}>{restaurant.approvalStatus === 'PENDING' ? 'Pending approval' : restaurant.approvalStatus[0] + restaurant.approvalStatus.slice(1).toLowerCase()}</span>
          <span className={`owner-restaurant-status${restaurant.isActive ? ' is-active' : ' is-inactive'}`}><span aria-hidden="true" />{restaurant.isActive ? 'Active' : 'Inactive'}</span>
        </div>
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

      <div className="owner-restaurant-rating"><span aria-label={Number(restaurant.rating) ? `${Number(restaurant.rating).toFixed(1)} out of 5` : 'Not rated'}><Star aria-hidden="true" fill="currentColor" size={14} /> {Number(restaurant.rating) ? Number(restaurant.rating).toFixed(1) : '—'}</span><small>restaurant rating</small></div>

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
        <Link className="button button-outline owner-restaurant-action" onClick={onSelect} to="/restaurant-dashboard/menu"><Utensils aria-hidden="true" size={15} /> Manage menu</Link>
        <Link className="button button-outline owner-restaurant-action" onClick={onSelect} to="/restaurant-dashboard/orders">Kitchen orders</Link>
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