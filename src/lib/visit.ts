import type { Backend, VisitInfo } from './contracts';

const BOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|quora link|whatsapp|telegram|discord|headless|lighthouse|pagespeed|monitor|curl|wget|python|axios|node-fetch/i;
const KEY = 'samewave.visit';

function device(): VisitInfo['device'] {
  const ua = navigator.userAgent;
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return 'tablet';
  if (/mobi|iphone|android/i.test(ua)) return 'phone';
  return 'desktop';
}

function source(params: URLSearchParams): string {
  const utm = params.get('utm_source');
  if (utm) return utm;
  try {
    const ref = document.referrer ? new URL(document.referrer).hostname : '';
    if (!ref || ref === window.location.hostname) return 'direct';
    return (
      ref
        .replace(/^(www|m|l|lm|out)\./, '')
        .split('.')
        .slice(-2, -1)[0] || 'other'
    );
  } catch {
    return 'other';
  }
}

/**
 * Counts one human visit per browser session. Skips crawlers, link previews, automation and
 * hidden pre-renders. Sends coarse buckets only: no identifiers, no full URLs.
 */
export function recordVisit(backend: Backend) {
  try {
    if (sessionStorage.getItem(KEY)) return;
    if (navigator.webdriver || BOT.test(navigator.userAgent)) return;
    const send = () => {
      if (sessionStorage.getItem(KEY)) return;
      sessionStorage.setItem(KEY, '1');
      const params = new URLSearchParams(window.location.search);
      void backend
        .trackVisit({
          source: source(params),
          medium: params.get('utm_medium') ?? '',
          campaign: params.get('utm_campaign') ?? '',
          device: device(),
          region: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown',
        })
        .catch(() => undefined);
    };
    // Wait until the page has really been seen for a moment; prerenders and instant bounces do not count.
    const start = () => window.setTimeout(send, 1500);
    if (document.visibilityState === 'visible') start();
    else
      document.addEventListener(
        'visibilitychange',
        () => document.visibilityState === 'visible' && start(),
        { once: true },
      );
  } catch {
    // Storage blocked: skip counting rather than risk double counts.
  }
}
