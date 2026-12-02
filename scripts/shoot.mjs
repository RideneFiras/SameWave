// Usage: node scripts/shoot.mjs <outDir> <baseUrl> <name=path[@theme]> ...
// Captures each path at 390x844 and 1440x900 (viewport-height screenshots plus a full-page one).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const [outDir, baseUrl, ...targets] = process.argv.slice(2);
if (!outDir || !baseUrl || targets.length === 0) {
  console.error('usage: node scripts/shoot.mjs <outDir> <baseUrl> name=/path ...');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const viewports = [
  { tag: 'mobile', width: 390, height: 844, deviceScaleFactor: 2 },
  { tag: 'desktop', width: 1440, height: 900, deviceScaleFactor: 1 },
];

const browser = await chromium.launch();
for (const vp of viewports) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.deviceScaleFactor,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  for (const target of targets) {
    const [name, path] = target.split('=');
    await page.goto(baseUrl + path, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 1) console.warn(`! horizontal overflow ${overflow}px on ${name} (${vp.tag})`);
    await page.screenshot({ path: join(outDir, `${name}-${vp.tag}.png`) });
    await page.screenshot({ path: join(outDir, `${name}-${vp.tag}-full.png`), fullPage: true });
    console.log(`${name}-${vp.tag}`);
  }
  await context.close();
}
await browser.close();
