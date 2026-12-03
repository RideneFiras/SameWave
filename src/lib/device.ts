export type InstallContext =
  | 'installed' // already opened from the home screen
  | 'ios' // iPhone or iPad in Safari or Chrome: Share, then Add to Home Screen
  | 'ios-inapp' // inside the TikTok / Instagram / Facebook / Snapchat browser on iPhone
  | 'android' // Android browser that can install
  | 'android-inapp' // inside an app's browser on Android
  | 'desktop';

const IN_APP =
  /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Bytedance|BytedanceWebview|Snapchat|LinkedInApp|Line\//i;

export function installContext(
  ua = navigator.userAgent,
  nav: Navigator = navigator,
  win: Window = window,
): InstallContext {
  const standalone =
    win.matchMedia?.('(display-mode: standalone)').matches ||
    (nav as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return 'installed';
  const ios =
    /iPhone|iPad|iPod/i.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const inApp = IN_APP.test(ua) || (android && /; wv\)/.test(ua));
  if (ios) return inApp ? 'ios-inapp' : 'ios';
  if (android) return inApp ? 'android-inapp' : 'android';
  return 'desktop';
}

export function appName(ua = navigator.userAgent) {
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/TikTok|musical_ly|Bytedance/i.test(ua)) return 'TikTok';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook';
  if (/Snapchat/i.test(ua)) return 'Snapchat';
  return 'this app';
}
