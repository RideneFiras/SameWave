import { useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';

// The v2 brief supersedes the older paper/tuner direction. Synthetic previews only.
export type ConceptScreen = 'landing' | 'waiting' | 'reveal';
export type ConceptId = 'd' | 'e';

export const sharedMusic = {
  artists: ['Petra Corvin', 'Halden Row', 'The Low Tides'],
  songs: [
    { title: 'Glasshouse', artist: 'Petra Corvin' },
    { title: 'Night Ferry', artist: 'Halden Row' },
  ],
  genres: ['Dream pop', 'Indie electronic'],
};

export function useInstantReveal() {
  const reduced = useReducedMotion();
  const [params] = useSearchParams();
  return Boolean(reduced) || params.get('static') === '1';
}

export function ConceptHeader({ concept, screen }: { concept: ConceptId; screen: ConceptScreen }) {
  const prefix = `c${concept}`;
  return (
    <header className={`${prefix}__header`}>
      <Link className={`${prefix}__brand`} to={`/concepts/${concept}`} aria-label="Samewave home">
        samewave<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 1v22M1 12h22M4.2 4.2l15.6 15.6M4.2 19.8 19.8 4.2" stroke="currentColor" strokeWidth="3" /></svg>
      </Link>
      <span className={`${prefix}__preview`}>Concept {concept.toUpperCase()} · Preview</span>
      {screen !== 'landing' && (
        <Link className={`${prefix}__back`} to={`/concepts/${concept}`}>Home</Link>
      )}
    </header>
  );
}

/** This is a local design control. It never saves a preference or sends email. */
export function EmailSwitch({ prefix }: { prefix: 'cd' | 'ce' }) {
  const [enabled, setEnabled] = useState(false);
  return (
    <div className={`${prefix}__email`}>
      <button
        className={`${prefix}__switch`}
        role="switch"
        aria-checked={enabled}
        aria-label="Email alerts"
        onClick={() => setEnabled(!enabled)}
      >
        <span className={`${prefix}__switch-track`} aria-hidden="true"><span /></span>
        <span>Email alerts {enabled ? 'on' : 'off'}</span>
      </button>
      <p>Preview only. No emails are sent.</p>
    </div>
  );
}

export function ConnectionAction({ prefix }: { prefix: 'cd' | 'ce' }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [sent, setSent] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSent(true);
    dialog.current?.close();
  }

  return (
    <>
      <button className={`${prefix}__button`} disabled={sent} onClick={() => dialog.current?.showModal()}>
        {sent ? 'Request sent · preview' : 'Ask to connect'}
      </button>
      <p className={`${prefix}__consent`} role="status">
        {sent ? 'This stays in your browser. No request was sent.' : 'Your names stay private until you both agree.'}
      </p>
      <dialog ref={dialog} className={`${prefix}__dialog`} aria-labelledby={`${prefix}-request-title`}>
        <form onSubmit={submit}>
          <p className={`${prefix}__eyebrow`}>Preview request</p>
          <h2 id={`${prefix}-request-title`}>Let the music<br />break the ice.</h2>
          <p>Choose what you would share if this listener accepts. Their identity stays private until you both agree.</p>
          <label>Your nickname<input name="nickname" required maxLength={40} autoComplete="off" placeholder="Choose a nickname" /></label>
          <label>Social handle <span>(optional)</span><input name="handle" maxLength={80} autoComplete="off" placeholder="@yourhandle" /></label>
          <p>Design preview. These details are never saved or sent.</p>
          <button className={`${prefix}__button`} type="submit">Send preview request</button>
          <button className={`${prefix}__text-button`} type="button" onClick={() => dialog.current?.close()}>Keep listening</button>
        </form>
      </dialog>
    </>
  );
}

