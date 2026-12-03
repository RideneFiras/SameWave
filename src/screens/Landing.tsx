import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { TwoSignals } from '../components/Signals';
import { Kicker, LinkButton } from '../components/ui';
import { useApp } from '../state/AppContext';
import { recordVisit } from '../lib/visit';

const STEPS = [
  [
    'Add your year',
    'Type your top artists and songs, or read your own Wrapped screenshots on your device.',
  ],
  [
    'Leave it running',
    'We compare your list with listeners as they join. A match appears when there is enough in common.',
  ],
  [
    'Connect if you both agree',
    'Start with shared music. Choose what to share only when you both want to connect.',
  ],
] as const;

export function Landing() {
  const { backend, session, me } = useApp();

  useEffect(() => {
    // One aggregate, bot-filtered visit per browser session. No identifier is stored.
    recordVisit(backend);
  }, [backend]);

  if (session && me?.profile) return <Navigate to="/waiting" replace />;

  return (
    <Shell>
      <section className="hero">
        <div className="hero__copy">
          <Kicker>Good music finds good company</Kicker>
          <h1 className="hero__head">
            <span>Different lives.</span>
            <span>Same soundtrack.</span>
          </h1>
          <p className="hero__lede">
            Somewhere in the world, someone listens just like you. Find them.
          </p>
          <div className="hero__cta">
            <LinkButton to={session ? '/onboarding' : '/start'} className="btn--large">
              Find my music twin
            </LinkButton>
            <span className="hero__aside">Free to start. Adults only.</span>
          </div>
        </div>
        <figure className="hero__fig">
          <TwoSignals resonance={0.74} title="Two records meeting through music" />
          <figcaption>Two worlds. One very good overlap.</figcaption>
        </figure>
      </section>
      <section className="steps" aria-labelledby="how-h">
        <h2 id="how-h" className="h2">
          Bring your top five.
        </h2>
        <ol role="list">
          {STEPS.map(([title, body]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="honest" aria-labelledby="honest-h">
        <div className="honest__head">
          <Kicker>Your music. Your choice.</Kicker>
          <h2 id="honest-h" className="h2">
            The music first.
            <br />
            The introduction later.
          </h2>
        </div>
        <p>
          Your name and handle stay private until you both agree to connect. You choose what to
          share and can stop at any time. Screenshots are read on your device and never uploaded.
        </p>
      </section>
      <section className="faq" aria-labelledby="faq-h">
        <h2 id="faq-h" className="h2">
          Questions
        </h2>
        <details>
          <summary>Can I find out who my Spotify Audio Twin is?</summary>
          <p>
            Not through Spotify: it shows that a twin exists, not who they are. Audio Twin finder sites only work if
            that one person signs up on the same site. Samewave matches you with everyone close to your taste instead.{' '}
            <a href="/audio-twin/">Read the full guide</a>.
          </p>
        </details>
        <details>
          <summary>Do I need to log in with Spotify?</summary>
          <p>No. You sign in with Google and add your own top 5. Screenshots are read on your phone and never uploaded.</p>
        </details>
        <details>
          <summary>Who can see my name?</summary>
          <p>Nobody, until you and the other listener both accept. You choose which socials to share, one by one.</p>
        </details>
        <details>
          <summary>Is it free?</summary>
          <p>Yes. Matching and connections are free and unlimited, with no ads.</p>
        </details>
      </section>
      <section className="closing">
        <p className="closing__line">Your kind of listener is out there.</p>
        <LinkButton to={session ? '/onboarding' : '/start'}>Find my music twin</LinkButton>
      </section>
    </Shell>
  );
}
