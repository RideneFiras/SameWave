import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ConceptHeader, ConnectionAction, EmailSwitch, FestivalRibbon, sharedMusic, useInstantReveal, type ConceptScreen } from './shared';
import './e.css';

export function ConceptE({ screen }: { screen: ConceptScreen }) {
  return (
    <div className={`ce ce--${screen}`}>
      <a className="ce__skip" href="#ce-main">Skip to content</a>
      <ConceptHeader concept="e" screen={screen} />
      {screen === 'landing' ? <Landing /> : screen === 'waiting' ? <Waiting /> : <Reveal />}
      <footer className="ce__footer"><span>Music is the meeting point.</span><span>{screen === 'landing' ? 'Not affiliated with Spotify' : 'Design preview · Fictional music data'}</span></footer>
    </div>
  );
}

function Landing() {
  return (
    <main id="ce-main">
      <section className="ce__poster">
        <p className="ce__eyebrow">For the beautifully music-obsessed</p>
        <h1>Different lives.<br />Same soundtrack.</h1>
        <figure className="ce__poster-art"><FestivalRibbon /><figcaption>Separate rhythms. Shared obsession.</figcaption></figure>
        <div className="ce__poster-bottom">
          <p>Somewhere in the world, someone listens just like you. Find them.</p>
          <Link to="/concepts/e/waiting" className="ce__button">Find my music twin</Link>
        </div>
        <span className="ce__edge-note" aria-hidden="true">A connection worth turning up.</span>
      </section>
      <section className="ce__afterparty" aria-label="How it works">
        <h2>Bring your top 5.<br />Find your overlap.</h2>
        <div><p>Artists. Songs. Genres. Type yours in, or read your own year-in-music screenshots on your device.</p><p>We check new listeners as they join. You stay anonymous until you both choose to connect.</p><Link className="ce__text-link" to="/concepts/e/reveal">See the fictional reveal</Link></div>
      </section>
    </main>
  );
}

function Waiting() {
  const [active, setActive] = useState(true);
  return (
    <main id="ce-main" className="ce__waiting">
      <section className="ce__wait-poster">
        <div className="ce__wait-heading"><p className="ce__eyebrow">{active ? 'Your discovery is on' : 'Discovery paused'}</p><h1>The other half<br />of your playlist<br />is out there.</h1></div>
        <div className="ce__wait-art"><FestivalRibbon searching paused={!active} /></div>
        <div className="ce__wait-caption"><span>YOUR TASTE</span><span>AN OPEN POSSIBILITY</span></div>
      </section>
      <section className="ce__wait-details">
        <p className="ce__eyebrow">{active ? 'You’re in the mix' : 'A moment of quiet'}</p>
        <h2>{active ? 'Let it find you.' : 'On your own time.'}</h2>
        <p>{active ? 'No need to keep this open. We compare your music with new listeners as they join.' : 'Your list is still here. Resume discovery when you want to find a match.'}</p>
        <EmailSwitch prefix="ce" />
        <button className="ce__outline-button" onClick={() => setActive(!active)}>{active ? 'Pause discovery' : 'Resume discovery'}</button>
        <div className="ce__taste"><p className="ce__eyebrow">Your starting point</p><p>Petra Corvin<br />Halden Row<br />The Low Tides</p></div>
        <Link className="ce__text-link" to="/concepts/e/reveal">Preview a fictional match</Link>
      </section>
    </main>
  );
}

function Reveal() {
  const instant = useInstantReveal();
  const [replay, setReplay] = useState(0);
  return (
    <main id="ce-main" className="ce__reveal">
      <div className="ce__story-toolbar"><span>Fictional match · Your shared music</span><button className="ce__text-button" onClick={() => setReplay(replay + 1)}>Replay</button></div>
      <div className="ce__reveal-layout" key={replay}>
        <section className="ce__result-poster" aria-labelledby="ce-match-title">
          <div className="ce__story-progress" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i}><motion.i initial={instant ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.65, delay: i * 0.75 }} /></span>)}</div>
          <div className="ce__result-art" aria-hidden="true"><FestivalRibbon instant={instant} /></div>
          {!instant && <motion.div className="ce__story-intro" aria-hidden="true" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.95, duration: 0.25 }}><p className="ce__eyebrow">Wait for it.</p><p>Your music<br />just found<br />an echo.</p></motion.div>}
          <motion.div className="ce__result-type" initial={instant ? false : { opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.15, duration: 0.65, ease: [0.2, 0.8, 0.2, 1] }}>
            <p className="ce__eyebrow">You have a lot on repeat.</p>
            <div className="ce__score" aria-label="87 out of 100">87<span>/100</span></div>
            <h1 id="ce-match-title">A very good<br />kind of same.</h1>
            <p className="ce__score-caption">Music similarity. Human possibility.</p>
          </motion.div>
        </section>
        <motion.section className="ce__tracklist" initial={instant ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.95, duration: 0.5 }} aria-label="Music shared with an anonymous listener">
          <div className="ce__anonymous"><p className="ce__eyebrow">On the other side</p><h2>Anonymous listener</h2><p>The introduction can wait. Start here.</p></div>
          <div className="ce__artist-list"><h3>Your shared headliners</h3>{sharedMusic.artists.map((artist) => <p key={artist}>{artist}</p>)}</div>
          <div className="ce__song-list"><h3>The songs that cross over</h3>{sharedMusic.songs.map((song, i) => <div key={song.title}><span className="ce__track-number">0{i + 1}</span><p>{song.title}<span>{song.artist}</span></p><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6m6-10v14m6-12v10m6-6v2" /></svg></div>)}</div>
          <p className="ce__genres">{sharedMusic.genres.join(' / ')}</p>
          <p className="ce__score-note">Based on shared music, not a prediction of connection.</p>
          <ConnectionAction prefix="ce" />
        </motion.section>
      </div>
    </main>
  );
}
