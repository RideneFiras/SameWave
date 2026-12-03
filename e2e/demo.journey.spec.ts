import { expect, test } from '@playwright/test';
import { demoOnboard, expectNoOverflow, skipMatchReveal } from './steps';

test('no match, later match, request, acceptance, revoke', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  async function checkMatchStory(otherNickname: string) {
    const score = (await page.locator('.match__num').innerText()).trim();
    await page.getByRole('link', { name: 'Share my match', exact: true }).click();
    const canvas = page.getByTestId('match-story-preview');
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute('data-ready', 'true');
    await expect(canvas).toHaveAccessibleName(new RegExp(`${score}% same soundtrack`));
    await expect(canvas).not.toHaveAccessibleName(new RegExp(otherNickname));
    await expect(canvas).not.toHaveAccessibleName(/Spotify|Wrapped/);
    await expectNoOverflow(page);

    // Capture the real action payloads without opening an OS share sheet.
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (value: string) => {
            document.documentElement.dataset.copiedText = value;
          },
        },
      });
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          document.documentElement.dataset.sharedText = data.text;
          const file = data.files?.[0];
          document.documentElement.dataset.sharedFile = `${file?.name}|${file?.type}|${(file?.size ?? 0) > 0}`;
        },
      });
    });
    await page.getByRole('button', { name: 'X', exact: true }).click();
    const xHref = await page.getByRole('link', { name: 'Post on X' }).getAttribute('href');
    const intent = new URL(xHref!);
    expect(intent.origin + intent.pathname).toBe('https://x.com/intent/post');
    expect(intent.searchParams.get('text')).toContain('#samewavematch');
    expect(intent.searchParams.get('url')).toContain('utm_source=x');
    expect(intent.searchParams.get('url')).toContain('utm_campaign=match_card');
    expect(
      `${intent.searchParams.get('text')}\n${intent.searchParams.get('url')}`.length,
    ).toBeLessThan(240);
    await expect(page.getByRole('link', { name: 'Post on X' })).toHaveAttribute('rel', 'noopener');
    await page.getByRole('button', { name: 'WhatsApp', exact: true }).click();
    const whatsapp = new URL(
      (await page.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href'))!,
    );
    expect(whatsapp.origin).toBe('https://wa.me');
    expect(whatsapp.searchParams.get('text')).toContain('utm_source=whatsapp');
    for (const platform of ['X', 'Instagram Story', 'TikTok', 'WhatsApp', 'Other']) {
      await page.getByRole('button', { name: platform, exact: true }).click();
      const caption = await page.getByLabel('Caption', { exact: true }).inputValue();
      expect(caption).toContain('#samewavematch');
      expect(caption).not.toContain(otherNickname);
      expect(caption).not.toContain('link in bio');
      expect(caption).toContain('getsamewave.pages.dev');
    }
    const expectedText = await page.getByLabel('Caption', { exact: true }).inputValue();
    expect(expectedText).toContain(`${score}% same soundtrack`);
    expect(expectedText).toContain('utm_source=share&utm_medium=story&utm_campaign=match_card');
    await page.getByRole('button', { name: 'Copy caption', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-copied-text', expectedText);
    await page.getByRole('button', { name: 'Share image', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-shared-text', expectedText);
    await expect(page.locator('html')).toHaveAttribute(
      'data-shared-file',
      'samewave-music-twin.png|image/png|true',
    );
    expect(expectedText).toContain('music twin');
    expect(expectedText).not.toContain(otherNickname);
    await page.getByRole('link', { name: 'Back to match', exact: true }).click();
    await skipMatchReveal(page);
  }

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Different lives.Same soundtrack.',
  );
  await expect(
    page.getByText('not affiliated with, sponsored by or endorsed by Spotify'),
  ).toBeVisible();
  await expectNoOverflow(page);

  await demoOnboard(page);
  // Honest empty state: no invented matches.
  await expect(page.getByText('No match yet. Every new listener is compared with your list')).toBeVisible();
  await expect(page.locator('.signal-card')).toHaveCount(0);
  await expectNoOverflow(page);

  // A listener with nothing in common does not produce a match.
  await page.getByRole('button', { name: 'A different listener joins' }).click();
  await expect(page.locator('.demo-panel__result')).toContainText('nothing is shown');
  await expect(page.locator('.signal-card')).toHaveCount(0);

  // A close listener does.
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  await expect(
    page.getByRole('heading', { name: 'One listener is on your wavelength.' }),
  ).toBeVisible();
  await page.locator('.signal-card').click();
  await skipMatchReveal(page);

  // Anonymous until consent: evidence only, no identity.
  await expect(page.getByText('Anonymous listener')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What you have in common' })).toBeVisible();
  await expect(page.getByText('tapehiss')).toHaveCount(0);
  await expectNoOverflow(page);
  await checkMatchStory('tapehiss');

  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByRole('heading', { name: 'Request sent.' })).toBeVisible();
  await expect(page.getByText('tapehiss')).toHaveCount(0);

  await page.getByRole('button', { name: 'They accept' }).click();
  await expect(page.getByRole('heading', { name: 'What they share with you' })).toBeVisible();
  await expect(page.locator('.revealed__name')).toHaveText(/\w+/);
  await expectNoOverflow(page);
  await checkMatchStory((await page.locator('.revealed__name').innerText()).trim());

  // Revoke my side.
  await page.getByRole('button', { name: 'Stop sharing everything' }).click();
  await expect(
    page.getByText('You are not sharing anything with this listener now.'),
  ).toBeVisible();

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
  await expect(
    page.getByRole('heading', { name: 'This listener wants to connect.' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Decline', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Decline' }).click();
  await expect(page.getByRole('heading', { name: 'Ask to connect.' })).toBeVisible();

  await page.getByRole('button', { name: 'Block this listener' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Block', exact: true }).click();
  await expect(page).toHaveURL(/\/waiting$/);
  await expect(page.locator('.signal-card')).toHaveCount(0);
});
