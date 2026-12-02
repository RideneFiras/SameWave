/**
 * Text normalisation shared by matching, import and the demo backend.
 * The SQL function app_private.normalize_text must produce identical output;
 * tests/fixtures/normalize.json is the parity fixture for both.
 */

const COMBINING_MARKS = /[̀-ͯ]/g;
const SINGLE_QUOTES = /[‘’‛`´]/g;
const DOUBLE_QUOTES = /[“”‟]/g;
const DASHES = /[‐‑‒–—−]/g;
const WHITESPACE = /\s+/g;

/** Tidy a value for display: trims and collapses whitespace, nothing else. */
export function cleanDisplay(value: string): string {
  return value.normalize('NFC').replace(WHITESPACE, ' ').trim();
}

/**
 * Comparison key: compatibility-decomposed, accents removed, lower-cased,
 * quote and dash variants unified, whitespace collapsed. Punctuation that
 * carries meaning (A$AP, AC/DC, !!!) is preserved.
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .replace(SINGLE_QUOTES, "'")
    .replace(DOUBLE_QUOTES, '"')
    .replace(DASHES, '-')
    .replace(WHITESPACE, ' ')
    .trim();
}

const FEAT_PAREN = /\s*[([]\s*(?:feat\.?|ft\.?|featuring|with)\s[^)\]]*[)\]]?/gi;
const FEAT_TAIL = /\s+(?:feat\.?|ft\.?|featuring)\s.*$/i;

/** Remove "(feat. X)" style credits from a track title. */
export function stripFeaturing(title: string): string {
  return title.replace(FEAT_PAREN, '').replace(FEAT_TAIL, '').trim();
}

/**
 * First credited artist of a credit line such as "Kanye West, Ye, Andre Troutman".
 * Keeps names that legitimately contain a comma followed by "The" (Tyler, The Creator).
 */
export function primaryArtist(credit: string): string {
  const cleaned = cleanDisplay(credit).replace(FEAT_TAIL, '');
  const parts = cleaned.split(/\s*,\s*/);
  if (parts.length > 1 && /^the\s/i.test(parts[1] ?? '')) {
    return `${parts[0]}, ${parts[1]}`;
  }
  return parts[0] ?? '';
}

export const TRACK_KEY_SEPARATOR = '␟';

/**
 * Key used to decide whether two entries are the same thing. Spaces are removed
 * so that spacing differences (screenshot text recognition often reads
 * 'Lil Peep' as 'LilPeep') do not hide a shared artist or song.
 */
export function compareKey(value: string): string {
  return normalizeText(value).replace(/ /g, '');
}

export function artistKey(name: string): string {
  return compareKey(name);
}

export function genreKey(name: string): string {
  return compareKey(name);
}

/** Track key includes the primary artist so equal titles by different artists never collide. */
export function trackKey(title: string, artistCredit: string): string {
  return `${compareKey(stripFeaturing(title))}${TRACK_KEY_SEPARATOR}${compareKey(primaryArtist(artistCredit))}`;
}
