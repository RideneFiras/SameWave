import { describe, expect, it } from 'vitest';
import {
  compareCategory,
  compareProfiles,
  prepareProfile,
  profileReadiness,
  rankWeight,
  SINGLE_CORE_CAP,
} from '../../src/lib/matching';
import { loadProfiles } from './helpers';

const { get } = loadProfiles();
const score = (a: string, b: string) => compareProfiles(get(a), get(b))?.score ?? null;

describe('normalised preparation', () => {
  it('dedupes by normalised key, first occurrence keeps its rank', () => {
    const prepared = prepareProfile(get('accents'));
    expect(prepared.artists.map((a) => a.display)).toEqual([
      'Vélvet Antenna',
      'Nóra Vale',
      'the paper kites club',
      'DJ Okapi Sun',
      'Marlowe & The Tide',
    ]);
    expect(prepared.genres).toHaveLength(2);
  });

  it('drops tracks without an artist', () => {
    const prepared = prepareProfile({
      artists: [],
      tracks: [
        { title: 'Salt', artist: '' },
        { title: 'Salt', artist: 'Marlowe & The Tide' },
      ],
      genres: [],
      minutes: null,
    });
    expect(prepared.tracks).toHaveLength(1);
  });
});

describe('category similarity', () => {
  const items = (keys: string[]) => keys.map((key) => ({ key, display: key }));

  it('uses 1/log2(rank+1) weights', () => {
    expect(rankWeight(1)).toBe(1);
    expect(rankWeight(3)).toBeCloseTo(0.5, 10);
  });

  it('is 1 for identical lists and 0 for disjoint lists', () => {
    expect(compareCategory(items(['a', 'b', 'c']), items(['a', 'b', 'c']), 3).similarity).toBe(1);
    expect(compareCategory(items(['a', 'b', 'c']), items(['x', 'y', 'z']), 3).similarity).toBe(0);
  });

  it('is symmetric', () => {
    const a = items(['a', 'b', 'c', 'd', 'e']);
    const b = items(['c', 'a', 'x', 'e', 'y']);
    expect(compareCategory(a, b, 3).similarity).toBeCloseTo(
      compareCategory(b, a, 3).similarity!,
      12,
    );
  });

  it('rewards agreement at the top more than at the bottom', () => {
    const base = items(['a', 'b', 'c', 'd', 'e']);
    const topShared = compareCategory(base, items(['a', 'b', 'x', 'y', 'z']), 3).similarity!;
    const bottomShared = compareCategory(base, items(['x', 'y', 'z', 'd', 'e']), 3).similarity!;
    expect(topShared).toBeGreaterThan(bottomShared);
  });

  it('is not comparable below the minimum size', () => {
    expect(compareCategory(items(['a', 'b']), items(['a', 'b', 'c']), 3).similarity).toBeNull();
  });

  it('compares at the shorter list depth so extra detail is not penalised', () => {
    const short = items(['a', 'b', 'c', 'd', 'e']);
    const long = items(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    const result = compareCategory(short, long, 3);
    expect(result.similarity).toBe(1);
    expect(result.depth).toBe(5);
  });
});

describe('pair scoring', () => {
  it('scores identical profiles 100 regardless of case and featuring credits', () => {
    expect(score('base', 'identical')).toBe(100);
  });

  it('treats accents and spacing as the same artist', () => {
    expect(score('base', 'accents')).toBeGreaterThanOrEqual(90);
  });

  it('orders close > similar > weak', () => {
    const close = score('base', 'close')!;
    const similar = score('base', 'similar')!;
    expect(close).toBeGreaterThan(similar);
    expect(similar).toBeGreaterThan(score('base', 'weak') ?? 0);
  });

  it('returns no match for dissimilar listeners', () => {
    expect(score('base', 'dissimilar')).toBeNull();
  });

  it('caps the score when only one core category is comparable', () => {
    const result = compareProfiles(get('base'), get('artistsOnly'));
    expect(result?.score).toBe(SINGLE_CORE_CAP);
    expect(result?.evidence.capped).toBe(true);
    expect(result?.evidence.tracks.similarity).toBeNull();
  });

  it('cannot match when no core category is mutually available', () => {
    expect(score('artistsOnly', 'tracksOnly')).toBeNull();
  });

  it('never scores an incomplete profile', () => {
    expect(score('base', 'incomplete')).toBeNull();
    expect(profileReadiness(get('incomplete')).searchable).toBe(false);
  });

  it('does not treat equal titles by different artists as shared', () => {
    expect(score('base', 'sameTitleOtherArtist')).toBeNull();
  });

  it('is symmetric in score and deterministic', () => {
    expect(score('base', 'close')).toBe(score('close', 'base'));
    expect(score('deep', 'base')).toBe(score('base', 'deep'));
    expect(compareProfiles(get('base'), get('similar'))).toEqual(
      compareProfiles(get('base'), get('similar')),
    );
  });

  it('lists shared items in my rank order with my spelling', () => {
    const result = compareProfiles(get('accents'), get('base'));
    expect(result?.evidence.artists.shared[0]).toBe('Vélvet Antenna');
  });

  it('ignores listening minutes', () => {
    const a = get('base');
    expect(compareProfiles(a, { ...get('close'), minutes: 1 })).toEqual(
      compareProfiles(a, { ...get('close'), minutes: 999999 }),
    );
  });
});
