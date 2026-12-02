// Runs the real in-browser import pipeline over a folder of images and writes JSON.
// Usage: node scripts/ocr-eval.mjs <imageDir> <outFile> [--words] [--base http://127.0.0.1:5273]
// Output may contain private text when run on private fixtures: write it outside the repository.
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const [dir, outFile] = args;
const wordsMode = args.includes('--words');
const baseIdx = args.indexOf('--base');
const base = baseIdx > -1 ? args[baseIdx + 1] : 'http://127.0.0.1:5273';
if (!dir || !outFile) {
  console.error('usage: node scripts/ocr-eval.mjs <imageDir> <outFile> [--words]');
  process.exit(1);
}

const files = readdirSync(dir)
  .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
  .sort()
  .map((f) => join(dir, f));

const browser = await chromium.launch();
const page = await browser.newPage();
const external = [];
page.on('request', (req) => {
  const url = req.url();
  if (!url.startsWith(base) && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url);
});
page.on('console', (msg) => {
  if (msg.type() === 'error') console.error('[page]', msg.text());
});
await page.goto(`${base}/dev/ocr`, { waitUntil: 'networkidle' });
await page.setInputFiles('#files', files);

const started = Date.now();
const result = await page.evaluate(async (mode) => {
  const input = document.querySelector('#files');
  const list = Array.from(input.files);
  if (mode) {
    const out = [];
    for (const file of list) out.push({ name: file.name, page: await window.__ocrWords(file) });
    return out;
  }
  return window.__importFiles(list);
}, wordsMode);

writeFileSync(outFile, JSON.stringify(result, null, 2));
console.log(`files: ${files.length}, ms: ${Date.now() - started}, external requests: ${external.length}`);
if (external.length) console.log(external.join('\n'));
await browser.close();
