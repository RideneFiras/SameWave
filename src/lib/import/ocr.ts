/**
 * Local OCR. Everything runs in the browser: the worker, WebAssembly core and
 * language data are served from this site's own /ocr folder, images are drawn
 * to an in-memory canvas and are never uploaded, logged or stored.
 */
import type { OcrPage, OcrWord } from './types';

export const IMPORT_LIMITS = {
  maxFiles: 20,
  maxFileBytes: 12 * 1024 * 1024,
  maxPixels: 40_000_000,
  acceptedTypes: ['image/png', 'image/jpeg', 'image/webp'],
} as const;

const TARGET_LONG_SIDE = 2000;

type TesseractWorker = import('tesseract.js').Worker;
let workerPromise: Promise<TesseractWorker> | null = null;

async function getWorker(): Promise<TesseractWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, PSM } = await import('tesseract.js');
      const base = `${window.location.origin}/ocr`;
      const worker = await createWorker('eng', 1, {
        workerPath: `${base}/worker.min.js`,
        corePath: `${base}/core`,
        langPath: `${base}/lang`,
        gzip: true,
        workerBlobURL: false,
        cacheMethod: 'none',
      });
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SPARSE_TEXT,
        preserve_interword_spaces: '1',
      });
      return worker;
    })();
    workerPromise.catch(() => {
      workerPromise = null;
    });
  }
  return workerPromise;
}

/** Frees the OCR engine and its buffers. Call when the import view closes. */
export async function disposeOcr(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  if (pending) {
    try {
      const worker = await pending;
      await worker.terminate();
    } catch {
      // Nothing to release.
    }
  }
}

export type Rotation = 0 | 90 | 180 | 270;

/**
 * Decode, rotate, scale and convert to high-contrast greyscale.
 * Cards use light text on dark artwork, so the brightest channel is taken and
 * inverted when the image is predominantly dark.
 */
export async function prepareCanvas(file: Blob, rotation: Rotation): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    if (bitmap.width * bitmap.height > IMPORT_LIMITS.maxPixels) {
      throw new Error('too_large');
    }
    const scale = Math.min(3, TARGET_LONG_SIDE / Math.max(bitmap.width, bitmap.height));
    const sw = Math.max(1, Math.round(bitmap.width * scale));
    const sh = Math.max(1, Math.round(bitmap.height * scale));
    const swap = rotation === 90 || rotation === 270;
    const canvas = document.createElement('canvas');
    canvas.width = swap ? sh : sw;
    canvas.height = swap ? sw : sh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('no_canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(bitmap, -sw / 2, -sh / 2, sw, sh);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = image.data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) {
      const v = Math.max(px[i]!, px[i + 1]!, px[i + 2]!);
      px[i] = v;
      sum += v;
    }
    const dark = sum / (px.length / 4) < 140;
    for (let i = 0; i < px.length; i += 4) {
      let v = px[i]!;
      if (dark) v = 255 - v;
      // Gentle contrast curve: push mid-tones (artwork, gradients) towards white.
      v = v < 96 ? v * 0.6 : Math.min(255, 58 + (v - 96) * 1.6);
      px[i] = v;
      px[i + 1] = v;
      px[i + 2] = v;
      px[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  } finally {
    bitmap.close();
  }
}

interface RawWord {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

/** Recognise one image at the given rotation and return words with normalised boxes. */
export async function recognise(file: Blob, rotation: Rotation = 0): Promise<OcrPage> {
  const worker = await getWorker();
  const canvas = await prepareCanvas(file, rotation);
  const { width, height } = canvas;
  try {
    const result = await worker.recognize(canvas, {}, { blocks: true, text: false });
    const words: OcrWord[] = [];
    for (const block of result.data.blocks ?? []) {
      for (const paragraph of block.paragraphs) {
        for (const line of paragraph.lines) {
          for (const word of line.words as RawWord[]) {
            const text = word.text.trim();
            if (!text) continue;
            words.push({
              text,
              confidence: word.confidence,
              x0: word.bbox.x0 / width,
              y0: word.bbox.y0 / height,
              x1: word.bbox.x1 / width,
              y1: word.bbox.y1 / height,
            });
          }
        }
      }
    }
    return { aspect: width / height, words };
  } finally {
    // Release pixel memory immediately.
    canvas.width = 0;
    canvas.height = 0;
  }
}

export function validateFile(file: File): 'ok' | 'type' | 'size' {
  if (!(IMPORT_LIMITS.acceptedTypes as readonly string[]).includes(file.type)) return 'type';
  if (file.size > IMPORT_LIMITS.maxFileBytes) return 'size';
  return 'ok';
}
