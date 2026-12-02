/**
 * Turns recognised words from one screenshot into structured, ranked entries.
 * Pure functions, no DOM: unit-tested with synthetic word layouts.
 *
 * Layout knowledge comes from the founder's own 2026 exports (inspected locally)
 * and is kept structural where possible so that label language matters less.
 */
import { compareKey } from '../normalize';
import type { CardKind, OcrPage, OcrWord, ParsedCard } from './types';

interface Segment {
  /** Leading rank number when the line starts with one. */
  rank: number | null;
  /** Text without the rank. */
  text: string;
  words: OcrWord[];
  x0: number;
  x1: number;
  cy: number;
  height: number;
  confidence: number;
}

interface Row {
  cy: number;
  segments: Segment[];
}

const ARABIC_INDIC = /[٠-٩۰-۹]/g;

function toAsciiDigits(text: string): string {
  return text.replace(ARABIC_INDIC, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

function hasLetters(text: string): boolean {
  return /\p{L}/u.test(text);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

const RANK = /^[#(]?(\d{1,2})[.):]?$/;

function rankOf(word: OcrWord | undefined): number | null {
  if (!word) return null;
  const match = RANK.exec(word.text.replace(/^[|lI]$/, '1'));
  if (!match) return null;
  const rank = Number(match[1]);
  return rank >= 1 && rank <= 20 ? rank : null;
}

function makeSegment(all: OcrWord[], rank: number | null = null): Segment {
  let words = all;
  if (rank === null && all.length > 1) {
    rank = rankOf(all[0]);
    if (rank !== null) words = all.slice(1);
  }
  return {
    rank,
    text: words.map((w) => w.text).join(' '),
    words,
    x0: Math.min(...words.map((w) => w.x0)),
    x1: Math.max(...words.map((w) => w.x1)),
    cy: words.reduce((sum, w) => sum + (w.y0 + w.y1) / 2, 0) / words.length,
    height: median(words.map((w) => w.y1 - w.y0)),
    confidence: words.reduce((sum, w) => sum + w.confidence, 0) / words.length,
  };
}

/** Group words into rows by vertical centre, then into segments split at wide gaps. */
export function buildRows(page: OcrPage): Row[] {
  const words = page.words
    .map((w) => ({ ...w, text: toAsciiDigits(w.text) }))
    .filter((w) => w.y1 > w.y0 && w.x1 > w.x0)
    // Cover art and artwork produce short low-confidence fragments: drop them.
    .filter((w) => !(w.confidence < 40 && (!hasLetters(w.text) || w.text.length <= 3)))
    // Stray one or two character symbols are never part of an entry.
    .filter((w) => !(w.text.length <= 2 && !/[\p{L}\p{N}!?]/u.test(w.text)))
    .sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);

  const groups: { cy: number; h: number; words: OcrWord[] }[] = [];
  for (const word of words) {
    const cy = (word.y0 + word.y1) / 2;
    const h = word.y1 - word.y0;
    const group = groups.find(
      (g) => Math.abs(g.cy - cy) < Math.max(0.004, Math.min(h, g.h) * 0.4),
    );
    if (group) {
      group.words.push(word);
      group.h = Math.min(group.h, h);
      group.cy = group.words.reduce((s, w) => s + (w.y0 + w.y1) / 2, 0) / group.words.length;
    } else {
      groups.push({ cy, h, words: [word] });
    }
  }

  const rows: Row[] = [];
  for (const group of groups) {
    const sorted = group.words.sort((a, b) => a.x0 - b.x0);
    const segments: Segment[] = [];
    let current: OcrWord[] = [];
    for (const word of sorted) {
      const prev = current[current.length - 1];
      if (prev) {
        // Word heights are fractions of image height; convert to width units.
        const h = Math.max(prev.y1 - prev.y0, word.y1 - word.y0) / page.aspect;
        const gap = word.x0 - prev.x1;
        if (gap > Math.max(0.03, h * 1.5)) {
          segments.push(makeSegment(current));
          current = [];
        }
      }
      current.push(word);
    }
    if (current.length) segments.push(makeSegment(current));

    // A rank digit set apart from its entry ("1      Drake") belongs to the next segment.
    const joined: Segment[] = [];
    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i]!;
      const next = segments[i + 1];
      const lone = seg.words.length === 1 ? rankOf(seg.words[0]) : null;
      if (lone !== null && next && next.rank === null && next.x0 - seg.x1 < 0.14) {
        joined.push(makeSegment(next.words, lone));
        i += 1;
      } else {
        joined.push(seg);
      }
    }
    rows.push({ cy: group.cy, segments: joined });
  }
  return rows.sort((a, b) => a.cy - b.cy);
}

/** Header vocabulary. English strings verified on real 2026 exports; others are best-effort. */
const LABELS = {
  third_party: ['audio twin', "how we're connected", 'located close to', 'jumeau audio', 'gemelo de audio'],
  top_artists: ['top artists', 'top artistes', 'top artistas', 'top künstler', 'top artisti', 'artistas principales'],
  top_songs: ['top songs', 'top titres', 'top canciones', 'top músicas', 'top brani', 'canciones principales', 'top tracks'],
  top_genres: ['top genres', 'top géneros', 'top gêneros', 'top generi', 'top genre', 'género principal'],
  minutes: ['minutes listened', "minutes d'écoute", 'minutos escuchados', 'minutos ouvidos', 'gehörte minuten', 'minuti di ascolto'],
  unused: ['top albums', 'top playlists', 'listening age', 'first song', 'sound status', 'listening place', 'time machine', 'top podcasts', 'audiobooks'],
} as const;

/** Letters and digits only, accents and spacing removed, so OCR spacing errors do not matter. */
function squash(text: string): string {
  return compareKey(text).replace(/[^\p{L}\p{N}]/gu, '');
}

function findLabel(rows: Row[], keys: readonly string[]): Segment | null {
  const wanted = keys.map(squash);
  for (const row of rows) {
    for (const segment of row.segments) {
      const s = squash(segment.text);
      if (wanted.some((k) => s.includes(k))) return segment;
    }
    const whole = squash(row.segments.map((s) => s.text).join(' '));
    if (wanted.some((k) => whole.includes(k))) return row.segments[0] ?? null;
  }
  // A heading wrapped over two lines ("My Minutes" / "Listened"). The lower line is
  // returned so that "below the label" still means below the whole heading.
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const upper = rows[i]!;
    const lower = rows[i + 1]!;
    if (lower.cy - upper.cy > 0.1) continue;
    const joined = squash([...upper.segments, ...lower.segments].map((s) => s.text).join(' '));
    if (wanted.some((k) => joined.includes(k))) return lower.segments[0] ?? null;
  }
  return null;
}

