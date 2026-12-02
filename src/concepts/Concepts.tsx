/**
 * Design exploration only. Three materially different directions for the
 * landing and waiting screens, rendered with the same copy and demo data.
 * Loaded only in development (see App.tsx) and excluded from production builds.
 */
import { TunerDial, TwoSignals, Wordmark } from '../components/Signals';
import './concepts.css';

const STEPS = [
  ['Add your year', 'Type your top artists and songs, or read them from your own Wrapped screenshots on your device.'],
  ['Leave it running', 'We compare your list with each listener who joins after you. No feed, no browsing.'],
  ['Connect if you both agree', 'A match stays anonymous until both of you choose what to share.'],
] as const;

const HEADLINE = 'Someone out there shares your soundtrack.';
const DISCLAIMER = 'Samewave is an independent project. It is not affiliated with or endorsed by Spotify.';

export function ConceptA({ screen }: { screen: 'landing' | 'waiting' }) {
  if (screen === 'waiting') {
    return (
      <div className="ca ca--room" data-theme="room">
        <header className="ca__mast">
          <Wordmark />
          <span className="ca__issue">Demo data</span>
        </header>
        <main className="ca__wait">
          <p className="ca__kicker">No. 02 — Waiting room</p>
          <h1 className="ca__waithead">Your search is active.</h1>
          <TunerDial position={0.37} searching readout="Listening for a compatible signal" />
          <p className="ca__lede">
            Nobody close enough has joined yet. That is normal this early. We will check each new
            listener against your list and tell you if one fits.
          </p>
          <dl className="ca__facts">
            <div>
              <dt>Your list</dt>
              <dd>5 artists · 5 songs · 3 genres</dd>
            </div>
            <div>
              <dt>Email alert</dt>
              <dd>Off</dd>
            </div>
            <div>
              <dt>Discovery</dt>
              <dd>On</dd>
            </div>
          </dl>
          <div className="ca__actions">
            <button className="ca__btn">Share your card</button>
            <button className="ca__btn ca__btn--ghost">Edit your list</button>
          </div>
        </main>
      </div>
    );
  }
  return (
    <div className="ca">
      <header className="ca__mast">
        <Wordmark />
        <span className="ca__issue">Vol. 1 — Listener edition</span>
      </header>
      <main>
        <section className="ca__hero">
          <p className="ca__kicker">No. 01 — The premise</p>
          <h1 className="ca__head">
            Someone out there shares your <em>soundtrack.</em>
          </h1>
          <div className="ca__herogrid">
            <div>
              <p className="ca__lede">
                Add your top artists and songs once. When a listener with the same habits joins, we
                tell you both. You stay anonymous until you each say otherwise.
              </p>
              <a className="ca__btn" href="#start">
                Start your search
              </a>
            </div>
            <figure className="ca__fig">
              <TwoSignals resonance={0.72} title="Two waveforms drawing close to the same shape" />
              <figcaption>Fig. 1 — Two listeners, nearly in phase. Illustration, not real data.</figcaption>
            </figure>
          </div>
        </section>
        <section className="ca__steps" aria-label="How it works">
          <ol role="list">
            {STEPS.map(([title, body], i) => (
              <li key={title}>
                <span className="ca__num">0{i + 1}</span>
                <h2>{title}</h2>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>
        <footer className="ca__foot">{DISCLAIMER}</footer>
      </main>
    </div>
  );
}

export function ConceptB({ screen }: { screen: 'landing' | 'waiting' }) {
  return (
    <div className="cb" data-theme="room">
      <header className="cb__top">
        <Wordmark />
        <span className="cb__lamp">
          <i /> {screen === 'waiting' ? 'Search active' : 'Standby'}
        </span>
      </header>
      <main className="cb__panel">
        <div className="cb__glass">
          <TunerDial position={screen === 'waiting' ? 0.41 : 0.63} searching={screen === 'waiting'} />
          <div className="cb__scope">
            <TwoSignals resonance={screen === 'waiting' ? 0.25 : 0.8} />
          </div>
        </div>
        {screen === 'landing' ? (
          <>
            <h1 className="cb__head">{HEADLINE}</h1>
            <p className="cb__lede">
              Tune in once with your top artists and songs. If a listener on your frequency joins,
              both of you get a signal. Nothing is shared until you both agree.
            </p>
            <a className="cb__btn" href="#start">
              Start your search
            </a>
            <ol className="cb__steps" role="list">
              {STEPS.map(([title, body], i) => (
                <li key={title}>
                  <span>CH {i + 1}</span>
                  <h2>{title}</h2>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <h1 className="cb__head cb__head--sm">Your search is active.</h1>
            <p className="cb__lede">
              No compatible listener yet. We check each new arrival against your list and alert you
              if one fits. The dial is decoration; nothing is being scanned live.
            </p>
            <div className="cb__meters">
              <div>
                <span>List</span>
                <b>5 · 5 · 3</b>
              </div>
              <div>
                <span>Email alert</span>
                <b>Off</b>
              </div>
              <div>
                <span>Discovery</span>
                <b>On</b>
              </div>
            </div>
            <div className="cb__row">
              <button className="cb__btn">Share your card</button>
              <button className="cb__btn cb__btn--ghost">Edit list</button>
            </div>
          </>
        )}
        <p className="cb__foot">{DISCLAIMER}</p>
      </main>
    </div>
  );
}

export function ConceptC({ screen }: { screen: 'landing' | 'waiting' }) {
  return (
    <div className={`cc ${screen === 'waiting' ? 'cc--wait' : ''}`}>
      <header className="cc__top">
        <Wordmark />
        <span>{screen === 'waiting' ? 'Demo data' : 'One night only / every night'}</span>
      </header>
      <main>
        <div className="cc__stage">
          <svg className="cc__rings" viewBox="0 0 400 400" aria-hidden="true">
            {[190, 160, 130, 100, 70, 40].map((r) => (
              <circle key={r} cx="150" cy="200" r={r} />
            ))}
            {[190, 160, 130, 100, 70, 40].map((r) => (
              <circle key={`b${r}`} cx="250" cy="200" r={r} className="b" />
            ))}
          </svg>
          {screen === 'landing' ? (
            <h1 className="cc__head">
              <span>Someone</span>
              <span>out there</span>
              <span>shares your</span>
              <span className="cc__hit">soundtrack.</span>
            </h1>
          ) : (
            <h1 className="cc__head">
              <span>Your</span>
              <span>search</span>
              <span className="cc__hit">is active.</span>
            </h1>
          )}
        </div>
        {screen === 'landing' ? (
          <div className="cc__under">
            <p className="cc__lede">
              Bring your top artists and songs. If a listener with the same year joins, you both
              hear about it. Anonymous until you both agree.
            </p>
            <a className="cc__btn" href="#start">
              Start your search
            </a>
            <ol className="cc__steps" role="list">
              {STEPS.map(([title, body], i) => (
                <li key={title}>
                  <b>{i + 1}</b>
                  <div>
                    <h2>{title}</h2>
                    <p>{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <div className="cc__under">
            <p className="cc__lede">
              Nobody close enough has joined yet. We check each new listener against your list and
              alert you if one fits.
            </p>
            <ul className="cc__chips" role="list">
              <li>5 artists · 5 songs · 3 genres</li>
              <li>Email alert off</li>
              <li>Discovery on</li>
            </ul>
            <div className="cc__row">
              <button className="cc__btn">Share your card</button>
              <button className="cc__btn cc__btn--ghost">Edit your list</button>
            </div>
          </div>
        )}
        <p className="cc__foot">{DISCLAIMER}</p>
      </main>
    </div>
  );
}
