// Copies the OCR worker, WebAssembly core and English language data into public/ocr
// so the browser never contacts a third-party CDN. Runs on postinstall and before build.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'ocr');
const nm = join(root, 'node_modules');

if (!existsSync(join(nm, 'tesseract.js'))) {
  console.warn('copy-ocr-assets: tesseract.js not installed yet, skipping');
  process.exit(0);
}

mkdirSync(join(out, 'core'), { recursive: true });
mkdirSync(join(out, 'lang'), { recursive: true });

cpSync(join(nm, 'tesseract.js', 'dist', 'worker.min.js'), join(out, 'worker.min.js'));
for (const file of readdirSync(join(nm, 'tesseract.js-core'))) {
  // LSTM-only builds are enough for the engine mode we use.
  if (/^tesseract-core(-relaxedsimd|-simd)?-lstm\.(wasm\.js|wasm|js)$/.test(file)) {
    cpSync(join(nm, 'tesseract.js-core', file), join(out, 'core', file));
  }
}
cpSync(
  join(nm, '@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'),
  join(out, 'lang', 'eng.traineddata.gz'),
);
writeFileSync(
  join(out, 'NOTICE.txt'),
  'OCR assets copied from the npm packages tesseract.js, tesseract.js-core and @tesseract.js-data/eng (Apache-2.0).\n',
);
console.log('copy-ocr-assets: public/ocr ready');
