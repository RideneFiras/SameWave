export interface OcrWord {
  text: string;
  /** 0..100 */
  confidence: number;
  /** Box normalised to 0..1 of the image width/height. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrPage {
  /** width / height of the recognised image */
  aspect: number;
  words: OcrWord[];
}

export type CardKind =
  | 'summary'
  | 'top_artists'
  | 'top_songs'
  | 'top_genres'
  | 'minutes'
  /** A recognised card we deliberately do not use (albums, playlists, listening age...). */
  | 'unused'
  /** A card describing another listener. Never read. */
  | 'third_party'
  /** A ranked list was found but the card type is unclear; the user chooses. */
  | 'unknown_list'
  | 'unknown';

export interface ParsedArtist {
  rank: number;
  name: string;
}
export interface ParsedTrack {
  rank: number;
  title: string;
  /** Empty when the card does not print the artist (summary card). */
  artist: string;
}
export interface ParsedGenre {
  rank: number;
  name: string;
}

export interface ParsedCard {
  kind: CardKind;
  /** Label shown in the review list, e.g. "Top songs". */
  label: string;
  artists: ParsedArtist[];
  tracks: ParsedTrack[];
  genres: ParsedGenre[];
  minutes: number | null;
  /** Ranked lines found when kind is unknown_list. */
  looseList: string[];
  /** Mean OCR confidence (0..100) of the words that were used. */
  confidence: number;
  notes: string[];
}
