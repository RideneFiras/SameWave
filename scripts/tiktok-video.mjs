// Local-only real-app capture. Usage: node scripts/tiktok-video.mjs [local URL]
// Does not read environment files or start a Vite server.
import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const base = process.argv[2] ?? 'http://127.0.0.1:5273';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Local URL required');
const out = resolve('marketing/tiktok');
await mkdir(out, { recursive: true });
const artists = ['Marlow Vane', 'The Quiet Arcade', 'Sable Orchard', 'Neon Heron', 'Ilse Corvin'];
const songs = ['Paper Lanterns', 'Glasshouse', 'Northbound', 'Static Bloom', 'Slow Tide'];
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 360, height: 640 }, deviceScaleFactor: 3,
  recordVideo: { dir: out, size: { width: 1080, height: 1920 } },
  reducedMotion: 'no-preference', bypassCSP: true,
});
// Refuse outbound network requests, including analytics, fonts and APIs.
await context.route('**/*', (route) => {
  const url = new URL(route.request().url());
  return ['127.0.0.1', 'localhost'].includes(url.hostname) ? route.continue() : route.abort();
});
const clockStart = performance.now();
const page = await context.newPage();
const video = page.video();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const now = () => (performance.now() - clockStart) / 1000;
const shots = [];
let syncEnd = 0;
const css = `
  .demo-ribbon,.demo-panel { display:none!important; }
  body { padding-top:96px!important; }
  #tiktok-caption { position:fixed; inset:0 0 auto; margin:0; width:100%; height:96px;
    box-sizing:border-box; border:0; padding:16px 22px; display:flex; align-items:center;
    justify-content:center; background:#000; color:#fff; text-align:center;
    font:900 25px/1.12 Satoshi,Arial,sans-serif; letter-spacing:-.5px;
    pointer-events:none; z-index:2147483647; }
  .reveal { top:96px!important; height:calc(100dvh - 96px)!important;
    max-height:calc(100dvh - 96px)!important; }
  #tiktok-end { position:fixed; inset:0; z-index:2147483647; background:#000; color:#fff;
    display:flex; flex-direction:column; align-items:center; justify-content:center;
    padding:24px; text-align:center; font-family:Satoshi,Arial,sans-serif; }
  #tiktok-end strong { font-size:28px; font-weight:900; letter-spacing:-1px; }
  #tiktok-end p { font-size:23px; font-weight:700; margin-top:24px; }
  #tiktok-end small { position:absolute; bottom:60px; font-size:14px; color:#b3b3b3; }
`;
async function caption(text) {
  await page.evaluate((value) => {
    let bar = document.getElementById('tiktok-caption');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'tiktok-caption';
      bar.setAttribute('popover', 'manual'); document.body.append(bar); bar.showPopover();
      new MutationObserver(() => {
        // Keep captions above the native reveal dialog's top layer.
        if (document.querySelector('dialog[open]') && bar.matches(':popover-open')) {
          bar.hidePopover(); bar.showPopover();
        }
      }).observe(document.getElementById('root'), { childList: true, subtree: true });
    }
    bar.textContent = value;
  }, text);
}
async function hold(name, seconds) {
  const start = now(); await page.waitForTimeout(seconds * 1000);
  shots.push({ name, start, duration: seconds });
}
async function scrollTo(locator, offset = 112) {
  await locator.evaluate((el, top) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - top, behavior: 'instant' }), offset);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForTimeout(180);
}

