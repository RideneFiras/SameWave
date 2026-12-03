import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { TunerDial } from '../components/Signals';
import { Button, ErrorState, Kicker, LinkButton, Loading, Notice, Toggle } from '../components/ui';
import type { MatchView } from '../lib/contracts';
import { THRESHOLDS } from '../lib/matching';
import { errorMessage, useApp, useLoad } from '../state/AppContext';
import { DemoPanel, QuotaLine, daysUntil, useDemoControls } from './shared';
import { EMAIL_FEATURES } from '../lib/features';
import { PushPrompt } from '../components/PushPrompt';
import { InstallPrompt } from '../components/InstallPrompt';
import { ShareNudge } from '../components/ShareNudge';

function statusText(match: MatchView): { text: string; tone: 'hot' | 'calm' | 'done' } {
  if (match.connected) return { text: 'Connected', tone: 'done' };
  const r = match.request;
  if (r?.status === 'pending') {
    const days = daysUntil(r.expiresAt);
    return r.direction === 'incoming'
      ? { text: `Wants to connect · ${days} day${days === 1 ? '' : 's'} to answer`, tone: 'hot' }
      : { text: 'Request sent · waiting for an answer', tone: 'calm' };
  }
  if (r?.status === 'declined' && r.direction === 'outgoing')
    return { text: 'Not this time', tone: 'calm' };
  if (r?.status === 'expired') return { text: 'Request expired', tone: 'calm' };
  if (match.score < THRESHOLDS.dashboard) return { text: 'Small overlap', tone: 'calm' };
  return { text: 'New signal', tone: 'hot' };
}

function sharedSummary(match: MatchView): string {
  const { artists, tracks, genres } = match.evidence;
  const parts = [
    artists.shared.length
      ? `${artists.shared.length} artist${artists.shared.length === 1 ? '' : 's'}`
      : '',
    tracks.shared.length
      ? `${tracks.shared.length} song${tracks.shared.length === 1 ? '' : 's'}`
      : '',
    genres.shared.length
      ? `${genres.shared.length} genre${genres.shared.length === 1 ? '' : 's'}`
      : '',
  ].filter(Boolean);
  return parts.length ? `${parts.join(' · ')} in common` : 'Similar overall';
}

