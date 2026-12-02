import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareProfiles } from '../../src/lib/matching';
import { compareKey, normalizeText, primaryArtist, stripFeaturing, trackKey } from '../../src/lib/normalize';
import { fixtureUrl, loadProfiles, readJson } from './helpers';

/**
 * The generated files are the contract for the SQL implementation.
 * Regenerate with: UPDATE_FIXTURES=1 npm test
 */
const update = process.env.UPDATE_FIXTURES === '1';

function check(name: string, actual: unknown) {
  const url = fixtureUrl(name);
  const text = `${JSON.stringify(actual, null, 2)}\n`;
  if (update || !existsSync(url)) writeFileSync(url, text);
  expect(JSON.parse(readFileSync(url, 'utf8'))).toEqual(JSON.parse(text));
}

describe('parity fixtures', () => {
  it('normalisation fixture is current', () => {
    const inputs = readJson<{
      normalizeText: string[];
      stripFeaturing: string[];
      primaryArtist: string[];
      trackKey: [string, string][];
    }>('normalize.inputs.json');
    check('normalize.json', {
      normalizeText: inputs.normalizeText.map((input) => ({ input, expected: normalizeText(input) })),
      compareKey: inputs.normalizeText.map((input) => ({ input, expected: compareKey(input) })),
      stripFeaturing: inputs.stripFeaturing.map((input) => ({
        input,
        expected: stripFeaturing(input),
      })),
      primaryArtist: inputs.primaryArtist.map((input) => ({ input, expected: primaryArtist(input) })),
      trackKey: inputs.trackKey.map(([title, artist]) => ({
        title,
        artist,
        expected: trackKey(title, artist),
      })),
    });
  });

  it('matching fixture is current', () => {
    const { pairs, get } = loadProfiles();
    check(
      'matching.json',
      pairs.map(([a, b]) => ({ a, b, expected: compareProfiles(get(a), get(b)) })),
    );
  });
});
