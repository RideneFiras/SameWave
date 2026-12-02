import { useId } from 'react';

function wavePath(
  width: number,
  mid: number,
  amplitude: number,
  cycles: number,
  phase: number,
  envelope = true,
): string {
  const steps = 96;
  let d = '';
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const env = envelope ? Math.sin(Math.PI * t) ** 0.8 : 1;
    const y = mid + Math.sin(t * cycles * Math.PI * 2 + phase) * amplitude * env;
    d += `${i === 0 ? 'M' : 'L'}${(t * width).toFixed(1)} ${y.toFixed(1)} `;
  }
  return d.trim();
}

interface TwoSignalsProps {
  /** 0 = out of phase and apart, 1 = fully aligned. */
  resonance: number;
  className?: string;
  title?: string;
  /** Animate once from apart to the given resonance (match moment). */
  animateIn?: boolean;
}

/**
 * Two independent waveforms. As resonance rises they share frequency, phase
 * and baseline. Decorative unless a title is given.
 */
export function TwoSignals({ resonance, className, title, animateIn }: TwoSignalsProps) {
  const id = useId();
  const r = Math.max(0, Math.min(1, resonance));
  const w = 640;
  const h = 200;
  const gap = (1 - r) * 34;
  const a = wavePath(w, h / 2 - gap, 46, 4, 0);
  const b = wavePath(w, h / 2 + gap, 46, 4 + (1 - r) * 1.35, (1 - r) * Math.PI * 0.9);
  return (
    <svg
      className={`signals ${animateIn ? 'signals--in' : ''} ${className ?? ''}`}
      viewBox={`0 0 ${w} ${h}`}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-labelledby={title ? id : undefined}
      preserveAspectRatio="none"
    >
      {title ? <title id={id}>{title}</title> : null}
      <line x1="0" x2={w} y1={h / 2} y2={h / 2} className="signals__axis" />
      <path d={b} className="signals__b" />
      <path d={a} className="signals__a" />
    </svg>
  );
}

interface TunerDialProps {
  /** Needle position 0..1 along the band. */
  position: number;
  /** Label under the needle, e.g. "SEARCH ACTIVE". */
  readout?: string;
  className?: string;
  /** Slow one-directional drift, disabled under reduced motion. */
  searching?: boolean;
  locked?: boolean;
}

/** Horizontal tuner band with a needle. Purely illustrative; not a live meter. */
export function TunerDial({ position, readout, className, searching, locked }: TunerDialProps) {
  const w = 720;
  const h = 150;
  const ticks = [];
  for (let i = 0; i <= 80; i += 1) {
    const x = 20 + (i / 80) * (w - 40);
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    ticks.push(
      <line
        key={i}
        x1={x}
        x2={x}
        y1={major ? 34 : mid ? 46 : 54}
        y2={72}
        className={major ? 'dial__tick dial__tick--major' : 'dial__tick'}
      />,
    );
  }
  const labels = ['88', '92', '96', '100', '104', '108', '112', '116', '120'];
  const x = 20 + Math.max(0, Math.min(1, position)) * (w - 40);
  return (
    <div
      className={`dial ${searching ? 'dial--searching' : ''} ${locked ? 'dial--locked' : ''} ${className ?? ''}`}
    >
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="dial__svg">
        <line x1="20" x2={w - 20} y1="72" y2="72" className="dial__base" />
        {ticks}
        {labels.map((label, i) => (
          <text key={label} x={20 + (i / 8) * (w - 40)} y="100" className="dial__label">
            {label}
          </text>
        ))}
        <g className="dial__needle" style={{ transform: `translateX(${x}px)` }}>
          <line x1="0" x2="0" y1="14" y2="118" />
          <circle cx="0" cy="14" r="5" />
        </g>
      </svg>
      {readout ? <p className="dial__readout">{readout}</p> : null}
    </div>
  );
}

/** Small brand mark: two offset strokes, deliberately not a circle-and-waves logo. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`wordmark ${className ?? ''}`}>
      <svg viewBox="0 0 34 20" aria-hidden="true" className="wordmark__glyph">
        <path d="M1 10 C5 1, 9 1, 13 10 S21 19, 25 10" />
        <path d="M9 10 C13 1, 17 1, 21 10 S29 19, 33 10" />
      </svg>
      <span className="wordmark__text">Samewave</span>
    </span>
  );
}
