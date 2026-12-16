import { CreditCard, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AdminDataTable } from '../../components/admin/AdminDataTable';
import type { AdminColumn } from '../../components/admin/AdminDataTable';
import { AdminEmptyState } from '../../components/admin/AdminEmptyState';
import { AdminLoadingSkeleton } from '../../components/admin/AdminLoadingSkeleton';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminPagination } from '../../components/admin/AdminPagination';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { useAdminSearch } from '../../components/admin/AdminSearchContext';
import { getApiErrorMessage } from '../../lib/apiError';
import {
  getAdminPaymentStats,
  getAdminPayments,
  reconcileAdminPayment,
} from '../../services/paymentService';
import type {
  AdminPaymentStats,
  PaymentRecord,
  PaymentStatus,
} from '../../services/paymentService';
import { formatAdminDateTime, formatPKR } from './adminUtils';

const pageSize = 12;

export function AdminPaymentsPage() {
  const { searchTerm, setSearchTerm, page, setPage } = useAdminSearch();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<PaymentStatus | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<
    'CASH_ON_DELIVERY' | 'ONLINE_CARD' | ''
  >('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const statsQuery = useQuery({
    queryKey: ['admin-payment-stats'],
    queryFn: getAdminPaymentStats,
    refetchInterval: 30_000,
  });
  const paymentsQuery = useQuery({
    queryKey: [
      'admin-payments',
      page,
      searchTerm,
      status,
      paymentMethod,
      from,
      to,
    ],
    queryFn: () =>
      getAdminPayments({
        page,
        limit: pageSize,
        search: searchTerm.trim() || undefined,
        status: status || undefined,
        paymentMethod: paymentMethod || undefined,
        from: from || undefined,
        to: to || undefined,
      }),
    refetchInterval: 30_000,
  });
  const reconcileMutation = useMutation({
    mutationFn: reconcileAdminPayment,
    onSuccess: async (payment) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-payment-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-payments'] }),
      ]);
      toast.success(
        payment.paymentStatus === 'PAID'
          ? 'Safepay verified the payment successfully.'
          : `Safepay status checked: ${payment.verificationReason ?? payment.paymentStatus ?? 'still pending'}.`,
      );
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(error, 'Safepay payment verification failed.'),
      );
    },
  });

  const columns: AdminColumn<PaymentRecord>[] = [
    {
      key: 'order',
      heading: 'Order number',
      render: (row) => <strong className="admin-payment-order">{row.orderNumber}</strong>,
    },
    {
      key: 'date',
      heading: 'Date',
      render: (row) => <time dateTime={row.createdAt}>{formatAdminDateTime(row.createdAt)}</time>,
    },
    {
      key: 'method',
      heading: 'Payment method',
      render: (row) => (
        <span className="admin-payment-method">
          {row.paymentMethod === 'ONLINE_CARD' ? 'Card · Safepay' : 'Cash on Delivery'}
        </span>
      ),
    },
    {
      key: 'status',
      heading: 'Status',
      render: (row) =>
        row.paymentStatus ? (
          <span className={`admin-payment-status is-${row.paymentStatus.toLowerCase()}`}>
            {row.paymentStatus}
          </span>
        ) : (
          <span className="admin-payment-status is-cod">Due on delivery</span>
        ),
    },
    {
      key: 'amount',
      heading: 'Amount',
      render: (row) => <strong>{formatPKR(row.amount)}</strong>,
    },
    {
      key: 'reference',
      heading: 'Transaction reference',
      render: (row) => (
        <span className="admin-payment-reference" title={row.gatewayReference ?? undefined}>
          {row.gatewayReference ?? '—'}
        </span>
      ),
    },
    {
      key: 'verification',
      heading: 'Verification',
      render: (row) => (
        <div className="admin-payment-verification">
          <span
            className={`admin-payment-status is-${(row.verificationStatus ?? row.paymentStatus ?? 'pending').toLowerCase()}`}
          >
            {row.verificationStatus === 'MISSING_TRACKER_REVIEW'
              ? 'Manual review'
              : row.verificationStatus ?? row.paymentStatus ?? '—'}
          </span>
          <small>
            {row.lastVerificationAt
              ? `Checked ${formatAdminDateTime(row.lastVerificationAt)}`
              : 'Not checked yet'}
          </small>
        </div>
      ),
    },
    {
      key: 'reconcile',
      heading: 'Action',
      render: (row) =>
        row.canReconcile ? (
          <button
            className="admin-button admin-button--secondary admin-payment-reconcile"
            disabled={reconcileMutation.isPending}
            onClick={() => reconcileMutation.mutate(row.id)}
            type="button"
          >
            <RefreshCw
              aria-hidden="true"
              className={
                reconcileMutation.isPending && reconcileMutation.variables === row.id
                  ? 'is-spinning'
                  : undefined
              }
              size={15}
            />
            Reconcile
          </button>
        ) : row.verificationStatus === 'MISSING_TRACKER_REVIEW' ? (
          <span className="admin-payment-review-note">Review required</span>
        ) : (
          '—'
        ),
    },
  ];
  const data = paymentsQuery.data;
  const stats: AdminPaymentStats | undefined = statsQuery.data;
  const hasFilters = Boolean(searchTerm || status || paymentMethod || from || to);

  function clearFilters() {
    setSearchTerm('');
    setStatus('');
    setPaymentMethod('');
    setFrom('');
    setTo('');
    setPage(1);
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Payments"
        description="Verified online transactions and cash-on-delivery orders, sourced from Yumnest records."
      />
      {statsQuery.isError && (
        <div className="admin-error-panel" role="alert">
          <div>
            <strong>Payment statistics couldn’t be loaded.</strong>
            <span>{getApiErrorMessage(statsQuery.error, 'Please try again.')}</span>
          </div>
          <button
            className="admin-button admin-button--secondary"
            onClick={() => void statsQuery.refetch()}
            type="button"
          >
            Retry
          </button>
        </div>
      )}
      <section aria-label="Online payment statistics" className="admin-stat-grid">
        <AdminStatCard
          icon={<ShieldCheck size={20} />}
          label="Verified online payments"
          note="Safepay-confirmed successful charges"
          tone="green"
          value={stats?.verifiedOnlinePayments.toLocaleString() ?? '—'}
        />
        <AdminStatCard
          icon={<CreditCard size={20} />}
          label="Amount paid online"
          note="Verified card payment total"
          tone="purple"
          value={stats ? formatPKR(stats.amountPaidOnline) : '—'}
        />
        <AdminStatCard
          icon={<CreditCard size={20} />}
          label="Pending payments"
          note="Online payment attempts awaiting verification"
          tone="orange"
          value={stats?.pendingPayments.toLocaleString() ?? '—'}
        />
        <AdminStatCard
          icon={<RefreshCw size={20} />}
          label="Pending verification"
          note="Saved Safepay trackers awaiting confirmation"
          tone="orange"
          value={stats?.pendingVerificationCount.toLocaleString() ?? '—'}
        />
        <AdminStatCard
          icon={<ShieldCheck size={20} />}
          label="Historical review"
          note="Attempts without a saved Safepay tracker"
          tone="blue"
          value={stats?.pendingHistoricalReviewCount.toLocaleString() ?? '—'}
        />
        <AdminStatCard
          icon={<CreditCard size={20} />}
          label="Failed payments"
          note="Online payment attempts not completed"
          tone="blue"
          value={stats?.failedPayments.toLocaleString() ?? '—'}
        />
        <AdminStatCard
          icon={<CreditCard size={20} />}
          label="Refunded payments"
          note="Refunds confirmed by Safepay"
          tone="orange"
          value={stats?.refundedPayments.toLocaleString() ?? '—'}
        />
      </section>

      <section className="admin-card admin-list-card">
        <div className="admin-filter-toolbar admin-payment-filters">
          <span className="admin-filter-heading"><Search size={17} /> Transactions</span>
          <label className="admin-filter-field admin-payment-search">
            <span>Order or transaction reference</span>
            <input
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setPage(1);
              }}
              placeholder="Search payments"
              value={searchTerm}
            />
          </label>
          <label className="admin-filter-field">
            <span>Payment status</span>
            <select
              onChange={(event) => {
                setStatus(event.target.value as PaymentStatus | '');
                setPage(1);
              }}
              value={status}
            >
              <option value="">All statuses</option>
              {(['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED'] as const).map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="admin-filter-field">
            <span>Payment method</span>
            <select
              onChange={(event) => {
                setPaymentMethod(event.target.value as 'CASH_ON_DELIVERY' | 'ONLINE_CARD' | '');
                setPage(1);
              }}
              value={paymentMethod}
            >
              <option value="">All methods</option>
              <option value="ONLINE_CARD">Debit / Credit Card</option>
              <option value="CASH_ON_DELIVERY">Cash on Delivery</option>
            </select>
          </label>
          <label className="admin-filter-field">
            <span>From</span>
            <input max={to || undefined} onChange={(event) => { setFrom(event.target.value); setPage(1); }} type="date" value={from} />
          </label>
          <label className="admin-filter-field">
            <span>To</span>
            <input min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1); }} type="date" value={to} />
          </label>
          {hasFilters && <button className="admin-clear-filters" onClick={clearFilters} type="button">Clear filters</button>}
          <span className="admin-record-count">{data?.pagination.total.toLocaleString() ?? '—'} records</span>
        </div>
        {paymentsQuery.isLoading ? (
          <AdminLoadingSkeleton rows={6} />
        ) : paymentsQuery.isError ? (
          <div className="admin-error-panel" role="alert">
            <div>
              <strong>Payment records couldn’t be loaded.</strong>
              <span>{getApiErrorMessage(paymentsQuery.error, 'Please try again.')}</span>
            </div>
            <button
              className="admin-button admin-button--secondary"
              onClick={() => void paymentsQuery.refetch()}
              type="button"
            >
              Retry
            </button>
          </div>
        ) : data?.data.length ? (
          <AdminDataTable columns={columns} rows={data.data} />
        ) : (
          <AdminEmptyState
            description={hasFilters ? 'No payment records match these filters.' : 'Safepay attempts and COD orders will appear here.'}
            title={hasFilters ? 'No matching payments' : 'No payment records yet'}
          />
        )}
        {data && (
          <AdminPagination
            onChange={setPage}
            page={data.pagination.page}
            total={data.pagination.total}
            totalPages={data.pagination.totalPages}
          />
        )}
      </section>
      <p className="admin-note">Reconcile verifies the saved Safepay tracker through the authenticated reporter API. Attempts without a tracker require manual review; no “mark as paid” control is available.</p>
    </div>
  );
}