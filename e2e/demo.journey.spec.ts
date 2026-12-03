import { expect, test } from '@playwright/test';
import { demoOnboard, expectNoOverflow, skipMatchReveal } from './steps';

test('no match, later match, request, acceptance, revoke', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Different lives.Same soundtrack.');
  await expect(page.getByText('not affiliated with, sponsored by or endorsed by Spotify')).toBeVisible();
  await expectNoOverflow(page);

  await demoOnboard(page);
  // Honest empty state: no invented matches.
  await expect(page.getByText('Nobody close enough has joined yet.')).toBeVisible();
  await expect(page.locator('.signal-card')).toHaveCount(0);
  await expectNoOverflow(page);

  // A listener with nothing in common does not produce a match.
  await page.getByRole('button', { name: 'A different listener joins' }).click();
  await expect(page.locator('.demo-panel__result')).toContainText('nothing is shown');
  await expect(page.locator('.signal-card')).toHaveCount(0);

  // A close listener does.
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  await expect(page.getByRole('heading', { name: 'One listener is on your wavelength.' })).toBeVisible();
  await page.locator('.signal-card').click();
  await skipMatchReveal(page);

  // Anonymous until consent: evidence only, no identity.
  await expect(page.getByText('Anonymous listener')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What you have in common' })).toBeVisible();
  await expect(page.getByText('tapehiss')).toHaveCount(0);
  await expectNoOverflow(page);

  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByRole('heading', { name: 'Request sent.' })).toBeVisible();
  await expect(page.getByText('tapehiss')).toHaveCount(0);

  await page.getByRole('button', { name: 'They accept' }).click();
  await expect(page.getByRole('heading', { name: 'What they share with you' })).toBeVisible();
  await expect(page.locator('.revealed__name')).toHaveText(/\w+/);
  await expectNoOverflow(page);

  // Revoke my side.
  await page.getByRole('button', { name: 'Stop sharing everything' }).click();
  await expect(page.getByText('You are not sharing anything with this listener now.')).toBeVisible();

  // Inbox shows the connection and one credit is used.
  await page.getByRole('link', { name: /Requests/ }).click();
  await expect(page.getByRole('heading', { name: 'Connections' })).toBeVisible();
  await expect(page.getByText('you share nothing')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByText('4 of 5')).toBeVisible();

  expect(errors).toEqual([]);
});

test('incoming request can be declined, and a listener can be blocked', async ({ page }) => {
  await demoOnboard(page);
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  await page.locator('.signal-card').click();
  await skipMatchReveal(page);

  await page.getByRole('button', { name: 'They send you a request' }).click();
  await expect(page.getByRole('heading', { name: 'This listener wants to connect.' })).toBeVisible();
  await page.getByRole('button', { name: 'Decline', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Decline' }).click();
  await expect(page.getByRole('heading', { name: 'Ask to connect.' })).toBeVisible();

  await page.getByRole('button', { name: 'Block this listener' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Block', exact: true }).click();
  await expect(page).toHaveURL(/\/waiting$/);
  await expect(page.locator('.signal-card')).toHaveCount(0);
});