try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: css });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.demo-ribbon')).toHaveCount(1);
  // A discarded colour slate aligns wall-clock cuts to Chromium's recorded frames.
  await page.evaluate(() => {
    const slate = document.createElement('div'); slate.id = 'tiktok-sync';
    slate.style.cssText = 'position:fixed;inset:0;background:#ff00ff;z-index:2147483647';
    document.body.append(slate);
  });
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('tiktok-sync').remove());
  syncEnd = now();
  await caption("Didn't find your Audio Twin?");
  await page.evaluate(() => window.scrollTo(0, 0));
  await hold('landing', 3);

  await caption('Add your top 5 from Wrapped');
  const tapStart = now();
  await page.getByRole('link', { name: 'Find my music twin', exact: true }).first().click();
  shots.push({ name: 'tap-find-my-music-twin', start: tapStart, duration: 0.2 });
  await page.getByLabel('Email address').fill('listener@example.test');
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await page.getByLabel('Six-digit code').fill('123456');
  await page.locator('.notice').filter({ hasText: /^Demo:/ }).evaluateAll((elements) => {
    for (const el of elements) el.style.display = 'none';
  });
  await scrollTo(page.getByRole('heading', { name: 'Check your inbox.' }));
  await hold('quick-sign-in', 0.6);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByLabel('Nickname').fill('halflight');
  await page.getByLabel('I am 18 or older.').check();
  await page.getByLabel('Include my list in matching.').check();
  await page.getByRole('button', { name: 'Continue to your music' }).click();
  // Keep genuine tap/sign-in glimpses and omit the rest of the setup time.
  for (let i = 0; i < 5; i++) {
    await page.getByLabel(`Artist ${i + 1}`, { exact: true }).fill(artists[i]);
    await page.getByLabel(`Song ${i + 1} title`).fill(songs[i]);
    await page.getByLabel(`Song ${i + 1} artist`).fill(artists[i]);
  }
  for (const [i, genre] of ['Dream Pop', 'Indie Folk', 'Ambient'].entries()) {
    await page.getByLabel(`Genre ${i + 1}`, { exact: true }).fill(genre);
  }
  await scrollTo(page.locator('.ranklist').first());
  const listStart = now();
  await page.waitForTimeout(1500);
  await scrollTo(page.getByLabel('Artist 4', { exact: true }), 270);
  await page.waitForTimeout(1700);
  shots.push({ name: 'filled-top-five', start: listStart, duration: 3.2 });

  await page.getByRole('button', { name: 'Save and start searching' }).click();
  await expect(page.getByRole('heading', { name: 'Your search is active.' })).toBeVisible();
  await caption('Samewave compares you with everyone');
  await scrollTo(page.getByRole('heading', { name: 'Your search is active.' }));
  await hold('searching', 3);
  await page.getByRole('button', { name: 'A close listener joins', includeHidden: true }).evaluate((el) => el.click());
  await expect(page.locator('.signal-card').first()).toBeVisible();
  await caption('Anyone with your taste, not just one twin');
  const revealStart = now();
  await page.locator('.signal-card').first().click();
  await expect(page.getByRole('dialog', { name: 'Your music match reveal' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Your music match reveal' }).waitFor({ state: 'detached' });
  const remaining = 5 - (now() - revealStart);
  if (remaining > 0) await page.waitForTimeout(remaining * 1000);
  shots.push({ name: 'full-unskipped-reveal', start: revealStart, duration: 5 });

  await caption('Names stay hidden until you both say yes');
  await scrollTo(page.getByRole('heading', { name: 'What you have in common' }));
  await hold('shared-music', 1.7);
  await page.getByRole('link', { name: 'Share my match', exact: true }).click();
  const canvas = page.getByTestId('match-story-preview');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await scrollTo(canvas, 104);
  await hold('share-my-match-preview', 2.3);

  await page.evaluate(() => {
    document.getElementById('tiktok-caption').hidePopover();
    const end = document.createElement('div'); end.id = 'tiktok-end';
    const url = document.createElement('strong'); url.textContent = 'getsamewave.pages.dev';
    const line = document.createElement('p'); line.textContent = 'Free. No Spotify login.';
    const note = document.createElement('small'); note.textContent = 'Example profiles shown';
    end.append(url, line, note); document.body.append(end);
  });
  await hold('end-card', 3);
} finally {
  await context.close(); await browser.close();
}
const rawPath = resolve(out, 'samewave-recording.webm');
await rename(await video.path(), rawPath);
function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.stderr}`);
  return result.stdout;
}
const sync = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', rawPath,
  '-vf', 'fps=25,crop=2:2:0:0,scale=1:1:flags=neighbor,format=rgb24',
  '-f', 'rawvideo', 'pipe:1'], { maxBuffer: 1024 * 1024 });
if (sync.status !== 0) throw new Error('Could not locate sync slate');
let lastMagenta = -1;
for (let i = 0; i < sync.stdout.length; i += 3) {
  if (sync.stdout[i] > 230 && sync.stdout[i + 1] < 30 && sync.stdout[i + 2] > 230) lastMagenta = i / 3;
}
if (lastMagenta < 0) throw new Error('Recording sync slate missing');
const offset = (lastMagenta + 1) / 25 - syncEnd;
const trims = shots.map((shot, i) => `[0:v]trim=start=${Math.max(0, shot.start + offset).toFixed(3)}:duration=${shot.duration},setpts=PTS-STARTPTS,fps=30[v${i}]`);
// Chromium pads a small viewport in recordVideo's larger output. Crop that
// unused area before scaling the genuine 360x640 app capture to full vertical.
const filter = `${trims.join(';')};${shots.map((_, i) => `[v${i}]`).join('')}concat=n=${shots.length}:v=1:a=0,crop=360:640:0:0,scale=1080:1920:flags=lanczos,setsar=1,format=yuv420p[out]`;
const mp4 = resolve(out, 'samewave-tiktok-silent.mp4');
run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', rawPath, '-filter_complex', filter, '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-r', '30', '-t', '22', '-movflags', '+faststart', mp4]);
const info = JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name,width,height,pix_fmt,r_frame_rate', '-of', 'json', mp4]));
for (const [name, time] of [['01-landing', 1.5], ['02-match-reveal', 12.5], ['03-story-preview', 17.5], ['04-top-artists', 5.2], ['05-searching', 8.5], ['06-end-card', 20.5]]) {
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(time), '-i', mp4, '-frames:v', '1', resolve(out, `${name}.png`)]);
}
await writeFile(resolve(out, 'capture-report.json'), JSON.stringify({ source: base, shots, offset, info, pageErrors: errors }, null, 2));
console.log(JSON.stringify({ output: mp4, info, pageErrors: errors }, null, 2));
if (errors.length) process.exitCode = 1;
