import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ConceptHeader, ConnectionAction, EmailSwitch, sharedMusic, TwinRecords, useInstantReveal, type ConceptScreen } from './shared';
import './d.css';

export function ConceptD({ screen }: { screen: ConceptScreen }) {
  return (
    <div className={`cd cd--${screen}`}>
      <a className="cd__skip" href="#cd-main">Skip to content</a>
      <ConceptHeader concept="d" screen={screen} />
      {screen === 'landing' ? <Landing /> : screen === 'waiting' ? <Waiting /> : <Reveal />}
      <footer className="cd__footer">
        <span>{screen === 'landing' ? 'Independent music. Unexpected connection.' : 'Design preview · Fictional music data'}</span>
        <span>{screen === 'landing' ? 'Not affiliated with Spotify' : 'Your identity is yours to share.'}</span>
      </footer>
    </div>
  );
}

function Landing() {
  const reduced = useReducedMotion();
  return (
    <main id="cd-main">
      <section className="cd__hero">
        <div className="cd__hero-copy">
          <p className="cd__eyebrow"><span className="cd__tiny-record" aria-hidden="true" /> Good music finds good company</p>
          <h1>{['Different lives.', 'Same soundtrack.'].map((line, i) => (
            <span className="cd__line" key={line}><motion.span initial={reduced ? false : { y: '110%' }} animate={{ y: 0 }} transition={{ duration: 0.7, delay: 0.1 + i * 0.1, ease: [0.2, 0.8, 0.2, 1] }}>{line}</motion.span></span>
          ))}</h1>
          <p className="cd__intro">Somewhere in the world, someone listens just like you. Find them.</p>
          <div className="cd__hero-actions">
            <Link className="cd__button" to="/concepts/d/waiting">Find my music twin</Link>
            <span>Free to start. Just bring your top 5.</span>
          </div>
        </div>
        <figure className="cd__hero-art">
          <TwinRecords />
          <figcaption>Two worlds. One very good overlap.</figcaption>
        </figure>
      </section>
      <section className="cd__liner" aria-label="How Samewave works">
        <h2>Your year.<br />Someone else’s too.</h2>
        <p>Add your top 5 artists, songs and genres. Type them in, or read your own year-in-music screenshots on your device.</p>
        <p>We compare your music when new listeners join. Find a match, then connect only if you both say yes.</p>
        <Link className="cd__text-link" to="/concepts/d/reveal">Take a peek at a match</Link>
      </section>
    </main>
  );
}

function Waiting() {
  const [active, setActive] = useState(true);
  return (
    <main id="cd-main" className="cd__waiting">
      <div className="cd__wait-copy">
        <p className="cd__eyebrow">{active ? 'Discovery is on' : 'Discovery is paused'}</p>
        <h1>Your music<br />is out there.</h1>
        <p className="cd__intro">{active ? 'Your list is in. We’ll compare it with new listeners as they join.' : 'Take your time. Resume whenever you’re ready to be discovered.'}</p>
        <EmailSwitch prefix="cd" />
        <button className="cd__text-button" onClick={() => setActive(!active)}>{active ? 'Pause discovery' : 'Resume discovery'}</button>
      </div>
      <figure className="cd__search-art">
        <TwinRecords searching paused={!active} />
        <figcaption>{active ? 'Waiting for your kind of listener.' : 'Your search is taking a breather.'}</figcaption>
      </figure>
      <div className="cd__your-side">
        <span className="cd__side-label">Your side of the record</span>
        <p>Petra Corvin <span> / </span> Halden Row <span> / </span> The Low Tides</p>
        <Link to="/concepts/d/reveal" className="cd__text-link">Preview a fictional match</Link>
      </div>
    </main>
  );
}

function Reveal() {
  const instant = useInstantReveal();
  const [replay, setReplay] = useState(0);
  return (
    <main id="cd-main" className="cd__reveal">
      <div className="cd__reveal-top"><p className="cd__eyebrow">A shared frequency · Fictional match</p><button className="cd__text-button" onClick={() => setReplay(replay + 1)}>Replay</button></div>
      <div className="cd__reveal-grid" key={replay}>
        <section className="cd__score-scene" aria-labelledby="cd-match-title">
          <div className="cd__score-art" aria-hidden="true"><TwinRecords instant={instant} /></div>
          {!instant && <motion.p className="cd__build-up" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 1.25, times: [0, 0.15, 0.65, 1] }}>Different worlds.<br />Closer than you think.</motion.p>}
          <motion.div className="cd__score-lockup" initial={instant ? false : { opacity: 0, y: 45, scale: 0.75 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 115, damping: 16, delay: 1.15 }}>
            <p className="cd__eyebrow">Your music overlap</p>
            <div className="cd__score" aria-label="87 out of 100">87<span>/100</span></div>
            <h1 id="cd-match-title">That’s your kind<br />of listener.</h1>
          </motion.div>
        </section>
        <motion.section className="cd__shared" initial={instant ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 1.85 }} aria-label="Shared music with an anonymous listener">
          <div className="cd__anonymous"><span className="cd__anonymous-mark" aria-hidden="true"><i /><i /></span><div><h2>Anonymous listener</h2><p>Different life. Familiar favourites.</p></div></div>
          <div className="cd__shared-group"><h3>Artists you both come back to</h3><ul role="list">{sharedMusic.artists.map((artist) => <li key={artist}>{artist}</li>)}</ul></div>
          <div className="cd__shared-group cd__songs"><h3>Songs on both sides</h3>{sharedMusic.songs.map((song) => <p key={song.title}>{song.title}<span>{song.artist}</span></p>)}</div>
          <div className="cd__genres">{sharedMusic.genres.map((genre) => <span key={genre}>{genre}</span>)}</div>
          <p className="cd__score-note">A music similarity score, not a prediction about you.</p>
          <ConnectionAction prefix="cd" />
        </motion.section>
      </div>
    </main>
  );
}
