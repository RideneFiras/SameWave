import { useEffect, useId, useRef, useState } from 'react';
import { LIMITS, type MusicProfile } from '../lib/contracts';
import { disposeOcr, IMPORT_LIMITS, importFiles, mergeCards, type ImportDraft, type ParsedCard } from '../lib/import';
import type { FileOutcome } from '../lib/import';
import { profileReadiness } from '../lib/matching';
import { Button, Notice } from './ui';

interface Props {
  current: MusicProfile;
  onApply: (music: MusicProfile) => void;
}

type Assign = 'artists' | 'songs' | 'genres' | 'ignore';

/** Original line drawings of which screens help. Not copies of any real card. */
function Guidance() {
  const cards: { title: string; lines: number; pair?: boolean; big?: boolean }[] = [
    { title: 'Summary', lines: 5 },
    { title: 'Top songs', lines: 5, pair: true },
    { title: 'Top artists', lines: 5 },
    { title: 'Top genres', lines: 5 },
  ];
  return (
    <ul className="guide" role="list" aria-label="Screens that help">
      {cards.map((card) => (
        <li key={card.title}>
          <svg viewBox="0 0 90 160" aria-hidden="true">
            <rect x="1" y="1" width="88" height="158" rx="6" className="guide__frame" />
            <rect x="24" y="16" width="42" height="5" className="guide__head" />
            {Array.from({ length: card.lines }, (_, i) => (
              <g key={i} transform={`translate(0 ${40 + i * 21})`}>
                <rect x="12" y="0" width="5" height="6" className="guide__rank" />
                <rect x="24" y="0" width={card.title === 'Summary' ? 20 : 46 - i * 4} height="6" className="guide__line" />
                {card.title === 'Summary' ? <rect x="52" y="0" width="26" height="6" className="guide__line" /> : null}
                {card.pair ? <rect x="24" y="9" width={28 - i * 2} height="3" className="guide__sub" /> : null}
              </g>
            ))}
          </svg>
          <span>{card.title}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ImportPanel({ current, onApply }: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [outcomes, setOutcomes] = useState<FileOutcome[] | null>(null);
  const [assign, setAssign] = useState<Record<number, Assign>>({});
  const [failed, setFailed] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Free the recognition engine and its memory when the panel closes.
  useEffect(() => () => void disposeOcr(), []);

  async function read(list: FileList | File[] | null) {
    const files = Array.from(list ?? []);
    if (!files.length || busy) return;
    setBusy(true);
    setFailed(false);
    setOutcomes(null);
    setAssign({});
    try {
      const result = await importFiles(files, (done, total) => setProgress({ done, total }));
      setOutcomes(result.outcomes);
    } catch {
      setFailed(true);
    } finally {
      // The selection is cleared so the browser releases the original files.
      if (inputRef.current) inputRef.current.value = '';
      setBusy(false);
      setProgress(null);
    }
  }

  /** Cards after the user has said what any unlabelled list contains. */
  function resolvedCards(): ParsedCard[] {
    return (outcomes ?? [])
      .filter((o) => o.status === 'read' && o.card)
      .map((o) => {
        const card = o.card!;
        if (card.kind !== 'unknown_list') return card;
        const choice = assign[o.index] ?? 'ignore';
        const list = card.looseList;
        return {
          ...card,
          artists: choice === 'artists' ? list.map((name, i) => ({ rank: i + 1, name })) : [],
          tracks: choice === 'songs' ? list.map((title, i) => ({ rank: i + 1, title, artist: '' })) : [],
          genres: choice === 'genres' ? list.map((name, i) => ({ rank: i + 1, name })) : [],
        };
      });
  }

  const draft: ImportDraft | null = outcomes ? mergeCards(resolvedCards()) : null;
  const draftMusic: MusicProfile | null = draft
    ? { artists: draft.artists, tracks: draft.tracks, genres: draft.genres, minutes: draft.minutes }
    : null;
  const found = draft ? draft.artists.length + draft.tracks.length + draft.genres.length : 0;
  const readiness = draftMusic ? profileReadiness(draftMusic) : null;
  const tracksMissingArtist = draft ? draft.tracks.filter((t) => !t.artist).length : 0;

  function apply() {
    if (!draft) return;
    // Imported categories replace what is there; categories not found are left alone.
    onApply({
      artists: draft.artists.length ? draft.artists : current.artists,
      tracks: draft.tracks.length ? draft.tracks : current.tracks,
      genres: draft.genres.length ? draft.genres : current.genres,
      minutes: draft.minutes ?? current.minutes,
    });
  }

  return (
    <section className="import" aria-label="Read from screenshots">
      <Guidance />
      <p className="import__note">
        Use your own exports only. Up to {IMPORT_LIMITS.maxFiles} images, PNG or JPEG, 12 MB each.
        Cards about another listener are skipped and nothing on them is kept.
      </p>

      <div
        className={`drop ${dragging ? 'drop--over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void read(e.dataTransfer.files);
        }}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={IMPORT_LIMITS.acceptedTypes.join(',')}
          multiple
          className="drop__input"
          disabled={busy}
          onChange={(e) => void read(e.target.files)}
        />
        <label htmlFor={inputId} className="btn btn--solid">
          {outcomes ? 'Choose different images' : 'Choose images'}
        </label>
        <span className="drop__hint">or drop them here</span>
      </div>

      {busy ? (
        <div className="import__progress" role="status" aria-live="polite">
          <progress max={progress?.total ?? 1} value={progress?.done ?? 0} />
          <span>
            Reading image {Math.min((progress?.done ?? 0) + 1, progress?.total ?? 1)} of {progress?.total ?? 1} on
            your device…
          </span>
        </div>
      ) : null}

      {failed ? (
        <Notice tone="error" role="alert" title="The reader could not start.">
          Your browser may be blocking it or be out of memory. You can type your list below instead.
        </Notice>
      ) : null}

      {outcomes && draft ? (
        <div className="import__result">
          <h3 className="h4">What we found</h3>
          <ul className="outcomes" role="list">
            {outcomes.map((o) => (
              <li key={o.index} className={`outcome outcome--${o.status}`}>
                <span className="outcome__n">Image {o.index + 1}</span>
                <span className="outcome__msg">
                  {o.status === 'read' && o.card
                    ? `${o.card.label}${o.card.confidence && o.card.confidence < 75 ? ' (low confidence, check carefully)' : ''}`
                    : o.message}
                </span>
                {o.card?.kind === 'unknown_list' ? (
                  <label className="outcome__assign">
                    <span>This list is</span>
                    <select
                      value={assign[o.index] ?? 'ignore'}
                      onChange={(e) => setAssign({ ...assign, [o.index]: e.target.value as Assign })}
                    >
                      <option value="ignore">not needed</option>
                      <option value="artists">my top artists</option>
                      <option value="songs">my top songs</option>
                      <option value="genres">my top genres</option>
                    </select>
                  </label>
                ) : null}
              </li>
            ))}
          </ul>

          <dl className="found">
            <div className={draft.detected.artists ? 'is-found' : ''}>
              <dt>Artists</dt>
              <dd>{draft.detected.artists ? draft.artists.length : 'not found'}</dd>
            </div>
            <div className={draft.detected.tracks ? 'is-found' : ''}>
              <dt>Songs</dt>
              <dd>{draft.detected.tracks ? draft.tracks.length : 'not found'}</dd>
            </div>
            <div className={draft.detected.genres ? 'is-found' : ''}>
              <dt>Genres</dt>
              <dd>{draft.detected.genres ? draft.genres.length : 'not found'}</dd>
            </div>
            <div className={draft.detected.minutes ? 'is-found' : ''}>
              <dt>Minutes</dt>
              <dd>{draft.minutes ?? 'not found'}</dd>
            </div>
          </dl>

          {draft.conflicts.length ? (
            <Notice tone="warn" title="Please check">
              <ul>
                {draft.conflicts.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </Notice>
          ) : null}
          {tracksMissingArtist > 0 ? (
            <Notice tone="warn">
              {tracksMissingArtist} song{tracksMissingArtist === 1 ? ' has' : 's have'} no artist yet. Your Top
              Songs screen shows them; otherwise type them in after applying.
            </Notice>
          ) : null}

          {found > 0 ? (
            <>
              <p className="import__req">
                {readiness?.searchable
                  ? 'This is enough to start your search.'
                  : `Matching needs ${LIMITS.minCoreItems} artists or ${LIMITS.minCoreItems} songs. You can add the rest by hand.`}{' '}
                Reading is not perfect: check every line after applying.
              </p>
              <Button onClick={apply}>Use these and review</Button>
            </>
          ) : (
            <Notice tone="info" role="status">
              Nothing usable was found. Clear, uncropped screenshots work best. You can always type your list
              below.
            </Notice>
          )}
        </div>
      ) : null}
    </section>
  );
}
