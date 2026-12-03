import { useEffect, useRef, useState } from 'react';
import type { MatchView } from '../lib/contracts';
import { RecordArtwork } from './Signals';

function hasSeen(key: string) {
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/** A session-only introduction. Never changes matching, requests or consent. */
export function MatchReveal({ match }: { match: MatchView }) {
  const key = `samewave.reveal.${match.matchId}`;
  const [playing, setPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !hasSeen(key),
  );
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    // Blocked storage must never prevent a listener from opening a match.
    try {
      sessionStorage.setItem(key, '1');
    } catch {
      /* Memory is optional. */
    }
    if (!playing) return;
    const el = ref.current;
    el?.showModal();
    const timer = window.setTimeout(() => setPlaying(false), 3800);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const settle = () => {
      if (reduced.matches) setPlaying(false);
    };
    reduced.addEventListener('change', settle);
    return () => {
      window.clearTimeout(timer);
      reduced.removeEventListener('change', settle);
      el?.close();
    };
  }, [key, playing]);

  useEffect(() => {
    if (!playing) {
      const heading = document.querySelector<HTMLElement>('.match__score');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({ preventScroll: true });
    }
  }, [playing]);

  if (!playing) return null;
  const shared = [
    match.evidence.artists.shared,
    match.evidence.tracks.shared,
    match.evidence.genres.shared,
  ]
    .filter((items) => items.length)
    .map((items) => items.slice(0, 2).join(' / '));

  return (
    <dialog
      ref={ref}
      className="reveal"
      aria-label="Your music match reveal"
      onCancel={(e) => {
        e.preventDefault();
        setPlaying(false);
      }}
      onClick={() => setPlaying(false)}
    >
      <button
        className="btn reveal__skip"
        type="button"
        onClick={() => setPlaying(false)}
        autoFocus
      >
        Skip
      </button>
      <div className="reveal__scene">
        <p className="reveal__intro">
          Different lives.
          <br />A familiar soundtrack.
        </p>
        <RecordArtwork className="reveal__records" />
        <div className="reveal__score">{match.score}</div>
        <p className="reveal__caption">out of 100 · estimated similarity</p>
        <div className="reveal__shared">
          {shared.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
        <button type="button" className="reveal__action" onClick={() => setPlaying(false)}>
          Ask to connect
        </button>
      </div>
    </dialog>
  );
}
