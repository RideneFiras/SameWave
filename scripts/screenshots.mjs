// Walks the demo journey and captures every main screen at 390x844 and 1440x900.
// Usage: node scripts/screenshots.mjs [baseUrl] [outDir]
// The app must be running in demo mode (npm run dev:demo).
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://127.0.0.1:5273';
const out = process.argv[3] ?? 'docs/screenshots/final';
const SIZES = [
  ['mobile', { width: 390, height: 844 }],
  ['desktop', { width: 1440, height: 900 }],
];

const ARTISTS = ['Marlow Vane', 'The Quiet Arcade', 'Sable Orchard', 'Neon Heron', 'Ilse Corvin'];
const SONGS = [
  ['Paper Lanterns', 'Marlow Vane'],
  ['Glasshouse', 'The Quiet Arcade'],
  ['Northbound', 'Sable Orchard'],
  ['Static Bloom', 'Neon Heron'],
  ['Slow Tide', 'Ilse Corvin'],
];
const GENRES = ['Dream Pop', 'Indie Folk', 'Ambient'];

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const problems = [];

for (const [label, viewport] of SIZES) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: label === 'mobile' ? 2 : 1,
    // MOBILE_UA lets the phone run behave like a real phone browser (install and notification prompts).
    ...(label === 'mobile' && process.env.MOBILE_UA ? { userAgent: process.env.MOBILE_UA, isMobile: true, hasTouch: true } : {}),
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`${label}: page error ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`${label}: console ${m.text()}`));

  const shot = async (name, full = false) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(350);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    if (overflow) problems.push(`${label}: horizontal overflow on ${name}`);
    const hide = process.env.HIDE_DEMO
      ? await page
          .addStyleTag({ content: '.demo-ribbon,.demo-panel{display:none!important}' })
          .catch(() => null)
      : null;
    await page.screenshot({ path: `${out}/${name}-${label}.png`, fullPage: full });
    if (hide) await hide.evaluate((el) => el.remove());
  };

  await page.goto(base);
  if (!(await page.title()).includes('Samewave')) throw new Error(`${base} is not Samewave`);
  await shot('01-landing');
  await shot('01-landing-full', true);

  await page.getByRole('link', { name: 'Find my music twin' }).first().click();
  await page.getByLabel('Email address').fill('listener@example.test');
  await shot('02-signin');
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await page.getByLabel('Six-digit code').fill('123456');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await page.getByLabel('Nickname').fill('halflight');
  await page.getByLabel('I am 18 or older.').check();
  await page.getByLabel('Include my list in matching.').check();
  await shot('03-onboarding-profile', true);
  await page.getByRole('button', { name: 'Continue to your music' }).click();

  await page.getByLabel('Artist 1', { exact: true }).waitFor();
  await shot('04-music-empty', true);
  for (let i = 0; i < 5; i += 1) {
    await page.getByLabel(`Artist ${i + 1}`, { exact: true }).fill(ARTISTS[i]);
    await page.getByLabel(`Song ${i + 1} title`).fill(SONGS[i][0]);
    await page.getByLabel(`Song ${i + 1} artist`).fill(SONGS[i][1]);
  }
  for (let i = 0; i < 3; i += 1)
    await page.getByLabel(`Genre ${i + 1}`, { exact: true }).fill(GENRES[i]);
  // On an empty onboarding list the reader is already open.
  const openReader = page.getByRole('button', { name: 'Read from screenshots' });
  if (await openReader.isVisible()) await openReader.click();
  await page.getByText('Use your own exports only').waitFor();
  await shot('05-music-import-open', true);
  await page.getByRole('button', { name: 'Close import' }).click();
  await shot('06-music-filled', true);
  await page.getByRole('button', { name: 'Save and start searching' }).click();

  await page.getByRole('heading', { name: 'Your search is active.' }).waitFor();
  await shot('07-waiting-searching');
  await shot('07-waiting-searching-full', true);

  await page.getByRole('button', { name: 'A different listener joins' }).click();
  await page.getByRole('button', { name: 'A similar listener joins' }).click();
  await page.getByRole('button', { name: 'A close listener joins' }).click();
  await page.getByRole('heading', { name: /on your wavelength/ }).waitFor();
  await shot('08-waiting-found');
  await shot('08-waiting-found-full', true);

  await page.locator('.signal-card').first().click();
  await page.locator('.match__score').waitFor();
  const skip = page.getByRole('button', { name: 'Skip', exact: true });
  if (await skip.isVisible()) await skip.click();
  await page.locator('.reveal').waitFor({ state: 'detached' });
  await page.getByRole('heading', { name: 'Ask to connect.' }).waitFor();
  await shot('09-match-new');
  await shot('09-match-new-full', true);

  await page.getByRole('link', { name: 'Share my match', exact: true }).click();
  const story = page.getByTestId('match-story-preview');
  await story.waitFor();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="match-story-preview"]')?.getAttribute('data-ready') ===
      'true',
  );
  await shot('09-match-story', true);
  await story.screenshot({ path: `${out}/09-match-story-preview-${label}.png` });
  // Save the actual 1080x1920 export too, for reviewing the story outside the UI.
  const storyDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download image', exact: true }).click();
  await (await storyDownload).saveAs(`${out}/09-match-story-export-${label}.png`);
  await page.getByRole('link', { name: 'Back to match', exact: true }).click();
  await page.getByRole('heading', { name: 'Ask to connect.' }).waitFor();

  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByRole('heading', { name: 'Request sent.' }).waitFor();
  await shot('10-match-pending', true);
  await page.getByRole('button', { name: 'They accept' }).click();
  await page.getByRole('heading', { name: 'What they share with you' }).waitFor();
  await shot('11-match-connected', true);

  await page.getByRole('button', { name: 'Report' }).click();
  await shot('12-report-dialog');
  await page.getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('link', { name: /Requests/ }).click();
  await page.getByRole('heading', { name: 'Your inbox.' }).waitFor();
  await shot('13-inbox', true);

  await page.goto(`${base}/card`);
  await page.getByRole('heading', { name: "I'm looking for my music twin." }).waitFor();
  await page.waitForTimeout(800);
  await shot('14-card', true);

  await page.goto(`${base}/settings`);
  await page.getByRole('heading', { name: 'Your account.' }).waitFor();
  await shot('15-settings', true);

  await page.goto(`${base}/admin`);
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  await shot('16-admin', true);

  await page.goto(`${base}/privacy`);
  await shot('17-privacy');
  await page.goto(`${base}/nope`);
  await shot('18-not-found');
  await context.close();
}

await browser.close();
if (problems.length) {
  console.log('Problems:\n' + [...new Set(problems)].join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Screenshots written to ${out}`);
}
