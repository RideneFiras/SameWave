import { describe, expect, it } from 'vitest';
import { mergeCards } from '../../src/lib/import/merge';
import { parseCard, parseCount } from '../../src/lib/import/parse';
import type { OcrPage, OcrWord } from '../../src/lib/import/types';

/** Lay out a line of text as word boxes, the way the recogniser reports them. */
function line(text: string, x: number, y: number, height = 0.03): OcrWord[] {
  const words: OcrWord[] = [];
  let cursor = x;
  for (const word of text.split(' ')) {
    const width = word.length * height * 0.33;
    words.push({ text: word, confidence: 95, x0: cursor, y0: y, x1: cursor + width, y1: y + height });
    cursor += width + height * 0.3;
  }
  return words;
}
const pageOf = (...lines: OcrWord[][]): OcrPage => ({ aspect: 900 / 1600, words: lines.flat() });

const ARTISTS = ['Marlow Vane', 'The Quiet Arcade', 'Sable Orchard', 'Neon Heron', 'Petra Corvin'];

describe('parseCount', () => {
  it.each([
    ['41,250', 41250],
    ['41.250', 41250],
    ['41 250', 41250],
    ['41 250', 41250],
    ['41 250', 41250],
    ['41’250', 41250],
    ['980', 980],
    ['٤١٢٥٠', 41250],
  ])('reads %s', (text, expected) => {
    expect(parseCount(text)).toBe(expected);
  });
  it.each(['', 'abc', '12:30', '1,2', '9999999', '0'])('rejects %j', (text) => {
    expect(parseCount(text)).toBeNull();
  });
});

describe('parseCard', () => {
  it('reads a ranked artist card', () => {
    const card = parseCard(
      pageOf(line('My Top Artists', 0.09, 0.09, 0.05), ...ARTISTS.map((a, i) => line(`${i + 1} ${a}`, 0.09, 0.2 + i * 0.08))),
    );
    expect(card.kind).toBe('top_artists');
    expect(card.artists.map((a) => a.name)).toEqual(ARTISTS);
    expect(card.artists.map((a) => a.rank)).toEqual([1, 2, 3, 4, 5]);
  });

  it('keeps card order when the rank digits were not recognised', () => {
    const card = parseCard(
      pageOf(
        line('My Top Artists', 0.09, 0.09, 0.05),
        ...ARTISTS.map((a, i) => line(a, 0.19, 0.2 + i * 0.08)),
        line('SYNTHETIC TEST CARD', 0.09, 0.94, 0.012),
      ),
    );
    expect(card.artists.map((a) => a.name)).toEqual(ARTISTS);
  });

  it('finds a heading wrapped over two lines', () => {
    const card = parseCard(
      pageOf(line('My Minutes', 0.09, 0.09, 0.05), line('Listened', 0.09, 0.16, 0.05), line('41,250', 0.09, 0.3, 0.09)),
    );
    expect(card.kind).toBe('minutes');
    expect(card.minutes).toBe(41250);
  });

  it('reads both columns of a summary card and leaves song artists blank', () => {
    const songs = ['Paper Lanterns', 'Glasshouse', 'Northbound', 'Static Bloom', 'Slow Tide'];
    const card = parseCard(
      pageOf(
        line('Top Artists', 0.09, 0.2, 0.02),
        line('Top Songs', 0.53, 0.2, 0.02),
        ...ARTISTS.map((a, i) => line(`${i + 1} ${a}`, 0.09, 0.25 + i * 0.04, 0.02)),
        ...songs.map((t, i) => line(`${i + 1} ${t}`, 0.53, 0.25 + i * 0.04, 0.02)),
      ),
    );
    expect(card.kind).toBe('summary');
    expect(card.artists.map((a) => a.name)).toEqual(ARTISTS);
    expect(card.tracks.map((t) => t.title)).toEqual(songs);
    expect(card.tracks.every((t) => t.artist === '')).toBe(true);
  });

  it('refuses a card about another listener and keeps none of its text', () => {
    const card = parseCard(
      pageOf(
        line('My Audio Twin', 0.09, 0.09, 0.05),
        line('Someone Private', 0.09, 0.2),
        ...['Hidden One', 'Hidden Two', 'Hidden Three'].map((a, i) => line(`${i + 1} ${a}`, 0.09, 0.3 + i * 0.08)),
      ),
    );
    expect(card.kind).toBe('third_party');
    expect(JSON.stringify(card)).not.toMatch(/Private|Hidden/);
  });

  it('marks cards it does not use and never throws on noise', () => {
    expect(parseCard(pageOf(line('My Top Albums', 0.09, 0.09, 0.05), line('1 Some Album', 0.09, 0.2))).kind).toBe('unused');
    expect(parseCard({ aspect: 1, words: [] }).kind).toBe('unknown');
    expect(parseCard(pageOf(line('~ | ..', 0.4, 0.4))).kind).toBe('unknown');
  });
});

describe('mergeCards', () => {
  const artistCard = (names: string[]) =>
    parseCard(pageOf(line('My Top Artists', 0.09, 0.09, 0.05), ...names.map((a, i) => line(`${i + 1} ${a}`, 0.09, 0.2 + i * 0.08))));

  it('merges a duplicate upload without repeating entries', () => {
    const draft = mergeCards([artistCard(ARTISTS), artistCard(ARTISTS)]);
    expect(draft.artists.map((a) => a.name)).toEqual(ARTISTS);
    expect(draft.conflicts).toEqual([]);
  });

  it('treats spacing differences from the recogniser as the same entry', () => {
    const spaced = ['MarlowVane', ...ARTISTS.slice(1)];
    const draft = mergeCards([artistCard(ARTISTS), artistCard(spaced)]);
    expect(draft.artists).toHaveLength(5);
    expect(draft.artists[0]!.name).toBe('Marlow Vane');
  });

  it('returns an empty draft for no cards', () => {
    const draft = mergeCards([]);
    expect(draft.artists).toEqual([]);
    expect(draft.minutes).toBeNull();
  });
});
