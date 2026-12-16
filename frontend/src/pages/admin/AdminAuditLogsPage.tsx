import { Activity, CalendarDays, ClipboardList, Store, Users } from 'lucide-react';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AdminDataTable } from '../../components/admin/AdminDataTable';
import type { AdminColumn } from '../../components/admin/AdminDataTable';
import { AdminEmptyState } from '../../components/admin/AdminEmptyState';
import { AdminLoadingSkeleton } from '../../components/admin/AdminLoadingSkeleton';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminPagination } from '../../components/admin/AdminPagination';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { useAdminSearch } from '../../components/admin/AdminSearchContext';
import { getApiErrorMessage } from '../../lib/apiError';
import { getAuditLogs } from '../../services/platformService';
import type { AdminAuditLog } from '../../services/platformService';
import { formatAdminDateTime, formatAuditAction } from './adminUtils';

const pageSize = 12;

function auditIcon(entityType: string) {
  if (entityType.toLowerCase().includes('restaurant')) return Store;
  if (entityType.toLowerCase().includes('user')) return Users;
  if (entityType.toLowerCase().includes('reservation')) return CalendarDays;
  return Activity;
}

function localDateStart(value: string) {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function localDateEnd(value: string) {
  if (!value) return undefined;
  const date = new Date(`${value}T23:59:59.999`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function AdminAuditLogsPage() {
  const { searchTerm, setSearchTerm, page, setPage } = useAdminSearch();
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const filterOptionsQuery = useQuery({
    queryKey: ['audit-log-filter-options'],
    queryFn: () => getAuditLogs({ page: 1, limit: 100 }),
  });
  const auditQuery = useQuery({
    queryKey: ['audit-logs', page, searchTerm, action, entityType, from, to],
    queryFn: () => getAuditLogs({
      page,
      limit: pageSize,
      search: searchTerm.trim() || undefined,
      action: action || undefined,
      entityType: entityType || undefined,
      from: localDateStart(from),
      to: localDateEnd(to),
    }),
  });
  const options = filterOptionsQuery.data?.data ?? [];
  const actions = [...new Set(options.map((entry) => entry.action))].sort();
  const entities = [...new Set(options.map((entry) => entry.entityType))].sort();

  const columns: AdminColumn<AdminAuditLog>[] = [
    {
      key: 'time',
      heading: 'Date and time',
      render: (row) => <time className="admin-audit-time" dateTime={row.createdAt}>{formatAdminDateTime(row.createdAt)}</time>,
    },
    {
      key: 'actor',
      heading: 'Actor',
      render: (row) => <span className="admin-cell-stack"><strong>{row.user?.fullName ?? 'System'}</strong><small>{row.user ? 'Actor account' : 'Automated event'}</small></span>,
    },
    {
      key: 'action',
      heading: 'Action',
      render: (row) => {
        const Icon = auditIcon(row.entityType);
        return <span className="admin-audit-action"><span className="admin-audit-icon"><Icon size={16} /></span><span><strong>{formatAuditAction(row.action)}</strong><small title={row.action}>{row.action}</small></span></span>;
      },
    },
    { key: 'entity', heading: 'Entity', render: (row) => <AdminStatusBadge status={row.entityType} /> },
    {
      key: 'entity-id',
      heading: 'Entity ID',
      render: (row) => <code className="admin-entity-id" title={row.entityId}>{row.entityId.length > 14 ? `${row.entityId.slice(0, 8)}…${row.entityId.slice(-4)}` : row.entityId}</code>,
    },
    {
      key: 'details',
      heading: 'Details',
      render: (row) => (
        <details className="admin-audit-details">
          <summary>{row.details ? 'View details' : 'No details'}</summary>
          {row.details && <pre>{JSON.stringify(row.details, null, 2)}</pre>}
        </details>
      ),
    },
  ];
  const data = auditQuery.data;
  const hasFilters = Boolean(searchTerm || action || entityType || from || to);

  function clearFilters() {
    setSearchTerm('');
    setAction('');
    setEntityType('');
    setFrom('');
    setTo('');
    setPage(1);
  }

  return (
    <div className="admin-page">
      <AdminPageHeader title="Audit logs" description="A read-only record of administrator and platform activity, newest first." />
      <section className="admin-card admin-list-card">
        <div className="admin-filter-toolbar admin-audit-filters">
          <span className="admin-filter-heading"><ClipboardList size={17} /> Activity history</span>
          <label className="admin-filter-field"><span>Action type</span><select onChange={(event) => { setAction(event.target.value); setPage(1); }} value={action}><option value="">All actions</option>{actions.map((item) => <option key={item} value={item}>{formatAuditAction(item)}</option>)}</select></label>
          <label className="admin-filter-field"><span>Entity</span><select onChange={(event) => { setEntityType(event.target.value); setPage(1); }} value={entityType}><option value="">All entities</option>{entities.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label className="admin-filter-field"><span>From</span><input aria-label="Audit logs from date" max={to || undefined} onChange={(event) => { setFrom(event.target.value); setPage(1); }} type="date" value={from} /></label>
          <label className="admin-filter-field"><span>To</span><input aria-label="Audit logs to date" min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1); }} type="date" value={to} /></label>
          {hasFilters && <button className="admin-clear-filters" onClick={clearFilters} type="button">Clear filters</button>}
          <span className="admin-record-count">{data?.pagination.total.toLocaleString() ?? '—'} entries</span>
        </div>
        {auditQuery.isLoading ? <AdminLoadingSkeleton rows={6} /> : auditQuery.isError ? (
          <div className="admin-error-panel" role="alert"><div><strong>Audit history couldn’t be loaded.</strong><span>{getApiErrorMessage(auditQuery.error, 'Please try again.')}</span></div><button className="admin-button admin-button--secondary" onClick={() => void auditQuery.refetch()} type="button">Retry</button></div>
        ) : data?.data.length ? (
          <AdminDataTable columns={columns} rows={data.data} />
        ) : (
          <AdminEmptyState description={hasFilters ? 'No audit events match the current search and filters.' : 'Administrator and platform events will be recorded here.'} title={hasFilters ? 'No matching activity' : 'No audit events yet'} />
        )}
        {data && <AdminPagination onChange={setPage} page={data.pagination.page} total={data.pagination.total} totalPages={data.pagination.totalPages} />}
      </section>
      <p className="admin-note">Audit records are read-only. Original event identifiers remain available under each human-readable action label.</p>
    </div>
  );
}