interface RankedLine {
  rank: number | null;
  text: string;
  x0: number;
  cy: number;
  height: number;
  confidence: number;
}

function cleanEntry(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/^[|\-–—•·.,:;»«>~*]+\s*/, '')
    .replace(/\s*[|\-–—•·:;»«<~*]+$/, '')
    .trim();
}

function toLine(segment: Segment): RankedLine {
  let rank = segment.rank;
  let text = segment.text;
  if (rank === null) {
    const inline = /^(\d{1,2})[.)]\s*(\S.*)$/.exec(text);
    if (inline && Number(inline[1]) >= 1 && Number(inline[1]) <= 20) {
      rank = Number(inline[1]);
      text = inline[2]!;
    }
  }
  return {
    rank,
    text: cleanEntry(text),
    x0: segment.x0,
    cy: segment.cy,
    height: segment.height,
    confidence: segment.confidence,
  };
}

function plausibleEntry(line: RankedLine): boolean {
  return line.text.length >= 1 && line.text.length <= 120 && /[\p{L}\p{N}!?$]/u.test(line.text);
}

/**
 * Extract one ranked list from lines in reading order. Ranked lines anchor the
 * list; when the anchors share a left edge, unranked lines on that edge are
 * accepted too (rank digits are sometimes missed), and ranks follow the order.
 */
