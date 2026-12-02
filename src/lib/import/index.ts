import { mergeCards, type ImportDraft } from './merge';
import { IMPORT_LIMITS, recognise, validateFile, type Rotation } from './ocr';
import { parseCard } from './parse';
import type { ParsedCard } from './types';

export interface FileOutcome {
  /** Position in the selection; file names are not kept. */
  index: number;
  status: 'read' | 'ignored' | 'failed';
  card: ParsedCard | null;
  message: string;
}

export interface ImportResult {
  outcomes: FileOutcome[];
  draft: ImportDraft;
}

const USEFUL = new Set(['summary', 'top_artists', 'top_songs', 'top_genres', 'minutes', 'unknown_list']);
const RECOGNISED = new Set([...USEFUL, 'third_party', 'unused']);

async function readOne(file: File): Promise<ParsedCard> {
  let best: ParsedCard | null = null;
  // Upright first. Other rotations are only tried when nothing recognisable was found.
  for (const rotation of [0, 90, 270, 180] as Rotation[]) {
    const card = parseCard(await recognise(file, rotation));
    if (RECOGNISED.has(card.kind)) return card;
    best ??= card;
  }
  return best!;
}

/**
 * Read a batch of screenshots on this device. Original files are only held for
 * the duration of this call; nothing is uploaded, stored or logged.
 */
export async function importFiles(
  files: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<ImportResult> {
  const selected = files.slice(0, IMPORT_LIMITS.maxFiles);
  const outcomes: FileOutcome[] = [];
  const cards: ParsedCard[] = [];

  for (let index = 0; index < selected.length; index += 1) {
    const file = selected[index]!;
    onProgress?.(index, selected.length);
    const check = validateFile(file);
    if (check !== 'ok') {
      outcomes.push({
        index,
        status: 'failed',
        card: null,
        message: check === 'type' ? 'Not a PNG, JPEG or WebP image.' : 'Image is larger than 12 MB.',
      });
      continue;
    }
    try {
      const card = await readOne(file);
      if (USEFUL.has(card.kind)) {
        cards.push(card);
        outcomes.push({ index, status: 'read', card, message: card.label });
      } else if (card.kind === 'third_party' || card.kind === 'unused') {
        outcomes.push({ index, status: 'ignored', card, message: card.notes[0] ?? card.label });
      } else {
        outcomes.push({
          index,
          status: 'failed',
          card,
          message: 'We could not find a ranked list on this image. You can type the entries instead.',
        });
      }
    } catch (error) {
      const tooLarge = error instanceof Error && error.message === 'too_large';
      outcomes.push({
        index,
        status: 'failed',
        card: null,
        message: tooLarge ? 'Image dimensions are too large.' : 'This image could not be read.',
      });
    }
  }
  onProgress?.(selected.length, selected.length);
  if (files.length > selected.length) {
    outcomes.push({
      index: selected.length,
      status: 'failed',
      card: null,
      message: `Only the first ${IMPORT_LIMITS.maxFiles} images were read.`,
    });
  }
  return { outcomes, draft: mergeCards(cards) };
}

export { IMPORT_LIMITS } from './ocr';
export { disposeOcr } from './ocr';
export { mergeCards, type ImportDraft } from './merge';
export type { ParsedCard } from './types';
