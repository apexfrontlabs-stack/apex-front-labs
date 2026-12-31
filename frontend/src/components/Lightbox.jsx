import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import SafeImage from './SafeImage';
import { useFocusTrap } from './useFocusTrap';

export default function Lightbox({ images = [], currentIndex = 0, isOpen, onClose, onChangeIndex }) {
  const containerRef = useRef(null);
  useFocusTrap(isOpen, onClose, containerRef);

  useEffect(() => {
    if (!isOpen || images.length <= 1) return undefined;
    const handleKeys = (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onChangeIndex((currentIndex + 1) % images.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onChangeIndex((currentIndex - 1 + images.length) % images.length);
      }
    };
    document.addEventListener('keydown', handleKeys);
    return () => document.removeEventListener('keydown', handleKeys);
  }, [isOpen, images.length, currentIndex, onChangeIndex]);

  if (!isOpen || images.length === 0) return null;
  const activeImage = images[currentIndex] || images[0];

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Screenshot gallery viewer"
      className="fixed inset-0 z-[70] flex flex-col bg-slate-950/92 text-slate-100"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-6">
        <span className="font-mono text-xs tabular-nums text-slate-300">
          {currentIndex + 1} / {images.length}
        </span>
        <span className="max-w-[60%] truncate text-sm text-slate-200">
          {activeImage?.alt || activeImage?.name || 'Template screenshot'}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          aria-label="Close gallery"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative flex flex-1 items-center justify-center p-4 sm:p-8">
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((currentIndex - 1 + images.length) % images.length)}
            className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-slate-700 bg-slate-900/90 p-2.5 text-white transition-colors hover:bg-slate-800 sm:left-6"
            aria-label="Previous screenshot"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <div className="max-h-[75vh] max-w-5xl overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
          <SafeImage
            src={activeImage?.url}
            alt={activeImage?.alt || `Screenshot ${currentIndex + 1}`}
            fallbackTitle="Screenshot unavailable"
            className="max-h-[75vh] w-auto object-contain"
            loading="eager"
          />
        </div>

        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((currentIndex + 1) % images.length)}
            className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-slate-700 bg-slate-900/90 p-2.5 text-white transition-colors hover:bg-slate-800 sm:right-6"
            aria-label="Next screenshot"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex items-center justify-center gap-2 overflow-x-auto border-t border-slate-800 px-4 py-3">
          {images.map((img, idx) => (
            <button
              key={img.id || idx}
              type="button"
              onClick={() => onChangeIndex(idx)}
              aria-label={`View screenshot ${idx + 1}`}
              aria-current={idx === currentIndex ? 'true' : undefined}
              className={`h-12 w-20 shrink-0 overflow-hidden rounded border transition-opacity ${
                idx === currentIndex
                  ? 'border-sky-400 opacity-100'
                  : 'border-slate-700 opacity-55 hover:opacity-90'
              }`}
            >
              <SafeImage
                src={img.url}
                alt=""
                fallbackTitle=""
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
