import { lazy, Suspense, useMemo, useState } from 'react';
import { LIMITS, type MusicProfile } from '../lib/contracts';
import { profileReadiness } from '../lib/matching';
import { Button, Loading, Notice } from './ui';

const ImportPanel = lazy(() => import('./ImportPanel'));

interface Props {
  value: MusicProfile;
  onChange: (next: MusicProfile) => void;
  /** Show per-row validation (after a failed save). */
  showErrors?: boolean;
  /** Onboarding: lead with the screenshot reader, opened, when the list is still empty. */
  importFirst?: boolean;
}

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

interface RowControlsProps {
  index: number;
  count: number;
  what: string;
  onMove: (to: number) => void;
  onRemove: () => void;
}

function RowControls({ index, count, what, onMove, onRemove }: RowControlsProps) {
  return (
    <div className="rank__controls">
      <button
        type="button"
        className="icon-btn"
        onClick={() => onMove(index - 1)}
        disabled={index === 0}
        aria-label={`Move ${what} up`}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 10l5-5 5 5" />
        </svg>
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={() => onMove(index + 1)}
        disabled={index === count - 1}
        aria-label={`Move ${what} down`}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 6l5 5 5-5" />
        </svg>
      </button>
      <button type="button" className="icon-btn" onClick={onRemove} aria-label={`Remove ${what}`}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </div>
  );
}

