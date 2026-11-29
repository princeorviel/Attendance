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
  variant?: 'default' | 'banner';
  className?: string;
}

const DEFAULT_ADSENSE_SLOT = '1790795949';

/**
 * Policy-compliant responsive Google AdSense banner container.
 * Renders strictly inside this dedicated bottom banner space.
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
    initAdSense();

    if (!adSlotId || pushedRef.current) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // Ad blockers or pending script load should never interrupt the app
    }
  }, [adSlotId]);

  if (!ADSENSE_CLIENT_ID || !ADSENSE_CLIENT_ID.startsWith('ca-pub-') || !adSlotId) {
    return null;
  }

  const isCompactBanner = variant === 'banner';

  return (
    <aside
      aria-label="विज्ञापन"
      className={
        isCompactBanner
          ? `h-[50px] max-h-[50px] w-full overflow-hidden text-center ${className}`
          : `my-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 px-3 py-2 text-center dark:border-slate-800 dark:bg-slate-900/70 ${className}`
      }
    >
      {!isCompactBanner && (
        <div className="mb-1 text-[10px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
          विज्ञापन · Ad
        </div>
      )}
      <ins
        className={
          isCompactBanner
            ? 'adsbygoogle block h-[50px] max-h-[50px] w-full overflow-hidden'
            : 'adsbygoogle block min-h-[50px] w-full'
        }
        data-ad-client={ADSENSE_CLIENT_ID}
        data-ad-slot={adSlotId}
        data-ad-format={format}
        data-full-width-responsive={isCompactBanner ? 'false' : 'true'}
      />
    </aside>
  );
};
