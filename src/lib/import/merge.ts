import { LIMITS } from '../contracts';
import { compareKey } from '../normalize';
import type { ParsedCard } from './types';

export interface DraftArtist {
  name: string;
}
export interface DraftTrack {
  title: string;
  artist: string;
}
export interface DraftGenre {
  name: string;
}

export interface ImportDraft {
  artists: DraftArtist[];
  tracks: DraftTrack[];
  genres: DraftGenre[];
  minutes: number | null;
  /** Things the user should look at before saving. */
  conflicts: string[];
  detected: { artists: boolean; tracks: boolean; genres: boolean; minutes: boolean };
}

/**
 * When two readings differ only in spacing ("ALLTHE LOVE" / "ALL THELOVE"),
 * keep every space either reading saw.
 */
export function mergeSpacing(a: string, b: string): string {
  const strip = (s: string) => s.replace(/\s+/g, '');
  if (strip(a).toLowerCase() !== strip(b).toLowerCase()) return a;
  const breaks = new Set<number>();
  for (const s of [a, b]) {
    let count = 0;
    for (const ch of s.trim()) {
      if (/\s/.test(ch)) breaks.add(count);
      else count += 1;
    }
  }
  let out = '';
  let count = 0;
  for (const ch of strip(a)) {
    if (count > 0 && breaks.has(count)) out += ' ';
    out += ch;
    count += 1;
  }
  return out;
}

interface Slot<T> {
  rank: number;
  value: T;
  key: string;
  priority: number;
}

function place<T>(
  slots: Slot<T>[],
  incoming: Slot<T>,
  describe: (v: T) => string,
  combine: (kept: T, other: T) => T,
  conflicts: string[],
  what: string,
) {
  const same = slots.find((s) => s.key === incoming.key);
  if (same) {
    // Same entry seen on another card (or a duplicate upload): combine, keep best rank source.
    same.value = combine(same.value, incoming.value);
    if (incoming.priority > same.priority) {
      same.rank = incoming.rank;
      same.priority = incoming.priority;
    }
    return;
  }
  const clash = slots.find((s) => s.rank === incoming.rank);
  if (clash) {
    const [kept, dropped] = incoming.priority > clash.priority ? [incoming, clash] : [clash, incoming];
    conflicts.push(
      `Two cards disagree about ${what} #${incoming.rank}: kept “${describe(kept.value)}”, set aside “${describe(dropped.value)}”.`,
    );
    if (kept === incoming) slots[slots.indexOf(clash)] = incoming;
    return;
  }
  slots.push(incoming);
}

/** Dedicated cards outrank the summary card because they carry more detail. */
const PRIORITY: Record<string, number> = { top_artists: 3, top_songs: 3, top_genres: 3, minutes: 3, summary: 2 };

/** Combine every parsed card into one draft, preserving ranks and artist-track pairs. */
export function mergeCards(cards: ParsedCard[]): ImportDraft {
  const conflicts: string[] = [];
  const artists: Slot<DraftArtist>[] = [];
  const tracks: Slot<DraftTrack>[] = [];
  const genres: Slot<DraftGenre>[] = [];
  let minutes: number | null = null;
  let minutesPriority = 0;

  for (const card of cards) {
    const priority = PRIORITY[card.kind] ?? 1;
    for (const a of card.artists) {
      place(
        artists,
        { rank: a.rank, value: { name: a.name }, key: compareKey(a.name), priority },
        (v) => v.name,
        (kept, other) => ({ name: mergeSpacing(kept.name, other.name) }),
        conflicts,
        'artist',
      );
    }
    for (const t of card.tracks) {
      place(
        tracks,
        // Titles are keyed without the artist here so a summary title can pick up its artist.
        { rank: t.rank, value: { title: t.title, artist: t.artist }, key: compareKey(t.title), priority },
        (v) => (v.artist ? `${v.title} — ${v.artist}` : v.title),
        (kept, other) => ({
          title: mergeSpacing(kept.title, other.title),
          artist: kept.artist || other.artist,
        }),
        conflicts,
        'song',
      );
    }
    for (const g of card.genres) {
      place(
        genres,
        { rank: g.rank, value: { name: g.name }, key: compareKey(g.name), priority },
        (v) => v.name,
        (kept, other) => ({ name: mergeSpacing(kept.name, other.name) }),
        conflicts,
        'genre',
      );
    }
    if (card.minutes !== null) {
      if (minutes !== null && minutes !== card.minutes) {
        conflicts.push(`Two cards show different listening minutes (${minutes} and ${card.minutes}).`);
      }
      if (minutes === null || priority > minutesPriority) {
        minutes = card.minutes;
        minutesPriority = priority;
      }
    }
  }

  const ordered = <T>(slots: Slot<T>[], max: number) =>
    slots
      .sort((a, b) => a.rank - b.rank)
      .slice(0, max)
      .map((s) => s.value);

  const draft: ImportDraft = {
    artists: ordered(artists, LIMITS.maxArtists),
    tracks: ordered(tracks, LIMITS.maxTracks),
    genres: ordered(genres, LIMITS.maxGenres),
    minutes,
    conflicts,
    detected: {
      artists: artists.length > 0,
      tracks: tracks.length > 0,
      genres: genres.length > 0,
      minutes: minutes !== null,
    },
  };
  return draft;
}
