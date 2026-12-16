import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { useRestaurantWorkspace } from '../contexts/RestaurantWorkspaceContext';
import { getApiErrorMessage } from '../lib/apiError';
import { getDishImage } from '../lib/imageResolver';
import { getManagedMenuItems } from '../services/restaurantManagementService';
import {
  createMenuItem,
  getCategories,
  updateMenuItem,
  uploadImage,
} from '../services/platformService';
import './platform.css';

export function MenuManagerPage() {
  const queryClient = useQueryClient();
  const { restaurants, selectedRestaurantId, selectRestaurant } = useRestaurantWorkspace();
  const selectedId = selectedRestaurantId;
  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const menuQuery = useQuery({
    queryKey: ['managed-menu', selectedId],
    queryFn: () => getManagedMenuItems(selectedId),
    enabled: Boolean(selectedId),
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
  });
  const [error, setError] = useState<string | null>(null);
  const [pendingToggleId, setPendingToggleId] = useState<string | null>(null);
  const [pendingPhotoId, setPendingPhotoId] = useState<string | null>(null);
  const selectedRestaurantName =
    restaurants.find((restaurant) => restaurant.id === selectedId)?.name ?? '';
  const filteredItems = useMemo(() => (menuQuery.data ?? []).filter((item) => {
    const matchesSearch = `${item.name} ${item.category?.name ?? ''} ${item.description ?? ''}`.toLowerCase().includes(search.trim().toLowerCase());
    const matchesAvailability = availability === 'all' || (availability === 'available' ? item.isAvailable : !item.isAvailable);
    const matchesCategory = categoryFilter === 'all' || item.category?.id === categoryFilter;
    return matchesSearch && matchesAvailability && matchesCategory;
  }), [availability, categoryFilter, menuQuery.data, search]);
  const createMutation = useMutation({
    mutationFn: createMenuItem,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['managed-menu', selectedId] });
    },
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const price = String(form.get('price') ?? '').trim();
    const categoryId = String(form.get('categoryId') ?? '');
    const preparationTime = Number(form.get('preparationTime'));
    const tags = String(form.get('dietaryTags') ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    const image = form.get('image');
    if (!selectedId || !name || !/^\d{1,8}(?:\.\d{1,2})?$/.test(price)) {
      setError('Enter a dish name and a price such as 850 or 850.00.');
      return;
    }
    if (!categoryId) {
      setError('Choose a category.');
      return;
    }
    if (!Number.isInteger(preparationTime) || preparationTime < 0 || preparationTime > 1440) {
      setError('Preparation time must be a whole number of minutes from 0 to 1440.');
      return;
    }
    setError(null);
    try {
      let imageUrl: string | undefined;
      if (image instanceof File && image.size > 0) {
        imageUrl = await uploadImage(image);
      }
      await createMutation.mutateAsync({
        restaurantId: selectedId,
        categoryId,
        name,
        price,
        preparationTime,
        ...(tags.length > 0 ? { dietaryTags: tags } : {}),
        ...(imageUrl ? { imageUrl } : {}),
      });
      event.currentTarget.reset();
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, 'The dish could not be saved.'));
    }
  }

  async function toggle(id: string, isAvailable: boolean) {
    setError(null);
    setPendingToggleId(id);
    try {
      await updateMenuItem(id, { isAvailable });
      await queryClient.invalidateQueries({ queryKey: ['managed-menu', selectedId] });
    } catch (toggleError) {
      setError(getApiErrorMessage(toggleError, 'Availability could not be updated.'));
    } finally {
      setPendingToggleId(null);
    }
  }

  async function replacePhoto(id: string, file: File) {
    setError(null);
    setPendingPhotoId(id);
    try {
      const imageUrl = await uploadImage(file);
      await updateMenuItem(id, { imageUrl });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['managed-menu', selectedId] }),
        queryClient.invalidateQueries({ queryKey: ['menu-items'] }),
        queryClient.invalidateQueries({ queryKey: ['menu-item'] }),
      ]);
    } catch (photoError) {
      setError(getApiErrorMessage(photoError, 'The menu photo could not be updated.'));
    } finally {
      setPendingPhotoId(null);
    }
  }

  return (
    <OwnerWorkspace
      eyebrow="The menu guests see"
      lede="Add a dish, set its price, and mark it unavailable when the kitchen runs out. Guests only see what you leave available."
      title="Dishes and availability"
    >
        <div className="platform-split">
          <form className="platform-form" onSubmit={(event) => void submit(event)}>
            <div className="dish-form-head">
              <span className="eyebrow">New dish</span>
              <h2>Add to the menu</h2>
            </div>
            <label>
              Restaurant
              <select
                onChange={(event) => selectRestaurant(event.target.value)}
                value={selectedId}
              >
                <option value="">Select a restaurant</option>
                {restaurants.map((restaurant) => (
                  <option key={restaurant.id} value={restaurant.id}>
                    {restaurant.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Category
              <select name="categoryId" defaultValue="">
                <option value="">Choose a category</option>
                {(categoriesQuery.data ?? []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Dish name
              <input maxLength={160} name="name" placeholder="Grilled chicken burger" required />
            </label>
            <div className="dish-form-pair">
              <label>
                Price (PKR)
                <input inputMode="decimal" name="price" placeholder="850" required />
              </label>
              <label>
                Minutes
                <input defaultValue={20} max={1440} min={0} name="preparationTime" type="number" />
              </label>
            </div>
            <label>
              Dietary tags
              <input name="dietaryTags" placeholder="Halal, Vegetarian" />
            </label>
            <label>
              Photo
              <input accept="image/jpeg,image/png,image/webp" name="image" type="file" />
            </label>
            {error && <p className="platform-error">{error}</p>}
            <button className="button button-green" disabled={!selectedId || createMutation.isPending} type="submit">
              {createMutation.isPending ? 'Adding…' : 'Add dish'}
            </button>
          </form>
          <div className="dish-board">
            {!selectedId && <div className="role-empty-state"><h3>Select one restaurant</h3><p>Choose an individual restaurant in the workspace header to manage its menu.</p></div>}
            {menuQuery.isLoading && <div aria-label="Loading menu" className="role-loading-line" />}
            {menuQuery.isError && <div className="role-empty-state"><h3>Menu could not be loaded</h3><p>{getApiErrorMessage(menuQuery.error, 'Try again.')}</p><button className="role-button" onClick={() => void menuQuery.refetch()} type="button">Retry</button></div>}
            {menuQuery.isSuccess && selectedId && <div className="menu-filter-bar">
              <input aria-label="Search menu" onChange={(event) => setSearch(event.target.value)} placeholder="Search menu items" value={search} />
              <select aria-label="Filter by menu availability" onChange={(event) => setAvailability(event.target.value)} value={availability}><option value="all">All availability</option><option value="available">Available</option><option value="hidden">Hidden</option></select>
              <select aria-label="Filter menu by category" onChange={(event) => setCategoryFilter(event.target.value)} value={categoryFilter}><option value="all">All categories</option>{(categoriesQuery.data ?? []).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
            </div>}
            {filteredItems.map((item) => (
              <article
                className={`dish-row${item.isAvailable ? '' : ' is-hidden'}`}
                key={item.id}
              >
                <div>
                  <ImageWithFallback
                    alt={item.name}
                    className="menu-item-thumb"
                    src={getDishImage(item.name, item.imageUrl, selectedRestaurantName)}
                  />
                  <span className={`status-pill${item.isAvailable ? ' is-confirmed' : ''}`}>
                    {item.isAvailable ? 'On the menu' : 'Hidden'}
                  </span>
                  <h3>{item.name}</h3>
                  <p className="platform-note">
                    {formatRupees(item.price)}
                    {item.preparationTime > 0 ? ` · ${item.preparationTime} min` : ''}
                    {item.category?.name ? ` · ${item.category.name}` : ''}
                  </p>
                </div>
                <label className="menu-item-photo-replace">
                  <span>{pendingPhotoId === item.id ? 'Uploading…' : 'Replace photo'}</span>
                  <input
                    accept="image/jpeg,image/png,image/webp"
                    aria-label={`Replace photo for ${item.name}`}
                    disabled={pendingPhotoId === item.id}
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = '';
                      if (file) void replacePhoto(item.id, file);
                    }}
                    type="file"
                  />
                </label>
                <button
                  className="button button-outline"
                  disabled={pendingToggleId === item.id}
                  onClick={() => void toggle(item.id, !item.isAvailable)}
                  type="button"
                >
                  {item.isAvailable ? 'Hide dish' : 'Show dish'}
                </button>
              </article>
            ))}
            {menuQuery.isSuccess && menuQuery.data.length === 0 && selectedId && (
              <div className="studio-empty">
                <span className="eyebrow">The menu</span>
                <h2>No dishes yet.</h2>
                <p>Add the first dish and guests will see it on the restaurant page.</p>
              </div>
            )}
            {menuQuery.isSuccess && menuQuery.data.length > 0 && filteredItems.length === 0 && <div className="role-empty-state"><h3>No matching menu items</h3><p>Change your search or filters to find another dish.</p><button className="role-button" onClick={() => { setSearch(''); setAvailability('all'); setCategoryFilter('all'); }} type="button">Clear filters</button></div>}
          </div>
        </div>
    </OwnerWorkspace>
  );
}

function formatRupees(price: string): string {
  const amount = Number(price);
  if (!Number.isFinite(amount)) {
    return `PKR ${price}`;
  }
  return `PKR ${amount.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
}
