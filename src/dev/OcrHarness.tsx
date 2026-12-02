/** Development-only page used by scripts/ocr-eval.mjs to exercise the real import pipeline. */
import { useEffect } from 'react';
import { recognise, type Rotation } from '../lib/import/ocr';

declare global {
  interface Window {
    __ocrWords?: (file: File, rotation?: Rotation) => Promise<unknown>;
    __importFiles?: (files: File[]) => Promise<unknown>;
  }
}

export default function OcrHarness() {
  useEffect(() => {
    window.__ocrWords = (file, rotation = 0) => recognise(file, rotation);
    window.__importFiles = async (files) => {
      const { importFiles } = await import('../lib/import');
      return importFiles(files);
    };
  }, []);
  return (
    <main style={{ padding: 24 }}>
      <h1>OCR harness (development only)</h1>
      <input type="file" id="files" multiple accept="image/*" />
    </main>
  );
}