/** Each disc has its own groove geometry; no borrowed logos or album artwork. */
export function TwinRecords({ searching = false, paused = false, instant = false }: {
  searching?: boolean; paused?: boolean; instant?: boolean;
}) {
  const reduced = useReducedMotion();
  const still = Boolean(reduced) || instant || paused;
  return (
    <svg viewBox="0 0 760 510" fill="none" role="img" aria-label={searching ? 'Two record signals reaching toward each other' : 'Two distinct records coming together in a shared rhythm'}>
      <motion.g
        initial={still ? false : { x: -90, rotate: -16 }}
        animate={{ x: 0, rotate: searching && !still ? [-7, 7, -7] : -7 }}
        transition={searching && !still ? { duration: 9, repeat: Infinity, ease: 'easeInOut' } : { type: 'spring', stiffness: 100, damping: 16, delay: 0.15 }}
        style={{ transformOrigin: '235px 275px' }}
      >
        <circle cx="235" cy="275" r="204" fill="#121212" />
        <circle cx="235" cy="275" r="196" fill="#C7FF42" />
        {[175, 161, 147, 133, 119].map((r) => <circle key={r} cx="235" cy="275" r={r} stroke="#121212" strokeWidth="1.4" opacity=".45" />)}
        <path d="M78 258a158 158 0 0 1 142-141M89 258a147 147 0 0 1 131-130" stroke="#121212" strokeWidth="4" />
        <circle cx="235" cy="275" r="91" fill="#121212" />
        <path d="M189 294v-38h15v52h15v-70h15v88h15v-70h15v52h15v-38" stroke="#C7FF42" strokeWidth="6" />
        <circle cx="235" cy="275" r="7" fill="#C7FF42" />
        <text x="235" y="99" fill="#121212" fontSize="15" fontWeight="800" textAnchor="middle" letterSpacing="3">YOUR SIDE</text>
      </motion.g>
      <motion.g
        initial={still ? false : { x: 90, rotate: 16 }}
        animate={{ x: 0, rotate: searching && !still ? [8, -8, 8] : 8 }}
        transition={searching && !still ? { duration: 9, repeat: Infinity, ease: 'easeInOut' } : { type: 'spring', stiffness: 100, damping: 16, delay: 0.25 }}
        style={{ transformOrigin: '527px 232px' }}
      >
        <circle cx="527" cy="232" r="204" fill="#121212" />
        <circle cx="527" cy="232" r="196" fill="#B7A1FF" />
        {[175, 161, 147, 133, 119].map((r) => <circle key={r} cx="527" cy="232" r={r} stroke="#121212" strokeWidth="1.4" opacity=".45" />)}
        <path d="M684 247a158 158 0 0 1-142 141M673 247a147 147 0 0 1-131 130" stroke="#121212" strokeWidth="4" />
        <circle cx="527" cy="232" r="91" fill="#121212" />
        <path d="M482 251v-38h15v52h15v-70h15v88h15v-70h15v52h15v-38" stroke="#B7A1FF" strokeWidth="6" />
        <circle cx="527" cy="232" r="7" fill="#B7A1FF" />
        <text x="527" y="57" fill="#121212" fontSize="15" fontWeight="800" textAnchor="middle" letterSpacing="3">ANOTHER SIDE</text>
      </motion.g>
      <motion.path
        d="m369 214 13 26 28 4-20 20 5 28-25-13-25 13 5-28-20-20 28-4Z"
        fill="#FF784E" stroke="#121212" strokeWidth="5"
        initial={still ? false : { scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', delay: 0.65, stiffness: 160, damping: 12 }}
        style={{ transformOrigin: '370px 253px' }}
      />
    </svg>
  );
}

/** Opposing stair-step ribbons form one continuous, syncopated music motif. */
export function FestivalRibbon({ searching = false, paused = false, instant = false }: {
  searching?: boolean; paused?: boolean; instant?: boolean;
}) {
  const reduced = useReducedMotion();
  const still = Boolean(reduced) || instant || paused;
  return (
    <svg viewBox="0 0 800 480" fill="none" role="img" aria-label={searching ? 'Two stepped rhythms reaching toward a shared beat' : 'Lavender and orange rhythms interlocking into one continuous ribbon'}>
      {Array.from({ length: 13 }, (_, i) => (
        <motion.path
          key={i}
          d={`M${-28 + i * 17} 22v${116 + i * 5}h208v146h208v146h${440 - i * 17}`}
          stroke="#121212" strokeWidth="12" strokeLinejoin="miter"
          initial={still ? false : { pathLength: 0 }}
          animate={{ pathLength: 1, opacity: searching && !still ? [0.3, 1, 0.3] : 1 }}
          transition={searching && !still ? { duration: 4, delay: i * 0.09, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.8, delay: i * 0.035, ease: [0.2, 0.8, 0.2, 1] }}
        />
      ))}
      <motion.path d="M804 27H603v123H395v146H187v154H-12" stroke="#B7A1FF" strokeWidth="72"
        initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, delay: 0.25, ease: [0.2, 0.8, 0.2, 1] }} />
      <motion.path d="M804 27H603v123H395v146H187v154H-12" stroke="#121212" strokeWidth="3"
        initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, delay: 0.25 }} />
      <motion.path d="M-12 70h200v123h208v146h208v155" stroke="#FF784E" strokeWidth="72"
        initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, delay: 0.4, ease: [0.2, 0.8, 0.2, 1] }} />
      <motion.path d="M-12 70h200v123h208v146h208v155" stroke="#121212" strokeWidth="3"
        initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, delay: 0.4 }} />
    </svg>
  );
}
