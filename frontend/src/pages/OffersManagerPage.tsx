import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { getApiErrorMessage } from '../lib/apiError';
import { getMyRestaurants } from '../services/restaurantManagementService';
import { createOffer, getOffers } from '../services/platformService';
import './platform.css';

export function OffersManagerPage() {
  const queryClient = useQueryClient();
  const restaurantsQuery = useQuery({
    queryKey: ['my-restaurants'],
    queryFn: getMyRestaurants,
  });
  const [restaurantId, setRestaurantId] = useState('');
  const selectedId = restaurantId || restaurantsQuery.data?.[0]?.id || '';
  const offersQuery = useQuery({
    queryKey: ['offers', selectedId],
    queryFn: () => getOffers(selectedId),
    enabled: Boolean(selectedId),
  });
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: createOffer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['offers', selectedId] });
    },
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code') ?? '').trim().toUpperCase();
    const title = String(form.get('title') ?? '').trim();
    const discountValue = String(form.get('discountValue') ?? '').trim();
    const startDate = String(form.get('startDate') ?? '');
    const endDate = String(form.get('endDate') ?? '');
    if (!/^[A-Z0-9]{3,20}$/.test(code)) {
      setError('Offer code must be 3 to 20 letters or numbers.');
      return;
    }
    if (!title || !/^\d{1,8}(?:\.\d{1,2})?$/.test(discountValue)) {
      setError('Enter a title and a discount amount.');
      return;
    }
    if (!startDate || !endDate || startDate >= endDate) {
      setError('The end date must be after the start date.');
      return;
    }
    setError(null);
    try {
      await mutation.mutateAsync({
        restaurantId: selectedId,
        code,
        title,
        discountType: String(form.get('discountType')) === 'FIXED_AMOUNT'
          ? 'FIXED_AMOUNT'
          : 'PERCENTAGE',
        discountValue,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
      });
      event.currentTarget.reset();
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, 'The offer could not be saved.'));
    }
  }

  return (
    <OwnerWorkspace
      eyebrow="A reason to order"
      lede="Create a short code guests can type at checkout. Active offers also appear on the restaurant page."
      title="Offer codes"
    >
        <div className="platform-split">
          <form className="platform-form" onSubmit={(event) => void submit(event)}>
            <label>
              Restaurant
              <select onChange={(event) => setRestaurantId(event.target.value)} value={selectedId}>
                {(restaurantsQuery.data ?? []).map((restaurant) => (
                  <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>
                ))}
              </select>
            </label>
            <label>Code<input name="code" placeholder="WELCOME10" required /></label>
            <label>Title<input maxLength={160} name="title" required /></label>
            <label>
              Type
              <select name="discountType">
                <option value="PERCENTAGE">Percentage</option>
                <option value="FIXED_AMOUNT">Fixed amount (PKR)</option>
              </select>
            </label>
            <label>Value<input name="discountValue" required /></label>
            <label>Starts<input name="startDate" required type="datetime-local" /></label>
            <label>Ends<input name="endDate" required type="datetime-local" /></label>
            {error && <p className="platform-error">{error}</p>}
            <button className="button button-green" type="submit">Save offer</button>
          </form>
          {offersQuery.isSuccess && (offersQuery.data ?? []).length === 0 ? (
            <div className="studio-empty">
              <span className="eyebrow">Nothing live</span>
              <h2>No offer codes yet.</h2>
              <p>Save a code and guests will see it on the restaurant page and at checkout.</p>
            </div>
          ) : (
            <div className="offer-board">
              {(offersQuery.data ?? []).map((offer) => (
                <article className="offer-ticket" key={offer.id}>
                  <div className="offer-amount">{offerAmount(offer)}</div>
                  <div className="offer-copy">
                    <strong>{offer.code}</strong>
                    <p>{offer.title}</p>
                    <span>
                      {offer.isActive ? 'Live for guests' : 'Expired'}
                      {offer.endDate ? ` · through ${formatDay(offer.endDate)}` : ''}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
    </OwnerWorkspace>
  );
}

function offerAmount(offer: { discountType: string; discountValue: string }): string {
  const value = Number(offer.discountValue);
  const shown = Number.isFinite(value)
    ? value.toLocaleString('en-PK', { maximumFractionDigits: 0 })
    : offer.discountValue;
  return offer.discountType === 'PERCENTAGE' ? `${shown}%` : `Rs ${shown}`;
}

function formatDay(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
