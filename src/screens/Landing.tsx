import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { TwoSignals } from '../components/Signals';
import { Kicker, LinkButton } from '../components/ui';
import { LIMITS } from '../lib/contracts';
import { useApp } from '../state/AppContext';

const STEPS = [
  [
    'Add your year',
    'Type your top artists and songs, or read them from your own Wrapped screenshots. The reading happens on your device; the images never leave it.',
  ],
  [
    'Leave it running',
    'Each listener who joins is compared with your list. There is no feed and nobody to browse. If no one fits yet, we say so.',
  ],
  [
    'Connect if you both agree',
    'A match is a score and the music you share, nothing else. Names and handles appear only after both of you choose to share them.',
  ],
] as const;

const QUESTIONS = [
  [
    'Is this my official Audio Twin?',
    'No. Samewave cannot see who Spotify paired you with and does not try to. It compares the lists people enter here and finds whoever is closest among them.',
  ],
  [
    'Do you connect to my Spotify account?',
    'No. There is no Spotify login and no access to your account. You type your list or read it from your own screenshots.',
  ],
  [
    'What does a match see about me?',
    'A similarity score and the artists, songs and genres you have in common. Your nickname, a social handle or your full list are shared only if you choose to, and you can take that back.',
  ],
  [
    'What does it cost?',
    `Searching is free. You can make ${LIMITS.freeConnections} connections for free; a connection only counts when the other listener accepts.`,
  ],
] as const;

export function Landing() {
  const { backend, session, me } = useApp();

  useEffect(() => {
    // One aggregate visit count per browser session. No identifier is stored.
    if (sessionStorage.getItem('samewave.visit')) return;
    sessionStorage.setItem('samewave.visit', '1');
    void backend.trackEvent('visit').catch(() => undefined);
  }, [backend]);

  if (session && me?.profile) return <Navigate to="/waiting" replace />;

  return (
    <Shell>
      <section className="hero">
        <div className="hero__copy">
          <Kicker>For listeners who got their year in review</Kicker>
          <h1 className="hero__head">
            Someone out there shares your <em>soundtrack.</em>
          </h1>
          <p className="hero__lede">
            Add your top artists and songs once. When a listener with the same habits joins, we tell
            you both. You stay anonymous until you each say otherwise.
          </p>
          <div className="hero__cta">
            <LinkButton to={session ? '/onboarding' : '/start'} className="btn--large">
              Start your search
            </LinkButton>
            <span className="hero__aside">Free. Two minutes. Adults only.</span>
          </div>
        </div>
        <figure className="hero__fig">
          <TwoSignals resonance={0.74} title="Two waveforms drawing close to the same shape" />
          <figcaption>Fig. 1 — Two listeners, nearly in phase. Illustration, not real data.</figcaption>
        </figure>
      </section>

      <section className="steps" aria-labelledby="how-h">
        <h2 id="how-h" className="visually-hidden">
          How it works
        </h2>
        <ol role="list">
          {STEPS.map(([title, body], i) => (
            <li key={title}>
              <span className="steps__n" aria-hidden="true">
                0{i + 1}
              </span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="honest" aria-labelledby="honest-h">
        <div className="honest__head">
          <Kicker>Plain answers</Kicker>
          <h2 id="honest-h" className="h2">
            What this is, and what it is not.
          </h2>
        </div>
        <dl className="honest__list">
          {QUESTIONS.map(([q, a]) => (
            <div key={q}>
              <dt>{q}</dt>
              <dd>{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="closing">
        <p className="closing__line">The pool is new. Early listeners wait longest and match first.</p>
        <LinkButton to={session ? '/onboarding' : '/start'}>Start your search</LinkButton>
      </section>
    </Shell>
  );
}
