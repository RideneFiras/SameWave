import { describe, expect, it } from 'vitest';
import { appName, installContext } from '../../src/lib/device';

const nav = (platform = 'iPhone', maxTouchPoints = 5, standalone = false) =>
  ({ platform, maxTouchPoints, standalone }) as unknown as Navigator;
const win = (standalone = false) =>
  ({ matchMedia: () => ({ matches: standalone }) }) as unknown as Window;
const UA = {
  iosSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iosInstagram:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0',
  iosTikTok:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.0 BytedanceWebview/d8a21c6',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  androidWebview:
    'Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36',
  desktop:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
};

describe('installContext', () => {
  it('tells devices and in-app browsers apart', () => {
    expect(installContext(UA.iosSafari, nav(), win())).toBe('ios');
    expect(installContext(UA.iosInstagram, nav(), win())).toBe('ios-inapp');
    expect(installContext(UA.iosTikTok, nav(), win())).toBe('ios-inapp');
    expect(installContext(UA.androidChrome, nav('Linux armv8l'), win())).toBe('android');
    expect(installContext(UA.androidWebview, nav('Linux armv8l'), win())).toBe('android-inapp');
    expect(installContext(UA.desktop, nav('Win32', 0), win())).toBe('desktop');
  });
  it('treats the home-screen app as installed', () => {
    expect(installContext(UA.iosSafari, nav('iPhone', 5, true), win())).toBe('installed');
    expect(installContext(UA.androidChrome, nav('Linux armv8l'), win(true))).toBe('installed');
  });
  it('names the app whose browser is open', () => {
    expect(appName(UA.iosInstagram)).toBe('Instagram');
    expect(appName(UA.iosTikTok)).toBe('TikTok');
  });
});
