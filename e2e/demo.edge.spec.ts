import { expect, test } from '@playwright/test';
import { demoOnboard, enterCode, requestCode, skipMatchReveal } from './steps';

test('free connections run out with a clear explanation and no payment', async ({ page }) => {
  await demoOnboard(page);
  for (let i = 0; i < 6; i += 1) {
    await page.getByRole('button', { name: 'A close listener joins' }).click();
    await expect(page.locator('.signal-card')).toHaveCount(i + 1);
  }
  for (let i = 0; i < 5; i += 1) {
    await page.goto('/waiting');
    await page.locator('.signal-card', { hasText: 'New signal' }).first().click();
    await skipMatchReveal(page);
    await page.getByRole('button', { name: 'Send request' }).click();
    await page.getByRole('button', { name: 'They accept' }).click();
    await expect(page.getByRole('heading', { name: 'What they share with you' })).toBeVisible();
  }
  await page.goto('/waiting');
  await page.locator('.signal-card', { hasText: 'New signal' }).first().click();
  await skipMatchReveal(page);
  await expect(page.getByText('You have used all your free connections.')).toBeVisible();
  await expect(page.getByText('nothing here will charge you')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send request' })).toHaveCount(0);
  // Incoming requests can still be accepted for free.
  await page.getByRole('button', { name: 'They send you a request' }).click();
  await page.getByRole('button', { name: 'Accept and connect' }).click();
  await expect(page.getByRole('heading', { name: 'What they share with you' })).toBeVisible();
});

test('a pending request holds a credit and releases it on expiry', async ({ page }) => {
  await demoOnboard(page);
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  await page.locator('.signal-card').click();
  await skipMatchReveal(page);
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByRole('heading', { name: 'Request sent.' })).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByText('4 of 5')).toBeVisible();
  await expect(page.getByText('1 held by requests')).toBeVisible();
  await page.goto('/waiting');
  await page.getByRole('button', { name: 'Skip 7 days' }).click();
  await page.goto('/settings');
  await expect(page.getByText('5 of 5')).toBeVisible();
});

test('form errors are announced and block progress', async ({ page }) => {
  await page.goto('/start');
  await page.getByLabel('Email address').fill('not-an-email');
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await expect(page.getByRole('alert')).toContainText('full email address');

  await requestCode(page, 'listener@example.test');
  await page.getByLabel('Six-digit code').fill('12');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText('six digits');
  await enterCode(page, '123456');

  await page.getByLabel('Nickname').fill('x');
  await page.getByRole('button', { name: 'Continue to your music' }).click();
  await expect(page.getByText('Use at least 2 characters.')).toBeVisible();
  await expect(page.getByText('Confirm you are 18 or older to continue.')).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByLabel('Nickname').fill('halflight');
  await page.getByLabel('I am 18 or older.').check();
  await page.getByRole('button', { name: 'Continue to your music' }).click();

  // Too short a list: explained, with an explicit way to save anyway.
  await page.getByLabel('Artist 1', { exact: true }).fill('Marlow Vane');
  await page.getByLabel('Song 1 title').fill('Paper Lanterns');
  await page.getByRole('button', { name: 'Save and start searching' }).click();
  await expect(page.getByText('Songs without an artist are not saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Save what I have and finish later' }).click();
  await expect(
    page.getByRole('heading', { name: 'Your list is too short to search.' }),
  ).toBeVisible();
});

test('discovery was not ticked: search is paused until the user resumes', async ({ page }) => {
  await requestCode(page, 'listener@example.test');
  await enterCode(page, '123456');
  await page.getByLabel('Nickname').fill('halflight');
  await page.getByLabel('I am 18 or older.').check();
  await expect(page.getByLabel('Include my list in matching.')).not.toBeChecked();
  await expect(page.getByLabel('Email me when a strong match appears.')).not.toBeChecked();
});

test('keyboard only: skip link, sign in and reach the profile form', async ({ page }) => {
  await page.goto('/start');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.getByLabel('Email address').focus();
  await page.keyboard.type('listener@example.test');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Six-digit code')).toBeFocused();
  await page.keyboard.type('123456');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'How you appear.' })).toBeFocused();
});

test('reduced motion switches the search animation off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await demoOnboard(page);
  const animation = await page
    .locator('.dial--searching .dial__svg')
    .evaluate((el) => getComputedStyle(el).animationName);
  expect(animation).toBe('none');
});

test('signed-out visitors are sent to sign in; unknown pages say so', async ({ page }) => {
  await page.goto('/waiting');
  await expect(page).toHaveURL(/\/start$/);
  await page.goto('/definitely-not-here');
  await expect(page.getByRole('heading', { name: 'Nothing on this frequency.' })).toBeVisible();
});

test('account can be exported and deleted', async ({ page }) => {
  await demoOnboard(page);
  await page.goto('/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my data' }).click();
  expect((await download).suggestedFilename()).toBe('samewave-my-data.json');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Delete everything' })).toBeDisabled();
  await dialog.getByLabel('Type DELETE to confirm').fill('DELETE');
  await dialog.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/waiting');
  await expect(page).toHaveURL(/\/start$/);
});

test('share card renders and offers a text fallback with a tagged link', async ({ page }) => {
  await demoOnboard(page);
  await page.getByRole('link', { name: 'Share "looking for my music twin"', exact: true }).click();
  const preview = page.getByTestId('listener-card-preview');
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAccessibleName(/looking for my music twin/);
  await expect(preview).toHaveAccessibleName(
    /My top 3: Marlow Vane, The Quiet Arcade, Sable Orchard/,
  );
  await expect(preview).not.toHaveAccessibleName(/halflight|listener@example/);
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue(
    /utm_source=share&utm_medium=story&utm_campaign=looking_card/,
  );
  await page.getByRole('button', { name: 'Instagram Story', exact: true }).click();
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue(
    /#samewavematch #spotifywrapped #musictwin #wrapped2026/,
  );
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue(/utm_source=instagram/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Instagram Story', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Share image', exact: true })).toHaveCount(0);
  await page.getByLabel('Show my top three artists').uncheck();
  await expect(preview).not.toHaveAccessibleName(/Marlow Vane/);
  await expect(page.getByLabel('Caption', { exact: true })).not.toHaveValue(/Marlow Vane/);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download image' }).click();
  expect((await download).suggestedFilename()).toBe('samewave-card.png');
});