/** Ranked artists, songs and genres plus optional minutes. Manual entry always works. */
export function MusicEditor({ value, onChange, showErrors, importFirst = false }: Props) {
  const empty = !value.artists.some((a) => a.name.trim()) && !value.tracks.some((t) => t.title.trim());
  const [importOpen, setImportOpen] = useState(importFirst && empty);
  const readiness = useMemo(() => profileReadiness(value), [value]);

  const setArtists = (artists: MusicProfile['artists']) => onChange({ ...value, artists });
  const setTracks = (tracks: MusicProfile['tracks']) => onChange({ ...value, tracks });
  const setGenres = (genres: MusicProfile['genres']) => onChange({ ...value, genres });

  return (
    <div className="editor">
      <section className={importFirst ? 'import-teaser import-teaser--lead' : 'import-teaser'} aria-labelledby="import-h">
        <div>
          <h2 id="import-h" className="h3">
            {importFirst ? 'Upload your Wrapped screenshots' : 'Have your Wrapped screenshots?'}
          </h2>
          <p>
            {importFirst
              ? 'Pick your Top Artists, Top Songs and Top Genres cards. We read them on your phone in a few seconds and fill in your lists. The images never leave your device.'
              : 'We read the text on your device and fill in the lists below for you to check. The images are never uploaded.'}
          </p>
        </div>
        {importOpen ? (
          <Button variant="ghost" onClick={() => setImportOpen(false)} aria-expanded>
            Close import
          </Button>
        ) : (
          <Button variant={importFirst ? 'solid' : 'ghost'} onClick={() => setImportOpen(true)} aria-expanded={false}>
            Read from screenshots
          </Button>
        )}
      </section>
      {importOpen ? (
        <Suspense fallback={<Loading label="Preparing the reader" />}>
          <ImportPanel
            current={value}
            onApply={(next) => {
              onChange(next);
              setImportOpen(false);
            }}
          />
        </Suspense>
      ) : null}

      {importFirst ? (
        <h2 className="h3 editor__manual">Or type your top 5 yourself</h2>
      ) : null}
      <div className="readiness" role="status" aria-live="polite">
        <span className={readiness.artists >= LIMITS.minCoreItems ? 'is-met' : ''}>
          <b>{readiness.artists}</b> artists
        </span>
        <span className={readiness.tracks >= LIMITS.minCoreItems ? 'is-met' : ''}>
          <b>{readiness.tracks}</b> songs
        </span>
        <span>
          <b>{readiness.genres}</b> genres
        </span>
        <p>
          {readiness.searchable
            ? 'Enough to search. Adding both artists and songs gives better matches.'
            : readiness.missing[0]}
        </p>
      </div>

      <fieldset className="ranklist">
        <legend className="ranklist__legend">
          <span className="h3">Top artists</span>
          <span className="ranklist__hint">In order. At least 5, up to {LIMITS.maxArtists}.</span>
        </legend>
        <ol role="list">
          {value.artists.map((artist, i) => (
            <li key={i} className="rank">
              <span className="rank__n" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <input
                className="rank__input"
                aria-label={`Artist ${i + 1}`}
                value={artist.name}
                maxLength={LIMITS.nameMax}
                autoComplete="off"
                placeholder="Artist name"
                onChange={(e) =>
                  setArtists(value.artists.map((a, j) => (j === i ? { name: e.target.value } : a)))
                }
              />
              <RowControls
                index={i}
                count={value.artists.length}
                what={`artist ${i + 1}`}
                onMove={(to) => setArtists(move(value.artists, i, to))}
                onRemove={() => setArtists(value.artists.filter((_, j) => j !== i))}
              />
            </li>
          ))}
        </ol>
        {value.artists.length < LIMITS.maxArtists ? (
          <Button variant="quiet" small onClick={() => setArtists([...value.artists, { name: '' }])}>
            + Add artist
          </Button>
        ) : null}
      </fieldset>

      <fieldset className="ranklist">
        <legend className="ranklist__legend">
          <span className="h3">Top songs</span>
          <span className="ranklist__hint">Each song needs its artist, so same-named songs are not confused.</span>
        </legend>
        <ol role="list">
          {value.tracks.map((track, i) => {
            const missingArtist = Boolean(track.title.trim()) && !track.artist.trim();
            return (
              <li key={i} className={`rank rank--pair ${missingArtist ? 'rank--needs' : ''}`}>
                <span className="rank__n" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="rank__pair">
                  <input
                    className="rank__input"
                    aria-label={`Song ${i + 1} title`}
                    value={track.title}
                    maxLength={LIMITS.nameMax}
                    autoComplete="off"
                    placeholder="Song title"
                    onChange={(e) =>
                      setTracks(value.tracks.map((t, j) => (j === i ? { ...t, title: e.target.value } : t)))
                    }
                  />
                  <input
                    className="rank__input rank__input--sub"
                    aria-label={`Song ${i + 1} artist`}
                    aria-invalid={missingArtist && showErrors ? true : undefined}
                    value={track.artist}
                    maxLength={LIMITS.nameMax}
                    autoComplete="off"
                    placeholder={missingArtist ? 'Artist needed' : 'Artist'}
                    onChange={(e) =>
                      setTracks(value.tracks.map((t, j) => (j === i ? { ...t, artist: e.target.value } : t)))
                    }
                  />
                </div>
                <RowControls
                  index={i}
                  count={value.tracks.length}
                  what={`song ${i + 1}`}
                  onMove={(to) => setTracks(move(value.tracks, i, to))}
                  onRemove={() => setTracks(value.tracks.filter((_, j) => j !== i))}
                />
              </li>
            );
          })}
        </ol>
        {value.tracks.some((t) => t.title.trim() && !t.artist.trim()) ? (
          <p className="ranklist__warn" role={showErrors ? 'alert' : undefined}>
            Songs without an artist are not saved. Add the artist or remove the row.
          </p>
        ) : null}
        {value.tracks.length < LIMITS.maxTracks ? (
          <Button variant="quiet" small onClick={() => setTracks([...value.tracks, { title: '', artist: '' }])}>
            + Add song
          </Button>
        ) : null}
      </fieldset>

      <fieldset className="ranklist">
        <legend className="ranklist__legend">
          <span className="h3">Top genres</span>
          <span className="ranklist__hint">Optional. Up to {LIMITS.maxGenres}.</span>
        </legend>
        <ol role="list">
          {value.genres.map((genre, i) => (
            <li key={i} className="rank">
              <span className="rank__n" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <input
                className="rank__input"
                aria-label={`Genre ${i + 1}`}
                value={genre.name}
                maxLength={LIMITS.nameMax}
                autoComplete="off"
                placeholder="Genre"
                onChange={(e) =>
                  setGenres(value.genres.map((g, j) => (j === i ? { name: e.target.value } : g)))
                }
              />
              <RowControls
                index={i}
                count={value.genres.length}
                what={`genre ${i + 1}`}
                onMove={(to) => setGenres(move(value.genres, i, to))}
                onRemove={() => setGenres(value.genres.filter((_, j) => j !== i))}
              />
            </li>
          ))}
        </ol>
        {value.genres.length < LIMITS.maxGenres ? (
          <Button variant="quiet" small onClick={() => setGenres([...value.genres, { name: '' }])}>
            + Add genre
          </Button>
        ) : null}
      </fieldset>

      <div className="field field--inline">
        <label htmlFor="minutes" className="field__label">
          Minutes listened <span className="field__opt">optional, only you see this</span>
        </label>
        <input
          id="minutes"
          className="field__input field__input--num"
          inputMode="numeric"
          pattern="[0-9]*"
          value={value.minutes ?? ''}
          placeholder="e.g. 41250"
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
            onChange({ ...value, minutes: digits ? Number(digits) : null });
          }}
        />
      </div>

      {showErrors && !readiness.searchable ? (
        <Notice tone="warn" role="alert">
          {readiness.missing[0]} You can save now and finish later; your search starts once the list is long enough.
        </Notice>
      ) : null}
    </div>
  );
}

/** Rows the user left blank are dropped before saving. */
export function tidyMusic(music: MusicProfile): MusicProfile {
  return {
    artists: music.artists.map((a) => ({ name: a.name.trim() })).filter((a) => a.name),
    tracks: music.tracks
      .map((t) => ({ title: t.title.trim(), artist: t.artist.trim() }))
      .filter((t) => t.title && t.artist),
    genres: music.genres.map((g) => ({ name: g.name.trim() })).filter((g) => g.name),
    minutes: music.minutes,
  };
}

export function starterMusic(music: MusicProfile): MusicProfile {
  const pad = <T,>(list: T[], blank: () => T, n: number) =>
    list.length >= n ? list : [...list, ...Array.from({ length: n - list.length }, blank)];
  return {
    artists: pad(music.artists, () => ({ name: '' }), 5),
    tracks: pad(music.tracks, () => ({ title: '', artist: '' }), 5),
    genres: pad(music.genres, () => ({ name: '' }), 3),
    minutes: music.minutes,
  };
}