export function Waiting() {
  const { backend, me, refresh } = useApp();
  const matches = useLoad((b) => b.listMatches());
  const controls = useDemoControls();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoNote, setDemoNote] = useState<string | null>(null);

  if (!me?.profile) return null;
  const { profile, music } = me;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const list = matches.status === 'ready' ? matches.data : [];
  const state: 'short' | 'paused' | 'found' | 'searching' = !me.searchable
    ? 'short'
    : !profile.discoverable
      ? 'paused'
      : list.length
        ? 'found'
        : 'searching';

  const HEAD = {
    short: 'Your list is too short to search.',
    paused: 'Your search is paused.',
    found: list.some((m) => m.score >= THRESHOLDS.dashboard)
      ? list.length === 1
        ? 'One listener is on your wavelength.'
        : `${list.length} listeners are on your wavelength.`
      : list.length === 1
        ? 'Your closest listener so far.'
        : `Your ${list.length} closest listeners so far.`,
    searching: 'Your search is active.',
  }[state];

  const best = list[0]?.score ?? 0;

  return (
    <Shell theme="room">
      <div className="room">
        <section className="room__main">
          <Kicker>Your discovery · {profile.nickname}</Kicker>
          <h1 className="room__head">{HEAD}</h1>

          <div className="glass">
            <TunerDial
              position={
                state === 'found' ? 0.2 + (best / 100) * 0.7 : state === 'searching' ? 0.38 : 0.08
              }
              searching={state === 'searching'}
              locked={state === 'found'}
              readout={
                {
                  short: 'Standby · list incomplete',
                  paused: 'Standby · discovery off',
                  found: 'Signal found',
                  searching: 'Listening for a compatible signal',
                }[state]
              }
            />
          </div>

          {state === 'short' ? (
            <div className="room__body">
              <p className="room__lede">
                Matching needs at least five artists or five songs. Add a few more and the search
                starts by itself.
              </p>
              <LinkButton to="/profile">Finish your list</LinkButton>
            </div>
          ) : null}

          {state === 'paused' ? (
            <div className="room__body">
              <p className="room__lede">
                While discovery is off, your list is not compared with anyone and you do not appear
                as a match. Existing connections are unaffected.
              </p>
              <Button busy={busy} onClick={() => void run(() => backend.setDiscoverable(true))}>
                Resume my search
              </Button>
            </div>
          ) : null}

          {state === 'searching' ? (
            <div className="room__body">
              {matches.status === 'loading' ? (
                <Loading label="Checking for signals" />
              ) : matches.status === 'error' ? (
                <ErrorState code={matches.code} retry={matches.retry} />
              ) : (
                <>
                  <p className="room__lede">
                    No match yet, and that is completely normal. Your list is saved and compared with every
                    new listener who joins, so your matches can arrive at any time.
                  </p>
                  <p className="room__sub">
                    You do not need to keep this page open or check back.
                    {EMAIL_FEATURES && profile.emailAlerts ? ' We will email you about a strong match.' : ''}
                  </p>
                  <ShareNudge
                    title="Your music twin might be one share away"
                    text="Every person who joins is a new chance of a match. Put your card on your story and see who listens like you."
                    cta={'Share "looking for my music twin"'}
                  />
                  <InstallPrompt />
                  <PushPrompt />
                  <div className="actions">
                    <LinkButton to="/profile" variant="ghost">
                      Edit your list
                    </LinkButton>
                  </div>
                </>
              )}
            </div>
          ) : null}

          {state === 'found' ? (
            <>
              <InstallPrompt />
              <PushPrompt />
              <div className="found-invite">
                <p>Your music has company. Open a match to hear what you have in common.</p>
                <LinkButton to={`/matches/${list[0]!.matchId}`}>Open your match</LinkButton>
              </div>
              <ShareNudge
                title="Bring more listeners in"
                text="The more people join, the more matches you get. Share your match or your card on your story."
                cta="Share on my story"
              />
            </>
          ) : null}

          {state === 'found' ? (
            <ul className="signals-list" role="list">
              {list.map((match) => {
                const status = statusText(match);
                return (
                  <li key={match.matchId}>
                    <Link to={`/matches/${match.matchId}`} className="signal-card">
                      <span className="signal-card__score">
                        <b>{match.score}</b>
                        <small>/100</small>
                      </span>
                      <span className="signal-card__body">
                        <span className={`signal-card__status signal-card__status--${status.tone}`}>
                          {status.text}
                        </span>
                        <span className="signal-card__title">Anonymous listener</span>
                        <span className="signal-card__meta">{sharedSummary(match)}</span>
                      </span>
                      <span className="signal-card__go" aria-hidden="true">
                        →
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {error ? (
            <Notice tone="error" role="alert">
              {error}
            </Notice>
          ) : null}
        </section>

        <aside className="room__side" aria-label="Your search settings">
          <dl className="facts">
            <div>
              <dt>Your list</dt>
              <dd>
                {music.artists.length} artists · {music.tracks.length} songs · {music.genres.length}{' '}
                genres
              </dd>
            </div>
          </dl>
          <Toggle
            label="Discovery"
            description="Compare my list with new listeners."
            checked={profile.discoverable}
            disabled={busy}
            onChange={(v) => void run(() => backend.setDiscoverable(v))}
          />
          {EMAIL_FEATURES ? (
            <Toggle
              label="Email alert"
              description="One email when a strong match appears."
              checked={profile.emailAlerts}
              disabled={busy}
              onChange={(v) => void run(() => backend.setEmailAlerts(v))}
            />
          ) : null}
          <QuotaLine entitlement={me.entitlement} />
          {state === 'found' ? (
            <div className="actions">
              <LinkButton to="/card" variant="ghost" small>
                Share your card
              </LinkButton>
              <LinkButton to="/profile" variant="ghost" small>
                Edit your list
              </LinkButton>
            </div>
          ) : null}
        </aside>
      </div>

      {controls ? (
        <DemoPanel>
          {(
            [
              ['close', 'A close listener joins'],
              ['similar', 'A similar listener joins'],
              ['different', 'A different listener joins'],
            ] as const
          ).map(([kind, label]) => (
            <Button
              key={kind}
              variant="ghost"
              small
              disabled={busy || !me.searchable}
              onClick={() =>
                void run(async () => {
                  const result = await controls.listenerJoins(kind);
                  setDemoNote(
                    result.matched
                      ? `They scored ${result.score} against your list: a match.`
                      : result.score === null
                        ? 'They joined. Too little in common to compare, so nothing is shown.'
                        : `They joined and scored ${result.score}: below ${THRESHOLDS.dashboard}, so nothing is shown.`,
                  );
                })
              }
            >
              {label}
            </Button>
          ))}
          <Button
            variant="quiet"
            small
            disabled={busy}
            onClick={() => void run(() => controls.advanceDays(7))}
          >
            Skip 7 days
          </Button>
          <Button variant="quiet" small disabled={busy} onClick={() => void controls.reset()}>
            Reset demo
          </Button>
          {demoNote ? (
            <p className="demo-panel__result" role="status">
              {demoNote}
            </p>
          ) : null}
        </DemoPanel>
      ) : null}
    </Shell>
  );
}
