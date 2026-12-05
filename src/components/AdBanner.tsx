import React, { useEffect, useRef } from 'react';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const ADSENSE_CLIENT_ID = 'ca-pub-6823760578043356';

const ADSENSE_SCRIPT_ID = 'google-adsense-script';
const ADSENSE_META_NAME = 'google-adsense-account';

/**
 * Ensures the Google AdSense script and verification meta tag are injected once
 * when a publisher ID is configured (e.g. ca-pub-6823760578043356).
 */
export function initAdSense(): void {
  if (typeof document === 'undefined' || !ADSENSE_CLIENT_ID) return;
  if (!ADSENSE_CLIENT_ID.startsWith('ca-pub-')) return;

  if (!document.querySelector(`meta[name="${ADSENSE_META_NAME}"]`)) {
    const meta = document.createElement('meta');
    meta.name = ADSENSE_META_NAME;
    meta.content = ADSENSE_CLIENT_ID;
    document.head.appendChild(meta);
  }

  const hasExistingScript =
    document.getElementById(ADSENSE_SCRIPT_ID) ||
    document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]');

  if (!hasExistingScript) {
    const script = document.createElement('script');
    script.id = ADSENSE_SCRIPT_ID;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      ADSENSE_CLIENT_ID
    )}`;
    document.head.appendChild(script);
  }
}

interface AdBannerProps {
  slot?: string;
  format?: 'auto' | 'horizontal' | 'rectangle';
  variant?: 'default' | 'banner' | 'card' | 'media';
  className?: string;
}

const DEFAULT_ADSENSE_SLOT = '1790795949';

/**
 * Policy-compliant Google AdSense container.
 * Renders strictly in-flow below page content so nothing is ever cut off.
 * 'media' variant provides a 250px+ responsive rectangle container that allows
 * Google AdSense to serve rich-media and video display ads automatically.
 */
export const AdBanner: React.FC<AdBannerProps> = ({
  slot,
  format = 'horizontal',
  variant = 'banner',
  className = '',
}) => {
  const adSlotId = (slot ?? DEFAULT_ADSENSE_SLOT).trim();

  const pushedRef = useRef(false);

  useEffect(() => {
    if (!ADSENSE_CLIENT_ID || !ADSENSE_CLIENT_ID.startsWith('ca-pub-')) return;
    if (!adSlotId || pushedRef.current) return;

    const timer = window.setTimeout(() => {
      if (pushedRef.current) return;
      initAdSense();
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
        pushedRef.current = true;
      } catch {
        // Ad blockers or pending script load should never interrupt the app
      }
    }, 150);

    return () => {
      window.clearTimeout(timer);
    };
  }, [adSlotId]);

  if (!ADSENSE_CLIENT_ID || !ADSENSE_CLIENT_ID.startsWith('ca-pub-') || !adSlotId) {
    return null;
  }

  const isCompactBanner = variant === 'banner';
  const isCardBanner = variant === 'card';
  const isMediaBanner = variant === 'media';

  return (
    <aside
      aria-label="Advertisement"
      className={
        isCompactBanner
          ? `h-[52px] max-h-[52px] w-full overflow-hidden rounded-xl border border-slate-200/70 bg-white/85 text-center dark:border-slate-800/80 dark:bg-slate-900/70 ${className}`
          : isCardBanner
            ? `h-[104px] max-h-[104px] w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 px-2 py-1.5 text-center dark:border-slate-800 dark:bg-slate-900/80 ${className}`
            : isMediaBanner
              ? `min-h-[256px] w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 px-2.5 py-2 text-center dark:border-slate-800 dark:bg-slate-900/80 ${className}`
              : `my-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 px-3 py-2 text-center dark:border-slate-800 dark:bg-slate-900/70 ${className}`
      }
    >
      {!isCompactBanner && !isCardBanner && (
        <div className="mb-1 text-[10px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
          Sponsored · Ad
        </div>
      )}
      <ins
        className={
          isCompactBanner
            ? 'adsbygoogle block h-[50px] max-h-[50px] w-full overflow-hidden'
            : isCardBanner
              ? 'adsbygoogle block h-[90px] max-h-[90px] w-full overflow-hidden'
              : isMediaBanner
                ? 'adsbygoogle block min-h-[232px] w-full'
                : 'adsbygoogle block min-h-[50px] w-full'
        }
        data-ad-client={ADSENSE_CLIENT_ID}
        data-ad-slot={adSlotId}
        data-ad-format={isMediaBanner ? 'auto' : format}
        data-full-width-responsive={isCompactBanner || isCardBanner ? 'false' : 'true'}
      />
    </aside>
  );
};
