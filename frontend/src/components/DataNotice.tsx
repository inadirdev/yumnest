import { AlertCircle, LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';

interface DataNoticeProps {
  children: ReactNode;
  variant?: 'info' | 'error' | 'loading';
  onRetry?: () => void;
}

export function DataNotice({
  children,
  variant = 'info',
  onRetry,
}: DataNoticeProps) {
  const Icon =
    variant === 'loading'
      ? LoaderCircle
      : variant === 'error'
        ? AlertCircle
        : null;

  return (
    <div
      className={`data-notice data-notice-${variant}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      {Icon && (
        <Icon
          aria-hidden="true"
          className={variant === 'loading' ? 'loading-icon' : ''}
          size={18}
        />
      )}
      <span>{children}</span>
      {onRetry && (
        <button className="notice-retry" onClick={onRetry} type="button">
          Try again
        </button>
      )}
    </div>
  );
}
