import { readFileSync } from 'node:fs';
import type { MusicProfile } from '../../src/lib/contracts';

interface RawProfile {
  artists: string[];
  tracks: [string, string][];
  genres: string[];
  minutes: number | null;
}
interface ProfilesFile {
  profiles: Record<string, RawProfile>;
  pairs: [string, string][];
}

export const fixtureUrl = (name: string) => new URL(`../fixtures/${name}`, import.meta.url);

export function readJson<T>(name: string): T {
  return JSON.parse(readFileSync(fixtureUrl(name), 'utf8')) as T;
}

export function toMusic(raw: RawProfile): MusicProfile {
  return {
    artists: raw.artists.map((name) => ({ name })),
    tracks: raw.tracks.map(([title, artist]) => ({ title, artist })),
    genres: raw.genres.map((name) => ({ name })),
    minutes: raw.minutes,
  };
}

export function loadProfiles() {
  const file = readJson<ProfilesFile>('profiles.json');
  const profiles: Record<string, MusicProfile> = {};
  for (const [key, raw] of Object.entries(file.profiles)) profiles[key] = toMusic(raw);
  const get = (key: string): MusicProfile => {
    const p = profiles[key];
    if (!p) throw new Error(`unknown fixture profile ${key}`);
    return p;
  };
  return { profiles, pairs: file.pairs, get };
}
