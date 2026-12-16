import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { getApiErrorMessage } from '../lib/apiError';
import {
  createAdminUser,
  getAdminRestaurants,
  getAdminStats,
  getAdminUsers,
  getAuditLogs,
  getRecommendationEvaluation,
  setRestaurantApproval,
  updateAdminUser,
  type CreateStaffUserInput,
} from '../services/platformService';
import type { UserRole } from '../types/auth';
import './platform.css';

export function AdminPage() {
  const queryClient = useQueryClient();
  const [staffAccount, setStaffAccount] = useState<CreateStaffUserInput>({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    role: 'RESTAURANT',
  });
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const statsQuery = useQuery({ queryKey: ['admin-stats'], queryFn: getAdminStats });
  const usersQuery = useQuery({ queryKey: ['admin-users'], queryFn: () => getAdminUsers() });
  const restaurantsQuery = useQuery({
    queryKey: ['admin-restaurants'],
    queryFn: () => getAdminRestaurants(),
  });
  const auditQuery = useQuery({ queryKey: ['audit-logs'], queryFn: () => getAuditLogs() });
  const evaluationQuery = useQuery({
    queryKey: ['recommendation-evaluation'],
    queryFn: getRecommendationEvaluation,
  });

  async function changeRole(id: string, role: string) {
    await updateAdminUser(id, { role: role as UserRole });
    await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
  }

  async function approve(id: string, approvalStatus: 'APPROVED' | 'REJECTED') {
    await setRestaurantApproval(id, approvalStatus);
    await queryClient.invalidateQueries({ queryKey: ['admin-restaurants'] });
    await queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
  }

  async function createStaffAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);
    setIsCreating(true);
    try {
      await createAdminUser({
        ...staffAccount,
        fullName: staffAccount.fullName.trim(),
        email: staffAccount.email.trim(),
        phone: staffAccount.phone?.trim() || undefined,
      });
      setStaffAccount({
        fullName: '',
        email: '',
        password: '',
        phone: '',
        role: 'RESTAURANT',
      });
      setCreateSuccess('Staff account created. Share the login details securely.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
      ]);
    } catch (error) {
      setCreateError(
        getApiErrorMessage(error, 'The staff account could not be created.'),
      );
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <section className="platform-page">
      <div className="page-container">
        <span className="eyebrow">Platform</span>
        <h1>Administration</h1>
        {statsQuery.data && (
          <div className="platform-card">
            <p>Orders: {statsQuery.data.orders} · Revenue PKR {statsQuery.data.revenue}</p>
            <p>Restaurants waiting for approval: {statsQuery.data.pendingRestaurants}</p>
            <p>
              {statsQuery.data.users.map((row) => `${row.role} ${row.count}`).join(' · ')}
            </p>
          </div>
        )}
        <h2>Users</h2>
        <div className="platform-card">
          {(usersQuery.data?.data ?? []).map((user) => (
            <div className="platform-row" key={user.id}>
              <div>
                <strong>{user.fullName}</strong>
                <p className="platform-note">{user.email} · {user.isActive ? 'Active' : 'Inactive'}</p>
              </div>
              <select
                onChange={(event) => void changeRole(user.id, event.target.value)}
                value={user.role}
              >
                {['CUSTOMER', 'RESTAURANT', 'DELIVERY', 'ADMIN'].map((role) => (
                  <option key={role} value={role}>{role}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <h2>Create staff account</h2>
        <form className="platform-form staff-account-form" onSubmit={createStaffAccount}>
          <label>
            Full name
            <input
              autoComplete="name"
              maxLength={150}
              onChange={(event) =>
                setStaffAccount({ ...staffAccount, fullName: event.target.value })
              }
              required
              value={staffAccount.fullName}
            />
          </label>
          <label>
            Email
            <input
              autoComplete="email"
              maxLength={255}
              onChange={(event) =>
                setStaffAccount({ ...staffAccount, email: event.target.value })
              }
              required
              type="email"
              value={staffAccount.email}
            />
          </label>
          <label>
            Initial password
            <input
              autoComplete="new-password"
              maxLength={72}
              minLength={8}
              onChange={(event) =>
                setStaffAccount({ ...staffAccount, password: event.target.value })
              }
              required
              type="password"
              value={staffAccount.password}
            />
          </label>
          <label>
            Phone <span className="platform-note">(optional)</span>
            <input
              autoComplete="tel"
              maxLength={32}
              onChange={(event) =>
                setStaffAccount({ ...staffAccount, phone: event.target.value })
              }
              type="tel"
              value={staffAccount.phone}
            />
          </label>
          <label>
            Role
            <select
              onChange={(event) =>
                setStaffAccount({
                  ...staffAccount,
                  role: event.target.value as CreateStaffUserInput['role'],
                })
              }
              value={staffAccount.role}
            >
              <option value="RESTAURANT">Restaurant owner</option>
              <option value="DELIVERY">Delivery rider</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          <button className="button button-green" disabled={isCreating} type="submit">
            {isCreating ? 'Creating…' : 'Create account'}
          </button>
        </form>
        {createError && <p className="platform-error" role="alert">{createError}</p>}
        {createSuccess && <p aria-live="polite" className="platform-note">{createSuccess}</p>}
        <h2>Restaurants</h2>
        <div className="platform-card">
          {(restaurantsQuery.data?.data ?? []).map((restaurant) => (
            <div className="platform-row" key={restaurant.id}>
              <div>
                <strong>{restaurant.name}</strong>
                <p className="platform-note">{restaurant.city} · {restaurant.approvalStatus} · {restaurant.ownerName}</p>
              </div>
              <div>
                <button className="button button-green" onClick={() => void approve(restaurant.id, 'APPROVED')} type="button">Approve</button>
                <button className="button button-outline" onClick={() => void approve(restaurant.id, 'REJECTED')} type="button">Reject</button>
              </div>
            </div>
          ))}
        </div>
        <h2>Audit log</h2>
        <div className="platform-card">
          {(auditQuery.data?.data ?? []).map((entry) => (
            <p key={entry.id}>
              {new Date(entry.createdAt).toLocaleString()} · {entry.user?.fullName ?? 'System'} · {entry.action} · {entry.entityType}
            </p>
          ))}
          {auditQuery.isSuccess && auditQuery.data?.data.length === 0 && <p>No audit records yet.</p>}
        </div>
        <h2>Recommender evaluation</h2>
        {evaluationQuery.data && (
          <div className="platform-card">
            <p>{evaluationQuery.data.note}</p>
            <p>
              Synthetic dataset: {evaluationQuery.data.dataset.customers} customers, {evaluationQuery.data.dataset.restaurants} restaurants, {evaluationQuery.data.dataset.menuItems} dishes, {evaluationQuery.data.dataset.orders} orders.
            </p>
            <p>
              Hybrid — HR@10 {evaluationQuery.data.hybrid.hitRateAt10} · P@5 {evaluationQuery.data.hybrid.precisionAt5} · MRR {evaluationQuery.data.hybrid.meanReciprocalRank} · Coverage {evaluationQuery.data.hybrid.coverage} · Acceptance {evaluationQuery.data.hybrid.acceptanceRate}
            </p>
            <p>
              Popularity baseline — HR@10 {evaluationQuery.data.popularityBaseline.hitRateAt10} · P@5 {evaluationQuery.data.popularityBaseline.precisionAt5} · MRR {evaluationQuery.data.popularityBaseline.meanReciprocalRank} · Coverage {evaluationQuery.data.popularityBaseline.coverage} · Acceptance {evaluationQuery.data.popularityBaseline.acceptanceRate}
            </p>
            <p>
              HR@10 change: {evaluationQuery.data.improvement.hitRateAt10PercentagePoints} percentage points.
            </p>
          </div>
        )}
        {(statsQuery.isError || usersQuery.isError) && (
          <p className="platform-error">{getApiErrorMessage(statsQuery.error ?? usersQuery.error, 'Admin data could not be loaded.')}</p>
        )}
      </div>
    </section>
  );
}
