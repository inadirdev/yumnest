import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Star } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../auth/useAuth';
import { DataNotice } from '../components/DataNotice';
import { getApiErrorMessage } from '../lib/apiError';
import {
  getMyDeliveries,
  getMyRiderScore,
  orderStatusLabels,
  riderScoreLabel,
  updateDeliveryJobStatus,
} from '../services/orderService';
import type { DeliveryJob } from '../services/orderService';
import './KitchenOrdersPage.css';

const amountFormatter = new Intl.NumberFormat('en-PK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function DeliveryBoardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [cardError, setCardError] = useState<{
    jobId: string;
    message: string;
  } | null>(null);
  const scoreQuery = useQuery({
    queryKey: ['my-rider-score', user?.id],
    queryFn: getMyRiderScore,
    enabled: Boolean(user),
  });
  const jobsQuery = useQuery({
    queryKey: ['my-deliveries', user?.id],
    queryFn: getMyDeliveries,
    enabled: Boolean(user),
    refetchInterval: 2000,
  });
  const jobs = jobsQuery.data ?? [];
  const openJobs = jobs.filter(
    (job) => job.status === 'ASSIGNED' || job.status === 'PICKED_UP',
  );
  const closedJobs = jobs.filter(
    (job) => job.status === 'DELIVERED' || job.status === 'CANCELLED',
  );
  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'PICKED_UP' | 'DELIVERED';
    }) => updateDeliveryJobStatus(id, status),
    onSuccess: async (_result, variables) => {
      setCardError(null);
      await queryClient.invalidateQueries({
        queryKey: ['my-deliveries', user?.id],
      });
      toast.success(
        variables.status === 'PICKED_UP'
          ? 'Order marked out for delivery.'
          : 'Order marked delivered.',
      );
    },
    onError: (error, variables) => {
      setCardError({
        jobId: variables.id,
        message: getApiErrorMessage(error, 'That delivery update could not be saved.'),
      });
    },
  });

  return (
    <main className="delivery-page">
      <header className="delivery-hero">
        <div className="page-container delivery-hero-inner">
          <span className="eyebrow">Delivery</span>
          <h1>
            Welcome, <em>{user?.fullName.split(' ')[0] ?? 'rider'}.</em>
          </h1>
          <p>
            Pick up a ready order, then mark it delivered when it reaches the
            address. Customers can rate you from 1 to 5 stars.
          </p>
          {scoreQuery.data && (
            <p className="delivery-score">
              <Star aria-hidden="true" fill="currentColor" size={16} />
              <span>{riderScoreLabel(scoreQuery.data)}</span>
            </p>
          )}
        </div>
      </header>

      <section className="page-container delivery-content">
        {jobsQuery.isLoading && <p className="delivery-loading">Loading deliveries…</p>}

        {jobsQuery.isError && !jobsQuery.data && (
          <DataNotice onRetry={() => void jobsQuery.refetch()} variant="error">
            {getApiErrorMessage(
              jobsQuery.error,
              'Your deliveries could not be loaded. Please try again.',
            )}
          </DataNotice>
        )}

        {!jobsQuery.isLoading && !jobsQuery.isError && jobs.length === 0 && (
          <div className="delivery-empty">
            <h2>No deliveries assigned</h2>
            <p>
              When a restaurant assigns a ready order to you, it shows up here.
            </p>
          </div>
        )}

        {openJobs.length > 0 && (
          <JobGroup title="Your route">
            {openJobs.map((job) => (
              <DeliveryCard
                key={job.id}
                busy={
                  statusMutation.isPending &&
                  statusMutation.variables?.id === job.id
                }
                error={cardError?.jobId === job.id ? cardError.message : null}
                job={job}
                onAdvance={() => {
                  if (job.status !== 'ASSIGNED' && job.status !== 'PICKED_UP') {
                    setCardError({
                      jobId: job.id,
                      message:
                        'This delivery cannot be updated from its current status.',
                    });
                    return;
                  }
                  setCardError(null);
                  statusMutation.mutate({
                    id: job.id,
                    status: job.status === 'ASSIGNED' ? 'PICKED_UP' : 'DELIVERED',
                  });
                }}
              />
            ))}
          </JobGroup>
        )}

        {closedJobs.length > 0 && (
          <JobGroup title="Completed">
            {closedJobs.map((job) => (
              <DeliveryCard
                key={job.id}
                busy={false}
                error={null}
                job={job}
                onAdvance={() => undefined}
              />
            ))}
          </JobGroup>
        )}
      </section>
    </main>
  );
}

function JobGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="delivery-group">
      <h2>{title}</h2>
      <div className="delivery-list">{children}</div>
    </div>
  );
}

function DeliveryCard({
  job,
  busy,
  error,
  onAdvance,
}: {
  job: DeliveryJob;
  busy: boolean;
  error: string | null;
  onAdvance: () => void;
}) {
  const label =
    job.status === 'ASSIGNED'
      ? 'Mark picked up'
      : job.status === 'PICKED_UP'
        ? 'Mark delivered'
        : null;

  return (
    <article className="delivery-card">
      <div className="delivery-card-top">
        <div>
          <span className="delivery-kicker">{job.order.restaurant.name}</span>
          <h3>{job.order.orderNumber}</h3>
        </div>
        <span className={`order-status order-status-${job.order.status.toLowerCase()}`}>
          {orderStatusLabels[job.order.status]}
        </span>
      </div>
      <p className="delivery-meta">
        Rs {amountFormatter.format(Number(job.order.total))}
      </p>
      <ul className="delivery-items">
        {job.order.items.map((item) => (
          <li key={item.id}>
            {item.quantity} × {item.name}
          </li>
        ))}
      </ul>
      <p className="delivery-address">
        <MapPin aria-hidden="true" size={16} />
        <span>
          {job.order.deliveryAddress}
          {' '}
          <a
            href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(job.order.deliveryAddress)}`}
            rel="noreferrer"
            target="_blank"
          >
            Map
          </a>
          {job.order.restaurant.address
            ? ` · Pickup: ${job.order.restaurant.address}, ${job.order.restaurant.city}`
            : ''}
        </span>
      </p>
      {job.order.specialInstructions && (
        <p className="delivery-note">Note: {job.order.specialInstructions}</p>
      )}
      {label && (
        <div className="delivery-actions">
          <button
            className="button button-green"
            disabled={busy}
            onClick={onAdvance}
            type="button"
          >
            {busy ? 'Saving…' : label}
          </button>
        </div>
      )}
      {error && (
        <p className="kitchen-error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}
