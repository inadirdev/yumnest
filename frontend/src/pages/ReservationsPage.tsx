import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { getApiErrorMessage } from '../lib/apiError';
import { getRestaurants } from '../services/catalogService';
import {
  createReservation,
  getMyReservations,
  updateReservationStatus,
} from '../services/platformService';
import './platform.css';

export function ReservationsPage() {
  const queryClient = useQueryClient();
  const restaurantsQuery = useQuery({
    queryKey: ['reservation-restaurants'],
    queryFn: () => getRestaurants({ limit: 50 }),
  });
  const mineQuery = useQuery({
    queryKey: ['my-reservations'],
    queryFn: getMyReservations,
  });
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const restaurantId = String(form.get('restaurantId') ?? '');
    const reservationDate = String(form.get('reservationDate') ?? '');
    const reservationTime = String(form.get('reservationTime') ?? '');
    const partySize = Number(form.get('partySize'));
    const specialRequest = String(form.get('specialRequest') ?? '').trim();
    if (!restaurantId || !/^\d{4}-\d{2}-\d{2}$/.test(reservationDate)) {
      setError('Choose a restaurant and a date.');
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(reservationTime)) {
      setError('Choose a time.');
      return;
    }
    if (!Number.isInteger(partySize) || partySize < 1 || partySize > 20) {
      setError('Party size must be from 1 to 20.');
      return;
    }
    setError(null);
    try {
      await createReservation({
        restaurantId,
        reservationDate,
        reservationTime,
        partySize,
        ...(specialRequest ? { specialRequest } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ['my-reservations'] });
      event.currentTarget.reset();
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, 'The reservation could not be requested.'));
    }
  }

  async function cancel(id: string) {
    await updateReservationStatus(id, 'CANCELLED');
    await queryClient.invalidateQueries({ queryKey: ['my-reservations'] });
  }

  const mine = mineQuery.data ?? [];

  return (
    <section className="guest-studio">
      <header className="guest-studio-hero">
        <div className="page-container guest-studio-hero-inner">
          <span className="eyebrow">A table for you</span>
          <h1>
            Save a seat<br />
            <em>before the evening fills.</em>
          </h1>
          <p>
            Choose a kitchen, a time, and how many of you are coming. The
            restaurant confirms the table, and you can follow it here.
          </p>
        </div>
      </header>
      <div className="page-container guest-studio-body">
        <div className="platform-split">
          <form className="platform-form" onSubmit={(event) => void submit(event)}>
            <label>
              Restaurant
              <select name="restaurantId" required defaultValue="">
                <option value="">Choose a restaurant</option>
                {(restaurantsQuery.data?.data ?? []).map((restaurant) => (
                  <option key={restaurant.id} value={restaurant.id}>
                    {restaurant.name} · {restaurant.city}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Date
              <input name="reservationDate" required type="date" />
            </label>
            <label>
              Time
              <input name="reservationTime" required type="time" />
            </label>
            <label>
              Party size
              <input defaultValue={2} max={20} min={1} name="partySize" type="number" />
            </label>
            <label>
              A note for the kitchen
              <textarea maxLength={500} name="specialRequest" placeholder="A quiet corner, a birthday, a high chair" />
            </label>
            {error && <p className="platform-error">{error}</p>}
            <button className="button button-green" type="submit">
              Request a table
            </button>
          </form>
          <div className="platform-list">
            {mine.length === 0 && (
              <div className="studio-empty">
                <span className="eyebrow">Your evenings</span>
                <h2>No reservations yet.</h2>
                <p>Request a table and it will wait here until the restaurant replies.</p>
              </div>
            )}
            {mine.map((reservation) => (
              <article className="guest-card" key={reservation.id}>
                <span
                  className={`status-pill${
                    reservation.status === 'CONFIRMED'
                      ? ' is-confirmed'
                      : reservation.status === 'PENDING'
                        ? ' is-waiting'
                        : ''
                  }`}
                >
                  {reservation.status === 'PENDING'
                    ? 'Waiting'
                    : reservation.status === 'CONFIRMED'
                      ? 'Confirmed'
                      : reservation.status.toLowerCase()}
                </span>
                <h3>{reservation.restaurantName}</h3>
                <p className="platform-note">
                  {reservation.reservationDate} at {reservation.reservationTime} ·{' '}
                  {reservation.partySize} guests
                </p>
                {reservation.status === 'PENDING' && (
                  <button
                    className="button button-outline"
                    onClick={() => void cancel(reservation.id)}
                    type="button"
                  >
                    Cancel request
                  </button>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