function extractList(lines: RankedLine[]): RankedLine[] {
  const candidates = lines.filter(plausibleEntry);
  const anchors = candidates.filter((l) => l.rank !== null);
  if (anchors.length < 2) return [];

  // Longest run of increasing ranks in top-to-bottom order.
  let best: RankedLine[] = [];
  for (let i = 0; i < anchors.length; i += 1) {
    const run = [anchors[i]!];
    for (let j = i + 1; j < anchors.length; j += 1) {
      const last = run[run.length - 1]!;
      if (anchors[j]!.rank! > last.rank! && anchors[j]!.cy > last.cy) run.push(anchors[j]!);
    }
    if (run.length > best.length) best = run;
  }
  if (best.length < 2) return [];

  const xs = best.map((l) => l.x0);
  const leftAligned = Math.max(...xs) - Math.min(...xs) < 0.025;
  let chosen = best;
  if (leftAligned) {
    const column = median(xs);
    const h = median(best.map((l) => l.height));
    const top = best[0]!.cy;
    const spacing = median(best.slice(1).map((l, i) => l.cy - best[i]!.cy));
    const bottom = best[best.length - 1]!.cy + spacing * 6;
    const extra = candidates.filter(
      (l) =>
        l.rank === null &&
        Math.abs(l.x0 - column) < 0.02 &&
        l.height > h * 0.6 &&
        l.height < h * 1.6 &&
        l.cy > top &&
        l.cy < bottom &&
        hasLetters(l.text),
    );
    chosen = [...best, ...extra].sort((a, b) => a.cy - b.cy);
  }
  const firstRank = chosen[0]!.rank ?? 1;
  return chosen.map((line, index) => ({ ...line, rank: firstRank + index }));
}

