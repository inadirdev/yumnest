import { useState } from 'react';
import { dishPlaceholderImage } from '../lib/imageResolver';

interface ImageWithFallbackProps {
  alt: string;
  className?: string;
  fallback?: string;
  loading?: 'eager' | 'lazy';
  src?: string | null;
}

export function ImageWithFallback({
  alt,
  className,
  fallback = dishPlaceholderImage,
  loading = 'lazy',
  src,
}: ImageWithFallbackProps) {
  const [failure, setFailure] = useState<{
    key: string;
    stage: 'primary' | 'fallback';
  } | null>(null);
  const requestKey = src ?? fallback;
  const usingPrimary =
    Boolean(src && src !== fallback) &&
    !(failure?.key === requestKey && failure.stage === 'primary');
  const fallbackFailed =
    failure?.key === requestKey && failure.stage === 'fallback';
  const imageSrc = usingPrimary && src ? src : fallback;

  if (fallbackFailed) {
    return (
      <span
        aria-label={alt}
        className={`${className ?? ''} image-placeholder`}
        role="img"
      />
    );
  }

  return (
    <img
      alt={alt}
      className={className}
      decoding="async"
      fetchPriority={loading === 'eager' ? 'high' : 'auto'}
      loading={loading}
      onError={() => {
        setFailure({
          key: requestKey,
          stage: usingPrimary ? 'primary' : 'fallback',
        });
      }}
      src={imageSrc}
    />
  );
}
