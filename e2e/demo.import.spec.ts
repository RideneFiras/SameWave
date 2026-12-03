import { expect, test, type Page } from '@playwright/test';
import { enterCode, fillProfile, requestCode } from './steps';

// Runs the real on-device reader on synthetic cards (npm run fixtures).
const CARDS = 'tests/fixtures/cards';
const card = (name: string) => `${CARDS}/${name}`;

const ARTISTS = ['Marlow Vane', 'The Quiet Arcade', 'Sable Orchard', 'Neon Heron', 'Petra Corvin'];
const SONGS = [
  ['Paper Lanterns', 'Marlow Vane'],
  ['Glasshouse', 'The Quiet Arcade'],
  ['Northbound', 'Sable Orchard'],
  ['Static Bloom', 'Neon Heron'],
  ['Slow Tide', 'Petra Corvin'],
] as const;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

async function openImport(page: Page) {
  await requestCode(page, 'listener@example.test');
  await enterCode(page, '123456');
  await fillProfile(page, 'halflight');
  // On an empty onboarding list the reader is already open.
  const openReader = page.getByRole('button', { name: 'Read from screenshots' });
  if (await openReader.isVisible()) await openReader.click();
  await expect(page.getByText('Use your own exports only')).toBeVisible();
}

async function read(page: Page, files: string[]) {
  await page.locator('.drop__input').setInputFiles(files.map(card));
  await expect(page.getByRole('heading', { name: 'What we found' })).toBeVisible({ timeout: 200_000 });
}

function found(page: Page, label: string) {
  return page.locator('.found div', { hasText: label }).locator('dd');
}

test('a full set fills the editor; nothing leaves the device; other people are skipped', async ({ page, baseURL }) => {
  const external: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith(baseURL!) && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url);
  });
  await openImport(page);
  await read(page, [
    'summary.png',
    'top-songs.png',
    'top-artists.png',
    'top-genres.png',
    'minutes-comma.png',
    'top-songs-duplicate.jpg',
    'third-party.png',
    'no-text.png',
  ]);

  await expect(found(page, 'Artists')).toHaveText('5');
  await expect(found(page, 'Songs')).toHaveText('5');
  await expect(found(page, 'Genres')).toHaveText('5');
  await expect(found(page, 'Minutes')).toHaveText('41250');

  // The card about another listener is refused and none of its text is kept.
  await expect(page.locator('.outcome--ignored')).toHaveCount(1);
  await expect(page.locator('.outcome--failed')).toHaveCount(1);
  await expect(page.locator('body')).not.toContainText('Someone Private');
  await expect(page.locator('body')).not.toContainText('Hidden Artist');
  await expect(page.locator('body')).not.toContainText('Example City');

  // Nothing is applied until the user says so, and every line stays editable.
  await page.getByRole('button', { name: 'Use these and review' }).click();
  for (let i = 0; i < 5; i += 1) {
    await expect(page.getByLabel(`Artist ${i + 1}`, { exact: true })).toHaveValue(ARTISTS[i]!);
    await expect(page.getByLabel(`Song ${i + 1} title`)).toHaveValue(SONGS[i]![0]);
    await expect(page.getByLabel(`Song ${i + 1} artist`)).toHaveValue(SONGS[i]![1]);
  }
  await expect(page.getByLabel('Genre 1', { exact: true })).toHaveValue('Dream Pop');
  await expect(page.getByLabel(/Minutes listened/)).toHaveValue('41250');
  await page.getByLabel('Artist 1', { exact: true }).fill('Corrected Name');
  await page.getByRole('button', { name: 'Save and start searching' }).click();
  await expect(page.getByRole('heading', { name: 'Your search is active.' })).toBeVisible();

  expect(external, 'the reader must not contact any other server').toEqual([]);
});

test('cropped, low-resolution and sideways cards are still read', async ({ page }) => {
  await openImport(page);
  await read(page, ['top-artists-cropped.png']);
  await expect(found(page, 'Artists')).toHaveText('5');
  await read(page, ['top-artists-lowres.png']);
  await expect(found(page, 'Artists')).toHaveText('5');
  await read(page, ['top-songs-rotated.png']);
  await expect(found(page, 'Songs')).toHaveText('5');
  await page.getByRole('button', { name: 'Use these and review' }).click();
  await expect(page.getByLabel('Song 1 title')).toHaveValue('Paper Lanterns');
  await expect(page.getByLabel('Song 1 artist')).toHaveValue('Marlow Vane');
});

test('minutes in other number formats; summary alone asks for song artists', async ({ page }) => {
  await openImport(page);
  await read(page, ['minutes-dot.png']);
  await expect(found(page, 'Minutes')).toHaveText('41250');
  await read(page, ['minutes-space.png']);
  await expect(found(page, 'Minutes')).toHaveText('41250');
  await read(page, ['summary.png']);
  await expect(found(page, 'Artists')).toHaveText('5');
  await expect(page.getByText('5 songs have no artist yet.')).toBeVisible();
});

test('unsupported files and unreadable images fail safely with a way forward', async ({ page }) => {
  await openImport(page);
  await read(page, ['unsupported.gif', 'no-text.png']);
  await expect(page.getByText('Not a PNG, JPEG or WebP image.')).toBeVisible();
  await expect(page.getByText('Nothing usable was found.')).toBeVisible();
  // Manual entry is still right there.
  await expect(page.getByLabel('Artist 1', { exact: true })).toBeEditable();
});
