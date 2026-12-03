import { expect, test } from '@playwright/test';
import { demoOnboard, expectNoOverflow } from './steps';

test('the first match reveal settles automatically and is remembered per match', async ({
  page,
}) => {
  await demoOnboard(page);
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  await page.locator('.signal-card').click();
  const reveal = page.getByRole('dialog', { name: 'Your music match reveal' });
  await expect(reveal.getByRole('button', { name: 'Skip', exact: true })).toBeVisible();
  await expect(reveal.locator('.reveal__score')).toHaveText(
    await page.locator('.match__num').innerText(),
  );
  await expect(page.getByText('tapehiss')).toHaveCount(0);
  await expect(reveal).toHaveCount(0, { timeout: 4500 });
  await expect(page.locator('.match__score')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Send request' })).toBeVisible();
  await expectNoOverflow(page);

  const firstMatch = page.url();
  await page.goto('/waiting');
  await page.locator('.signal-card').click();
  await page.locator('.match__score').waitFor();
  await expect(reveal).toHaveCount(0);
  await page.goto('/waiting');
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  const links = await page
    .locator('.signal-card')
    .evaluateAll((items) => items.map((el) => el.getAttribute('href')));
  const nextMatch = links.find((href) => href !== new URL(firstMatch).pathname)!;
  await page.locator(`.signal-card[href="${nextMatch}"]`).click();
  await expect(reveal.getByRole('button', { name: 'Skip', exact: true })).toBeVisible();
  await reveal.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(reveal).toHaveCount(0);
});

test('Escape dismisses the reveal and restores focus to the score', async ({ page }) => {
  await demoOnboard(page);
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  await page.locator('.signal-card').click();
  await expect(page.getByRole('button', { name: 'Skip', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.reveal')).toHaveCount(0);
  await expect(page.locator('.match__score')).toBeFocused();
});

test('clicking the reveal dismisses it even when session storage is unavailable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const originalGet = Storage.prototype.getItem;
    const originalSet = Storage.prototype.setItem;
    Storage.prototype.getItem = function (key) {
      if (key.startsWith('samewave.reveal.')) throw new Error('Storage unavailable');
      return originalGet.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('samewave.reveal.')) throw new Error('Storage unavailable');
      return originalSet.call(this, key, value);
    };
  });
  await demoOnboard(page);
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  await page.locator('.signal-card').click();
  const reveal = page.getByRole('dialog', { name: 'Your music match reveal' });
  await expect(reveal).toBeVisible();
  await reveal.click({ position: { x: 16, y: 160 } });
  await expect(reveal).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Send request' })).toBeVisible();
});

test('reduced motion opens the settled match immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await demoOnboard(page);
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  await page.locator('.signal-card').click();
  await page.locator('.match__score').waitFor();
  await expect(page.locator('.reveal')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Send request' })).toBeVisible();
  await expectNoOverflow(page);
});
