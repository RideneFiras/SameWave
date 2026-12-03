import { LIMITS, type MatchEvidence, type MusicProfile } from './contracts';
import { artistKey, cleanDisplay, genreKey, trackKey } from './normalize';

/**
 * Matching v1. Reference implementation; app_private.compute_match in SQL is
 * the server authority and is checked against tests/fixtures/matching.json.
 * See MATCHING_ALGORITHM.md for rationale and limitations.
 */
export const ALGORITHM_VERSION = 'v1';

export const WEIGHTS = { artists: 0.45, tracks: 0.4, genres: 0.15 } as const;
/** Score ceiling when only one of artists/tracks could be compared. */
export const SINGLE_CORE_CAP = 80;
/** A core category is compared only when both listeners list at least this many. */
export const MIN_COMPARABLE_CORE = 3;
/** suggest: shown as a small overlap; dashboard: a real match; alert: notify. */
export const THRESHOLDS = { suggest: 5, dashboard: 25, alert: 40 } as const;

export interface KeyedItem {
  key: string;
  display: string;
}

export interface PreparedProfile {
  artists: KeyedItem[];
  tracks: KeyedItem[];
  genres: KeyedItem[];
}

function dedupe(items: KeyedItem[], max: number): KeyedItem[] {
  const seen = new Set<string>();
  const out: KeyedItem[] = [];
  for (const item of items) {
    if (!item.key || seen.has(item.key)) continue;
    seen.add(item.key);
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

/** Normalise, drop blanks and duplicates (first occurrence keeps its rank). */
export function prepareProfile(music: MusicProfile): PreparedProfile {
  return {
    artists: dedupe(
      music.artists
        .map((a) => cleanDisplay(a.name))
        .filter(Boolean)
        .map((name) => ({ key: artistKey(name), display: name })),
      LIMITS.maxArtists,
    ),
    tracks: dedupe(
      music.tracks
        .map((t) => ({ title: cleanDisplay(t.title), artist: cleanDisplay(t.artist) }))
        .filter((t) => t.title && t.artist)
        .map((t) => ({ key: trackKey(t.title, t.artist), display: `${t.title} — ${t.artist}` })),
      LIMITS.maxTracks,
    ),
    genres: dedupe(
      music.genres
        .map((g) => cleanDisplay(g.name))
        .filter(Boolean)
        .map((name) => ({ key: genreKey(name), display: name })),
      LIMITS.maxGenres,
    ),
  };
}

/** A profile can be searched once it has five distinct artists or five distinct tracks. */
export function isSearchable(profile: PreparedProfile): boolean {
  return (
    profile.artists.length >= LIMITS.minCoreItems || profile.tracks.length >= LIMITS.minCoreItems
  );
}

export function rankWeight(rank: number): number {
  return 1 / Math.log2(rank + 1);
}

interface CategoryResult {
  similarity: number | null;
  shared: string[];
  depth: number;
}

/**
 * Rank-weighted Jaccard over the top `depth` entries of both lists, where depth
 * is the shorter list's length, so a longer list is never penalised for detail
 * the other listener did not provide.
 */
export function compareCategory(mine: KeyedItem[], theirs: KeyedItem[], minItems: number): CategoryResult {
  if (mine.length < minItems || theirs.length < minItems) {
    return { similarity: null, shared: [], depth: 0 };
  }
  const depth = Math.min(mine.length, theirs.length);
  const a = mine.slice(0, depth);
  const b = theirs.slice(0, depth);
  const weightB = new Map<string, number>();
  b.forEach((item, index) => weightB.set(item.key, rankWeight(index + 1)));

  let minSum = 0;
  let maxSum = 0;
  const shared: string[] = [];
  const seenA = new Set<string>();
  a.forEach((item, index) => {
    const wa = rankWeight(index + 1);
    const wb = weightB.get(item.key) ?? 0;
    seenA.add(item.key);
    minSum += Math.min(wa, wb);
    maxSum += Math.max(wa, wb);
    if (wb > 0) shared.push(item.display);
  });
  b.forEach((item, index) => {
    if (!seenA.has(item.key)) maxSum += rankWeight(index + 1);
  });
  return { similarity: maxSum === 0 ? 0 : minSum / maxSum, shared, depth };
}

export interface MatchResult {
  score: number;
  evidence: MatchEvidence;
}

const round3 = (n: number | null) => (n === null ? null : Math.round(n * 1000) / 1000);

/**
 * Compare two prepared profiles from the first profile's point of view
 * (shared item labels use the first profile's spelling).
 * Returns null when the pair is not eligible to be scored at all.
 */
export function computeMatch(mine: PreparedProfile, theirs: PreparedProfile): MatchResult | null {
  if (!isSearchable(mine) || !isSearchable(theirs)) return null;

  const artists = compareCategory(mine.artists, theirs.artists, MIN_COMPARABLE_CORE);
  const tracks = compareCategory(mine.tracks, theirs.tracks, MIN_COMPARABLE_CORE);
  const genres = compareCategory(mine.genres, theirs.genres, 1);

  const coreComparable = (artists.similarity !== null ? 1 : 0) + (tracks.similarity !== null ? 1 : 0);
  if (coreComparable === 0) return null;
  // Broad on purpose, but never random: at least one shared artist or song is required.
  // Genres add to the score; weak overlaps simply score low and are labelled as such.
  if (artists.shared.length + tracks.shared.length < LIMITS.minSharedCore) return null;

  let weighted = 0;
  let totalWeight = 0;
  if (artists.similarity !== null) {
    weighted += WEIGHTS.artists * artists.similarity;
    totalWeight += WEIGHTS.artists;
  }
  if (tracks.similarity !== null) {
    weighted += WEIGHTS.tracks * tracks.similarity;
    totalWeight += WEIGHTS.tracks;
  }
  if (genres.similarity !== null) {
    weighted += WEIGHTS.genres * genres.similarity;
    totalWeight += WEIGHTS.genres;
  }

  let score = Math.round((100 * weighted) / totalWeight);
  const capped = coreComparable === 1 && score > SINGLE_CORE_CAP;
  if (capped) score = SINGLE_CORE_CAP;

  return {
    score,
    evidence: {
      artists: { similarity: round3(artists.similarity), shared: artists.shared },
      tracks: { similarity: round3(tracks.similarity), shared: tracks.shared },
      genres: { similarity: round3(genres.similarity), shared: genres.shared },
      capped,
      comparedDepth: { artists: artists.depth, tracks: tracks.depth, genres: genres.depth },
    },
  };
}

export function compareProfiles(mine: MusicProfile, theirs: MusicProfile): MatchResult | null {
  return computeMatch(prepareProfile(mine), prepareProfile(theirs));
}

export interface ProfileReadiness {
  searchable: boolean;
  artists: number;
  tracks: number;
  genres: number;
  missing: string[];
}

/** Human-readable gaps for the profile editor and import review. */
export function profileReadiness(music: MusicProfile): ProfileReadiness {
  const prepared = prepareProfile(music);
  const missing: string[] = [];
  const searchable = isSearchable(prepared);
  if (!searchable) {
    const needArtists = LIMITS.minCoreItems - prepared.artists.length;
    const needTracks = LIMITS.minCoreItems - prepared.tracks.length;
    missing.push(
      `Add ${needArtists} more artist${needArtists === 1 ? '' : 's'} or ${needTracks} more song${needTracks === 1 ? '' : 's'} to start the search.`,
    );
  }
  return {
    searchable,
    artists: prepared.artists.length,
    tracks: prepared.tracks.length,
    genres: prepared.genres.length,
    missing,
  };
}
