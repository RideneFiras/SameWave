import { expect, type Page } from '@playwright/test';

/** Invented artists and songs. A suffix keeps real-backend runs isolated from each other. */
export function musicSet(suffix = '') {
  const s = suffix ? ` ${suffix}` : '';
  return {
    artists: ['Marlow Vane', 'The Quiet Arcade', 'Sable Orchard', 'Neon Heron', 'Ilse Corvin'].map(
      (a) => a + s,
    ),
    songs: [
      ['Paper Lanterns', 'Marlow Vane'],
      ['Glasshouse', 'The Quiet Arcade'],
      ['Northbound', 'Sable Orchard'],
      ['Static Bloom', 'Neon Heron'],
      ['Slow Tide', 'Ilse Corvin'],
    ].map(([t, a]) => [t + s, a + s] as [string, string]),
    genres: ['Dream Pop', 'Indie Folk', 'Ambient'],
  };
}
export type MusicSet = ReturnType<typeof musicSet>;

export async function requestCode(page: Page, email: string) {
  await page.goto('/start');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox.' })).toBeVisible({
    timeout: 45_000,
  });
}

export async function enterCode(page: Page, code: string) {
  await page.getByLabel('Six-digit code').fill(code);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'How you appear.' })).toBeVisible({
    timeout: 30_000,
  });
}

export async function fillProfile(page: Page, nickname: string, opts: { alerts?: boolean } = {}) {
  await page.getByLabel('Nickname').fill(nickname);
  await page.getByLabel('I am 18 or older.').check();
  await page.getByLabel('Include my list in matching.').check();
  if (opts.alerts) await page.getByLabel('Email me when a strong match appears.').check();
  await page.getByRole('button', { name: 'Continue to your music' }).click();
  await expect(page.getByRole('heading', { name: 'Your year in music.' })).toBeVisible();
}

export async function fillMusic(page: Page, music: MusicSet) {
  for (let i = 0; i < music.artists.length; i += 1) {
    await page.getByLabel(`Artist ${i + 1}`, { exact: true }).fill(music.artists[i]!);
  }
  for (let i = 0; i < music.songs.length; i += 1) {
    await page.getByLabel(`Song ${i + 1} title`).fill(music.songs[i]![0]);
    await page.getByLabel(`Song ${i + 1} artist`).fill(music.songs[i]![1]);
  }
  for (let i = 0; i < music.genres.length; i += 1) {
    await page.getByLabel(`Genre ${i + 1}`, { exact: true }).fill(music.genres[i]!);
  }
}

export async function saveMusic(page: Page) {
  await page.getByRole('button', { name: 'Save and start searching' }).click();
  await expect(page).toHaveURL(/\/waiting$/);
}

/** Demo sign-up through to the waiting room. */
export async function demoOnboard(page: Page, nickname = 'halflight') {
  await requestCode(page, 'listener@example.test');
  await enterCode(page, '123456');
  await fillProfile(page, nickname);
  await fillMusic(page, musicSet());
  await saveMusic(page);
  await expect(page.getByRole('heading', { name: 'Your search is active.' })).toBeVisible();
}

export async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'page should not scroll sideways').toBeLessThanOrEqual(1);
}

/** Wait for the real match, then bypass only its decorative introduction. */
export async function skipMatchReveal(page: Page) {
  await page.locator('.match__score').waitFor();
  const skip = page.getByRole('button', { name: 'Skip', exact: true });
  // The reveal may end by itself while we click; that is fine.
  if (await skip.isVisible()) await skip.click({ timeout: 5_000 }).catch(() => undefined);
  await expect(page.getByRole('dialog', { name: 'Your music match reveal' })).toHaveCount(0);
}
