import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { getApiErrorMessage } from '../lib/apiError';
import { getMyRestaurants, getManagedMenuItems } from '../services/restaurantManagementService';
import {
  createMenuItem,
  getCategories,
  updateMenuItem,
  uploadImage,
} from '../services/platformService';
import './platform.css';

export function MenuManagerPage() {
  const queryClient = useQueryClient();
  const restaurantsQuery = useQuery({
    queryKey: ['my-restaurants'],
    queryFn: getMyRestaurants,
  });
  const [restaurantId, setRestaurantId] = useState('');
  const selectedId = restaurantId || restaurantsQuery.data?.[0]?.id || '';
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
    try {
      await updateMenuItem(id, { isAvailable });
      await queryClient.invalidateQueries({ queryKey: ['managed-menu', selectedId] });
    } catch (toggleError) {
      setError(getApiErrorMessage(toggleError, 'Availability could not be updated.'));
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
                onChange={(event) => setRestaurantId(event.target.value)}
                value={selectedId}
              >
                {(restaurantsQuery.data ?? []).map((restaurant) => (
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
                Price (Rs)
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
            <button className="button button-green" disabled={createMutation.isPending} type="submit">
              {createMutation.isPending ? 'Adding…' : 'Add dish'}
            </button>
          </form>
          <div className="dish-board">
            {(menuQuery.data ?? []).map((item) => (
              <article
                className={`dish-row${item.isAvailable ? '' : ' is-hidden'}`}
                key={item.id}
              >
                <div>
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
                <button
                  className="button button-outline"
                  onClick={() => void toggle(item.id, !item.isAvailable)}
                  type="button"
                >
                  {item.isAvailable ? 'Hide dish' : 'Show dish'}
                </button>
              </article>
            ))}
            {menuQuery.isSuccess && menuQuery.data.length === 0 && (
              <div className="studio-empty">
                <span className="eyebrow">The menu</span>
                <h2>No dishes yet.</h2>
                <p>Add the first dish and guests will see it on the restaurant page.</p>
              </div>
            )}
          </div>
        </div>
    </OwnerWorkspace>
  );
}

function formatRupees(price: string): string {
  const amount = Number(price);
  if (!Number.isFinite(amount)) {
    return `Rs ${price}`;
  }
  return `Rs ${amount.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
}
