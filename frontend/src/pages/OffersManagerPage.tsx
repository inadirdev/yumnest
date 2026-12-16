import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { useRestaurantWorkspace } from '../contexts/RestaurantWorkspaceContext';
import { getApiErrorMessage } from '../lib/apiError';
import { createOffer, getOffers } from '../services/platformService';
import type { OfferRecord } from '../services/platformService';
import './platform.css';

export function OffersManagerPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'active' | 'scheduled' | 'expired' | 'inactive'>('all');
  const [now] = useState(() => Date.now());
  const { restaurants, selectedRestaurantId, selectRestaurant } = useRestaurantWorkspace();
  const selectedId = selectedRestaurantId;
  const offersQuery = useQuery({
    queryKey: ['offers', selectedId],
    queryFn: () => getOffers(selectedId),
    enabled: Boolean(selectedId),
  });
  const [error, setError] = useState<string | null>(null);
  const offers = useMemo(() => offersQuery.data ?? [], [offersQuery.data]);
  const filteredOffers = useMemo(() => offers.filter((offer) => {
    const status = offerStatus(offer, now);
    return filter === 'all' || status === filter;
  }), [filter, now, offers]);
  const mutation = useMutation({
    mutationFn: createOffer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['offers', selectedId] });
      toast.success('Offer created.');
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
              <select onChange={(event) => selectRestaurant(event.target.value)} value={selectedId}>
                <option value="">Select a restaurant</option>
                {restaurants.map((restaurant) => (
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
            <button className="button button-green" disabled={!selectedId || mutation.isPending} type="submit">Save offer</button>
          </form>
          {!selectedId && <div className="role-empty-state"><h3>Select one restaurant</h3><p>Choose an individual restaurant in the workspace header before viewing or creating offers.</p></div>}
          {offersQuery.isLoading && <div aria-label="Loading offers" className="role-loading-line" />}
          {offersQuery.isError && <div className="role-empty-state"><h3>Offers could not be loaded</h3><p>{getApiErrorMessage(offersQuery.error, 'Try again.')}</p><button className="role-button" onClick={() => void offersQuery.refetch()} type="button">Retry</button></div>}
          {offersQuery.isSuccess && <>
            <div className="offer-status-filters" aria-label="Filter offer status">
              {([['all', 'All'], ['active', 'Active'], ['scheduled', 'Scheduled'], ['expired', 'Expired'], ['inactive', 'Inactive']] as const).map(([value, label]) => <button aria-pressed={filter === value} className={filter === value ? 'is-selected' : ''} key={value} onClick={() => setFilter(value)} type="button">{label}</button>)}
            </div>
            {!offers.length ? <div className="role-empty-state"><h3>No offer codes yet</h3><p>Create an offer to make it available under the eligibility rules at checkout.</p></div> : !filteredOffers.length ? <div className="role-empty-state"><h3>No offers in this status</h3><p>Try a different status filter.</p></div> : <div className="offer-board">
              {filteredOffers.map((offer) => {
                const status = offerStatus(offer, now);
                return <article className="offer-ticket" key={offer.id}>
                  <div className="offer-amount">{offerAmount(offer)}</div>
                  <div className="offer-copy">
                    <strong>{offer.code}</strong>
                    <p>{offer.title}</p>
                    <span>{formatDay(offer.startDate)} – {formatDay(offer.endDate)}</span>
                    <span className={`role-status-badge role-status-badge--${status === 'active' ? 'success' : status === 'scheduled' ? 'info' : status === 'expired' ? 'neutral' : 'warning'}`}>{status[0].toUpperCase() + status.slice(1)}</span>
                  </div>
                </article>;
              })}
            </div>}
          </>}
        </div>
    </OwnerWorkspace>
  );
}

function offerAmount(offer: { discountType: string; discountValue: string }): string {
  const value = Number(offer.discountValue);
  const shown = Number.isFinite(value)
    ? value.toLocaleString('en-PK', { maximumFractionDigits: 0 })
    : offer.discountValue;
  return offer.discountType === 'PERCENTAGE' ? `${shown}%` : `PKR ${shown}`;
}

function offerStatus(offer: Pick<OfferRecord, 'isActive' | 'startDate' | 'endDate'>, now: number) {
  if (Date.parse(offer.endDate) <= now) return 'expired';
  if (!offer.isActive) return 'inactive';
  if (Date.parse(offer.startDate) > now) return 'scheduled';
  return 'active';
}

function formatDay(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat('en-PK', { timeZone: 'Asia/Karachi', month: 'short', day: 'numeric' }).format(date);
}
