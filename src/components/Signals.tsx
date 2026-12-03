import { useId } from 'react';

/** Original two-record identity. No music-service artwork or listener data. */
export function RecordDisc({
  side,
  x,
  y,
  angle = 0,
}: {
  side: 'you' | 'other';
  x: number;
  y: number;
  angle?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <circle r="166" />
      {[148, 136, 124, 112, 100, 88, 76].map((r) => (
        <circle key={r} r={r} className="record__groove" />
      ))}
      <circle r="53" className="record__label" />
      <path
        d={side === 'you' ? 'M-24 0h48M0-24v48' : 'M-18-18l36 36M18-18l-36 36'}
        stroke={side === 'you' ? '#c7ff42' : '#b7a1ff'}
        strokeWidth="4"
      />
      <circle r="6" className="record__hole" />
    </g>
  );
}

export function RecordArtwork({
  title,
  className = '',
  resonance = 0.74,
}: {
  title?: string;
  className?: string;
  resonance?: number;
}) {
  const id = useId();
  const gap = (1 - Math.min(1, Math.max(0, resonance))) * 56;
  return (
    <svg
      className={`records ${className}`}
      viewBox="0 0 720 480"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-labelledby={title ? id : undefined}
    >
      {title ? <title id={id}>{title}</title> : null}
      <g className="record--you">
        <RecordDisc side="you" x={230 - gap} y={245} angle={-18} />
      </g>
      <g className="record--other">
        <RecordDisc side="other" x={490 + gap} y={220} angle={18} />
      </g>
      <path
        className="record__star"
        d="m367 206 12 23 26-1-15 22 9 25-25-8-21 16 0-27-23-13 25-8z"
      />
    </svg>
  );
}

// Preserve established imports and test hooks while replacing the tuner.
export function TwoSignals({
  resonance,
  className,
  title,
  animateIn,
}: {
  resonance: number;
  className?: string;
  title?: string;
  animateIn?: boolean;
}) {
  return (
    <RecordArtwork
      resonance={resonance}
      title={title}
      className={`signals ${animateIn ? 'signals--in' : ''} ${className ?? ''}`}
    />
  );
}

export function TunerDial({
  position,
  readout,
  className,
  searching,
  locked,
}: {
  position: number;
  readout?: string;
  className?: string;
  searching?: boolean;
  locked?: boolean;
}) {
  return (
    <div
      className={`dial ${searching ? 'dial--searching' : ''} ${locked ? 'dial--locked' : ''} ${className ?? ''}`}
    >
      <RecordArtwork className="dial__svg" resonance={searching ? 1 : position} />
      {readout ? <p className="dial__readout">{readout}</p> : null}
    </div>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`}>
      <span className="wordmark__text">samewave</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="wordmark__glyph">
        <path
          d="M12 1v22M1 12h22M4.2 4.2l15.6 15.6M4.2 19.8 19.8 4.2"
          stroke="currentColor"
          strokeWidth="3"
        />
      </svg>
    </span>
  );
}
