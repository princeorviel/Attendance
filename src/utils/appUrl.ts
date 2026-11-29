const DEFAULT_PUBLIC_APP_URL =
  (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim() ||
  'https://attendance-p-417e.vercel.app';

/**
 * Returns the live public HTTPS URL for sharing the app and shop invite codes.
 * Falls back to the live production URL when running inside a local APK WebView
 * (localhost / capacitor://) or temporary dev preview URLs.
 */
export function getPublicAppUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_PUBLIC_APP_URL;
  const { protocol, hostname, origin } = window.location;

  const isNonPublicHost =
    protocol === 'capacitor:' ||
    protocol === 'file:' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('ais-dev-') ||
    hostname.startsWith('ais-pre-');

  if (isNonPublicHost) {
    return DEFAULT_PUBLIC_APP_URL;
  }

  return origin;
}
