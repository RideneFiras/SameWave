import { expect, test, type Page } from '@playwright/test';
import { enterCode, fillMusic, fillProfile, musicSet, requestCode, saveMusic, skipMatchReveal } from './steps';

// Real flow against the local Supabase stack: two synthetic users, real auth
// emails captured by the local Mailpit, real RPCs, RLS and matching.
const MAILPIT = 'http://127.0.0.1:54324';

async function codeFor(email: string): Promise<string> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const search = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const list = (await search.json()) as { messages?: { ID: string }[] };
    const id = list.messages?.[0]?.ID;
    if (id) {
      const message = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text?: string; HTML?: string };
      const code = `${message.Text ?? ''} ${message.HTML ?? ''}`.match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No sign-in email arrived for ${email}`);
}

async function signUp(page: Page, email: string, nickname: string) {
  await requestCode(page, email);
  await enterCode(page, await codeFor(email));
  await fillProfile(page, nickname);
}

test('two real users: no match, match, request, acceptance, revoke', async ({ browser }) => {
  const run = Date.now().toString(36);
  const music = musicSet(run);
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();

  // A joins first and finds nobody.
  await signUp(a, `a-${run}@example.test`, 'halflight');
  await fillMusic(a, music);
  await saveMusic(a);
  await expect(a.getByRole('heading', { name: 'Your search is active.' })).toBeVisible();
  await expect(a.getByText('No match yet. Every new listener is compared with your list')).toBeVisible();

  // B joins later with a close list (two artists swapped, one song different).
  const theirs = {
    ...music,
    artists: [music.artists[1]!, music.artists[0]!, ...music.artists.slice(2)],
    songs: [...music.songs.slice(0, 4), [`Another Song ${run}`, `Someone Else ${run}`] as [string, string]],
  };
  await signUp(b, `b-${run}@example.test`, 'nightbus');
  await fillMusic(b, theirs);
  await saveMusic(b);
  await expect(b.getByRole('heading', { name: 'One listener is on your wavelength.' })).toBeVisible();

  // A sees the match on return, with evidence but no identity.
  await a.reload();
  await expect(a.getByRole('heading', { name: 'One listener is on your wavelength.' })).toBeVisible();
  await a.locator('.signal-card').click();
  await skipMatchReveal(a);
  await expect(a.getByText('Anonymous listener')).toBeVisible();
  await expect(a.getByText(music.artists[2]!, { exact: true })).toBeVisible();
  await expect(a.getByText('nightbus')).toHaveCount(0);

  // A asks; nothing is revealed yet.
  await a.getByRole('button', { name: 'Send request' }).click();
  await expect(a.getByRole('heading', { name: 'Request sent.' })).toBeVisible();
  await expect(a.getByText('nightbus')).toHaveCount(0);

  // B is notified in the app, sees no identity, accepts and shares the full list too.
  await b.reload();
  await expect(b.locator('.badge')).toBeVisible();
  await b.locator('.signal-card').click();
  await skipMatchReveal(b);
  await expect(b.getByRole('heading', { name: 'This listener wants to connect.' })).toBeVisible();
  await expect(b.getByText('halflight')).toHaveCount(0);
  await b.getByLabel('My full top lists').check();
  await b.getByRole('button', { name: 'Accept and connect' }).click();
  await expect(b.locator('.revealed__name')).toHaveText('halflight');

  // A now sees what B chose to share, and one credit is used.
  await a.reload();
  await expect(a.locator('.revealed__name')).toHaveText('nightbus');
  await expect(a.getByText('Their artists')).toBeVisible();

  // B revokes; A loses access immediately on next load.
  await b.getByRole('button', { name: 'Stop sharing everything' }).click();
  await expect(b.getByText('You are not sharing anything with this listener now.')).toBeVisible();
  await a.reload();
  await expect(a.getByText('They are not sharing anything with you at the moment.')).toBeVisible();
  await expect(a.getByText('nightbus')).toHaveCount(0);

  await a.goto('/settings');
  await expect(a.getByText('4 of 5')).toBeVisible();
  // An ordinary user cannot open the founder report.
  await a.goto('/admin');
  await expect(a.getByText('You do not have access to this page.')).toBeVisible();

  // Deleting the account signs out and removes the match for the other side.
  await a.goto('/settings');
  await a.getByRole('button', { name: 'Delete my account' }).click();
  await a.getByRole('dialog').getByLabel('Type DELETE to confirm').fill('DELETE');
  await a.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click();
  await expect(a).toHaveURL(/\/$/);
  await b.goto('/waiting');
  await expect(b.locator('.signal-card')).toHaveCount(0);
});
