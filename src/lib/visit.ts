import type { Backend, VisitInfo } from './contracts';

const BOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|quora link|whatsapp|telegram|discord|headless|lighthouse|pagespeed|monitor|curl|wget|python|axios|node-fetch/i;
const KEY = 'samewave.visit';

function device(): VisitInfo['device'] {
  const ua = navigator.userAgent;
  const shortSide = Math.min(window.screen?.width ?? 0, window.screen?.height ?? 0);
  if (/ipad|tablet/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'tablet';
  // Some in-app browsers on Android omit "Mobile"; screen size decides.
  if (/android/i.test(ua)) return shortSide >= 600 ? 'tablet' : 'phone';
  if (/mobi|iphone|ipod/i.test(ua)) return 'phone';
  return 'desktop';
}

/** One name per network, whatever form the referrer or tag takes. */
const ALIASES: Record<string, string> = {
  t: 'x', 'twitter': 'x', 'x': 'x',
  ig: 'instagram', instagram: 'instagram',
  fb: 'facebook', facebook: 'facebook', messenger: 'facebook',
  tiktok: 'tiktok', tt: 'tiktok',
  reddit: 'reddit', redd: 'reddit',
  wa: 'whatsapp', whatsapp: 'whatsapp',
  google: 'google', bing: 'bing', duckduckgo: 'duckduckgo',
  youtube: 'youtube', youtu: 'youtube',
  threads: 'threads', bsky: 'bluesky', snapchat: 'snapchat',
};
const canonical = (name: string) => ALIASES[name.toLowerCase()] ?? name.toLowerCase();

function source(params: URLSearchParams): string {
  const utm = params.get('utm_source');
  if (utm) return canonical(utm);
  try {
    const ref = document.referrer ? new URL(document.referrer).hostname : '';
    if (!ref || ref === window.location.hostname) return 'direct';
    if (ref === 't.co') return 'x';
    const label = ref.replace(/^(www|m|l|lm|out|web|mobile)\./, '').split('.').slice(-2, -1)[0] || 'other';
    return canonical(label);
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
