import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { isIdbUrl, resolveMediaUrl } from '../services/idb';
import { isSafeHttpUrl } from '../utils/validation';

export default function SafeImage({
  src,
  alt = '',
  className = '',
  fallbackTitle = 'Preview unavailable',
  loading = 'lazy',
}) {
  const [resolvedSrc, setResolvedSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    if (!src) {
      setResolvedSrc(null);
      return undefined;
    }

    if (isIdbUrl(src)) {
      resolveMediaUrl(src)
        .then((url) => {
          if (active) {
            if (url) {
              setResolvedSrc(url);
            } else {
              setFailed(true);
            }
          }
        })
        .catch(() => {
          if (active) setFailed(true);
        });
      return () => {
        active = false;
      };
    }

    if (isSafeHttpUrl(src, { allowRelative: true })) {
      setResolvedSrc(src);
    } else {
      setFailed(true);
    }
    return undefined;
  }, [src]);

  if (!src || failed || !resolvedSrc) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackTitle}
        className={`flex flex-col items-center justify-center gap-2 bg-surface-alt text-ink-muted ${className}`}
      >
        <ImageOff className="h-6 w-6 opacity-50" aria-hidden="true" />
        <span className="max-w-[85%] truncate text-xs font-medium">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