/** Parse "33,848", "33.848", "33 848", "33’848" style counts. */
export function parseCount(text: string): number | null {
  const t = toAsciiDigits(text).trim();
  if (!/^\d{1,3}([\s.,\u2019'\u00a0\u202f]\d{3})*$|^\d{1,7}$/.test(t)) return null;
  const n = Number(t.replace(/\D/g, ''));
  return Number.isFinite(n) && n > 0 && n <= 600_000 ? n : null;
}

function meanConfidence(lines: { confidence: number }[]): number {
  if (!lines.length) return 0;
  return Math.round(lines.reduce((s, l) => s + l.confidence, 0) / lines.length);
}

function emptyCard(kind: CardKind, label: string): ParsedCard {
  return {
    kind,
    label,
    artists: [],
    tracks: [],
    genres: [],
    minutes: null,
    looseList: [],
    confidence: 0,
    notes: [],
  };
}

function belowLabel(rows: Row[], label: Segment, maxDy = 0.09): Segment | null {
  let best: Segment | null = null;
  for (const row of rows) {
    if (row.cy <= label.cy + 0.01 || row.cy > label.cy + maxDy) continue;
    for (const segment of row.segments) {
      const overlaps = segment.x0 < label.x1 + 0.05 && segment.x1 > label.x0 - 0.05;
      if (overlaps && (!best || segment.height > best.height)) best = segment;
    }
  }
  return best;
}

const isFooter = (text: string) => /spotify\.com|\.com\/wrapped/i.test(text);

function parseSummary(rows: Row[], artistLabel: Segment, songLabel: Segment): ParsedCard {
  const card = emptyCard('summary', 'Summary');
  const split = Math.max(0.3, songLabel.x0 - 0.04);
  const startY = Math.min(artistLabel.cy, songLabel.cy);
  const left: RankedLine[] = [];
  const right: RankedLine[] = [];
  for (const row of rows) {
    if (row.cy <= startY + 0.005) continue;
    for (const segment of row.segments) {
      (segment.x0 < split ? left : right).push(toLine(segment));
    }
  }
  const artists = extractList(left);
  const tracks = extractList(right);
  card.artists = artists.map((l) => ({ rank: l.rank!, name: l.text }));
  card.tracks = tracks.map((l) => ({ rank: l.rank!, title: l.text, artist: '' }));

  const minutesLabel = findLabel(rows, LABELS.minutes);
  if (minutesLabel) {
    const value = belowLabel(rows, minutesLabel);
    card.minutes = value ? parseCount(value.text) : null;
  }
  const genreLabel = findLabel(rows, LABELS.top_genres);
  if (genreLabel) {
    const value = belowLabel(rows, genreLabel);
    if (value && hasLetters(value.text)) card.genres = [{ rank: 1, name: cleanEntry(value.text) }];
  }
  if (card.tracks.length) {
    card.notes.push(
      'This card lists song titles without artists. Add the artist for each song, or include your Top Songs card.',
    );
  }
  card.confidence = meanConfidence([...artists, ...tracks]);
  return card;
}

/** Top songs card: title with the artist line directly beneath, both on the same left edge. */
function parseSongPairs(rows: Row[], headerY: number): { title: Segment; artist: Segment }[] {
  const segments = rows
    .filter((r) => r.cy > headerY + 0.01)
    .flatMap((r) => r.segments)
    .filter((s) => hasLetters(s.text) && !isFooter(s.text));
  const pairs: { title: Segment; artist: Segment }[] = [];
  for (const title of segments) {
    const artist = segments
      .filter(
        (s) =>
          s !== title &&
          Math.abs(s.x0 - title.x0) < 0.02 &&
          s.cy - title.cy > title.height * 0.7 &&
          s.cy - title.cy < Math.max(0.045, title.height * 2.6),
      )
      .sort((a, b) => a.cy - b.cy)[0];
    if (artist) pairs.push({ title, artist });
  }
  // A line can only belong to one pair: prefer it as the artist of the pair above.
  const usedAsArtist = new Set(pairs.map((p) => p.artist));
  let filtered = pairs.filter((p) => !usedAsArtist.has(p.title));
  // Text inside cover art sits left of the real entry on the same band: keep the rightmost.
  filtered = filtered.filter(
    (p) =>
      !filtered.some(
        (q) => q !== p && q.title.x0 > p.title.x0 + 0.03 && Math.abs(q.title.cy - p.title.cy) < 0.05,
      ),
  );
  return filtered.sort((a, b) => a.title.cy - b.title.cy);
}

/**
 * Fallback for a labelled card whose rank digits were not recognised at all
 * (large standalone numerals are the characters OCR misses most often): take
 * the lines under the heading that share a left edge and a text size, in order.
 */
function columnList(lines: RankedLine[]): RankedLine[] {
  const candidates = lines.filter((l) => plausibleEntry(l) && hasLetters(l.text));
  let best: RankedLine[] = [];
  for (const seed of candidates) {
    const group = candidates.filter(
      (l) => Math.abs(l.x0 - seed.x0) < 0.02 && l.height > seed.height * 0.6 && l.height < seed.height * 1.6,
    );
    if (group.length > best.length) best = group;
  }
  if (best.length < 3) return [];
  best = [...best].sort((a, b) => a.cy - b.cy);
  // Stop at a gap much larger than the usual line spacing (a footer or another block).
  const gaps = best.slice(1).map((l, i) => l.cy - best[i]!.cy);
  const usual = median(gaps);
  const end = gaps.findIndex((g) => g > usual * 2.2);
  const kept = end === -1 ? best : best.slice(0, end + 1);
  if (kept.length < 3) return [];
  return kept.slice(0, 20).map((line, index) => ({ ...line, rank: index + 1 }));
}

function listBelow(rows: Row[], headerY: number): RankedLine[] {
  const lines = rows
    .filter((r) => r.cy > headerY + 0.005)
    .flatMap((r) => r.segments)
    .filter((s) => !isFooter(s.text))
    .map(toLine);
  const ranked = extractList(lines);
  return ranked.length ? ranked : columnList(lines);
}

/** Parse one recognised screenshot. Never throws; unknown input yields kind "unknown". */
export function parseCard(page: OcrPage): ParsedCard {
  const rows = buildRows(page).filter((row) => !row.segments.every((s) => isFooter(s.text)));
  if (rows.length === 0) return emptyCard('unknown', 'Unreadable image');

  if (findLabel(rows, LABELS.third_party)) {
    const card = emptyCard('third_party', 'Card about another listener');
    card.notes.push('This card describes someone else, so nothing on it is read or kept.');
    return card;
  }

  const artistLabel = findLabel(rows, LABELS.top_artists);
  const songLabel = findLabel(rows, LABELS.top_songs);

  if (artistLabel && songLabel) return parseSummary(rows, artistLabel, songLabel);

  if (findLabel(rows, LABELS.unused) && !artistLabel && !songLabel) {
    const card = emptyCard('unused', 'Card not needed');
    card.notes.push('This card is not used for matching.');
    return card;
  }

  if (songLabel) {
    const card = emptyCard('top_songs', 'Top songs');
    const pairs = parseSongPairs(rows, songLabel.cy);
    if (pairs.length >= 2) {
      card.tracks = pairs.map((p, i) => ({
        rank: i + 1,
        title: cleanEntry(p.title.text),
        artist: cleanEntry(p.artist.text),
      }));
      card.confidence = meanConfidence(pairs.flatMap((p) => [p.title, p.artist]));
      return card;
    }
    const list = listBelow(rows, songLabel.cy);
    card.tracks = list.map((l) => ({ rank: l.rank!, title: l.text, artist: '' }));
    card.confidence = meanConfidence(list);
    if (card.tracks.length) card.notes.push('Artists could not be read for these songs. Please add them.');
    return card;
  }

  if (artistLabel) {
    const card = emptyCard('top_artists', 'Top artists');
    const list = listBelow(rows, artistLabel.cy);
    card.artists = list.map((l) => ({ rank: l.rank!, name: l.text }));
    card.confidence = meanConfidence(list);
    return card;
  }

  const genreLabel = findLabel(rows, LABELS.top_genres);
  if (genreLabel) {
    const card = emptyCard('top_genres', 'Top genres');
    const list = listBelow(rows, genreLabel.cy);
    card.genres = list.map((l) => ({ rank: l.rank!, name: l.text }));
    card.confidence = meanConfidence(list);
    return card;
  }

  const minutesLabel = findLabel(rows, LABELS.minutes);
  if (minutesLabel) {
    const card = emptyCard('minutes', 'Minutes listened');
    const numbers = rows
      .flatMap((r) => r.segments)
      .filter((s) => s.cy > minutesLabel.cy)
      .map((s) => ({ s, n: parseCount(s.rank !== null ? `${s.rank} ${s.text}` : s.text) }))
      .filter((x) => x.n !== null)
      .sort((a, b) => b.s.height - a.s.height);
    card.minutes = numbers[0]?.n ?? null;
    card.confidence = Math.round(numbers[0]?.s.confidence ?? 0);
    return card;
  }

  // No known label (other language, cropped header): fall back to structure.
  const all = rows
    .flatMap((r) => r.segments)
    .filter((s) => !isFooter(s.text))
    .map(toLine);
  const left = extractList(all.filter((l) => l.x0 < 0.45));
  const right = extractList(all.filter((l) => l.x0 >= 0.45));
  const sameBand =
    left.length >= 3 && right.length >= 3 && Math.abs(left[0]!.cy - right[0]!.cy) < 0.02;
  if (sameBand) {
    const card = emptyCard('summary', 'Summary');
    card.artists = left.map((l) => ({ rank: l.rank!, name: l.text }));
    card.tracks = right.map((l) => ({ rank: l.rank!, title: l.text, artist: '' }));
    card.confidence = meanConfidence([...left, ...right]);
    card.notes.push(
      'Labels were not recognised, so the left list was read as artists and the right list as songs. Please check.',
    );
    return card;
  }
  const list = extractList(all);
  if (list.length >= 3) {
    const card = emptyCard('unknown_list', 'Ranked list');
    card.looseList = list.map((l) => l.text);
    card.confidence = meanConfidence(list);
    card.notes.push('We found a ranked list but could not tell what it is. Choose what it contains.');
    return card;
  }
  return emptyCard('unknown', 'Not recognised');
}
