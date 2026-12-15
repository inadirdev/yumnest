import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { getApiErrorMessage } from '../lib/apiError';
import { isValidContactPhone } from '../lib/phone';
import type {
  OwnerRestaurant,
  RestaurantProfileInput,
} from '../services/restaurantManagementService';

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a restaurant name.')
    .max(160, 'Name must be 160 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be 2000 characters or fewer.'),
  cuisine: z
    .string()
    .trim()
    .min(1, 'Enter a cuisine type.')
    .max(100, 'Cuisine must be 100 characters or fewer.'),
  address: z
    .string()
    .trim()
    .min(1, 'Enter a street address.')
    .max(1000, 'Address must be 1000 characters or fewer.'),
  city: z
    .string()
    .trim()
    .min(1, 'Enter a city.')
    .max(120, 'City must be 120 characters or fewer.'),
  phone: z
    .string()
    .trim()
    .max(32, 'Phone must be 32 characters or fewer.')
    .refine(
      (phone) => phone.length === 0 || isValidContactPhone(phone),
      'Enter a valid phone number, or leave this blank.',
    ),
  imageUrl: z
    .string()
    .trim()
    .max(2048, 'Image URL must be 2048 characters or fewer.')
    .refine(
      (value) => !value || isHttpUrl(value),
      'Enter an http or https image address.',
    ),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface RestaurantProfileDialogProps {
  restaurant: OwnerRestaurant | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: RestaurantProfileInput) => Promise<void>;
}

export function RestaurantProfileDialog({
  restaurant,
  isSaving,
  onClose,
  onSave,
}: RestaurantProfileDialogProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: restaurant?.name ?? '',
      description: restaurant?.description ?? '',
      cuisine: restaurant?.cuisine ?? '',
      address: restaurant?.address ?? '',
      city: restaurant?.city ?? '',
      phone: restaurant?.phone ?? '',
      imageUrl: restaurant?.imageUrl ?? '',
    },
  });
  const busy = isSaving || isSubmitting;

  async function submit(values: ProfileFormValues) {
    setFormError(null);
    try {
      await onSave({
        name: values.name,
        description: values.description || null,
        cuisine: values.cuisine,
        address: values.address,
        city: values.city,
        phone: values.phone || null,
        imageUrl: values.imageUrl || null,
      });
      onClose();
    } catch (error) {
      setFormError(
        getApiErrorMessage(error, 'Your restaurant profile could not be saved.'),
      );
    }
  }

  return (
    <div className="restaurant-dialog-backdrop">
      <section
        aria-describedby="restaurant-profile-description"
        aria-labelledby="restaurant-profile-title"
        aria-modal="true"
        className="restaurant-profile-dialog"
        role="dialog"
      >
        <div className="restaurant-dialog-heading">
          <div>
            <span className="eyebrow">
              {restaurant ? 'Restaurant details' : 'A new beginning'}
            </span>
            <h2 id="restaurant-profile-title">
              {restaurant ? 'Edit restaurant' : 'Create restaurant'}
            </h2>
          </div>
          <button
            aria-label="Close restaurant profile form"
            className="restaurant-dialog-close"
            disabled={busy}
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" size={19} />
          </button>
        </div>
        <p className="restaurant-dialog-description" id="restaurant-profile-description">
          {restaurant
            ? 'Update the details customers use to find and contact your restaurant.'
            : 'Add a restaurant to your owner workspace. You can manage multiple restaurants here.'}
        </p>

        <form
          className="restaurant-profile-form"
          noValidate
          onSubmit={handleSubmit(submit)}
        >
          <ProfileField
            error={errors.name?.message}
            id="restaurant-name"
            label="Restaurant name"
          >
            <input
              autoFocus
              autoComplete="organization"
              aria-describedby={errors.name ? 'restaurant-name-error' : undefined}
              aria-invalid={Boolean(errors.name)}
              id="restaurant-name"
              maxLength={160}
              required
              {...register('name')}
            />
          </ProfileField>

          <div className="restaurant-profile-field-grid">
            <ProfileField
              error={errors.cuisine?.message}
              id="restaurant-cuisine"
              label="Cuisine"
            >
              <input
                aria-describedby={errors.cuisine ? 'restaurant-cuisine-error' : undefined}
                aria-invalid={Boolean(errors.cuisine)}
                id="restaurant-cuisine"
                maxLength={100}
                required
                {...register('cuisine')}
              />
            </ProfileField>
            <ProfileField
              error={errors.city?.message}
              id="restaurant-city"
              label="City"
            >
              <input
                autoComplete="address-level2"
                aria-describedby={errors.city ? 'restaurant-city-error' : undefined}
                aria-invalid={Boolean(errors.city)}
                id="restaurant-city"
                maxLength={120}
                required
                {...register('city')}
              />
            </ProfileField>
          </div>

          <ProfileField
            error={errors.address?.message}
            id="restaurant-address"
            label="Street address"
          >
            <input
              autoComplete="street-address"
              aria-describedby={errors.address ? 'restaurant-address-error' : undefined}
              aria-invalid={Boolean(errors.address)}
              id="restaurant-address"
              maxLength={1000}
              required
              {...register('address')}
            />
          </ProfileField>

          <div className="restaurant-profile-field-grid">
            <ProfileField
              error={errors.phone?.message}
              id="restaurant-phone"
              label="Phone"
              optional
            >
              <input
                autoComplete="tel"
                aria-describedby={errors.phone ? 'restaurant-phone-error' : undefined}
                aria-invalid={Boolean(errors.phone)}
                id="restaurant-phone"
                maxLength={32}
                type="tel"
                {...register('phone')}
              />
            </ProfileField>
            <ProfileField
              error={errors.imageUrl?.message}
              id="restaurant-image-url"
              label="Image URL"
              optional
            >
              <input
                autoComplete="url"
                aria-describedby={errors.imageUrl ? 'restaurant-image-url-error' : undefined}
                aria-invalid={Boolean(errors.imageUrl)}
                id="restaurant-image-url"
                maxLength={2048}
                type="url"
                {...register('imageUrl')}
              />
            </ProfileField>
          </div>

          <ProfileField
            error={errors.description?.message}
            id="restaurant-description"
            label="Description"
            optional
          >
            <textarea
              aria-describedby={errors.description ? 'restaurant-description-error' : undefined}
              aria-invalid={Boolean(errors.description)}
              id="restaurant-description"
              maxLength={2000}
              rows={4}
              {...register('description')}
            />
          </ProfileField>

          {formError && (
            <p className="restaurant-profile-form-error" role="alert">
              {formError}
            </p>
          )}

          <div className="restaurant-dialog-actions">
            <button
              className="button button-outline"
              disabled={busy}
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <button className="button button-green" disabled={busy} type="submit">
              {busy
                ? 'Saving…'
                : restaurant
                  ? 'Save changes'
                  : 'Create restaurant'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function ProfileField({
  children,
  error,
  id,
  label,
  optional = false,
}: {
  children: ReactNode;
  error?: string;
  id: string;
  label: string;
  optional?: boolean;
}) {
  const errorId = `${id}-error`;

  return (
    <div className="restaurant-profile-field">
      <label htmlFor={id}>
        {label} {optional && <span>(optional)</span>}
      </label>
      {children}
      {error && (
        <span className="restaurant-profile-field-error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  );
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.hostname.length > 0
    );
  } catch {
    return false;
  }
}