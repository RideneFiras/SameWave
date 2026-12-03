import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { MatchReveal } from '../components/MatchReveal';
import { TwoSignals } from '../components/Signals';
import { Button, Dialog, ErrorState, Kicker, LinkButton, Loading, Notice } from '../components/ui';
import {
  SOCIAL_PLATFORMS,
  socialField,
  type ConnectionView,
  type MatchView,
  type ReportReason,
  type ShareField,
  type SocialPlatform,
} from '../lib/contracts';
import { THRESHOLDS, WEIGHTS } from '../lib/matching';
import { errorCode, errorMessage, useApp, useLoad } from '../state/AppContext';
import {
  ActionError,
  DemoPanel,
  PLATFORM_LABEL,
  QuotaLine,
  SharingChooser,
  creditsLeft,
  daysUntil,
  formatDate,
  listFields,
  useDemoControls,
} from './shared';

const REASONS: [ReportReason, string][] = [
  ['harassment', 'Harassment or threats'],
  ['spam', 'Spam or selling something'],
  ['impersonation', 'Pretending to be someone else'],
  ['underage', 'Seems to be under 18'],
  ['other', 'Something else'],
];

function Evidence({ match }: { match: MatchView }) {
  const rows = [
    ['Artists', match.evidence.artists, WEIGHTS.artists],
    ['Songs', match.evidence.tracks, WEIGHTS.tracks],
    ['Genres', match.evidence.genres, WEIGHTS.genres],
  ] as const;
  return (
    <section className="evidence" aria-labelledby="evidence-h">
      <h2 id="evidence-h" className="h3">
        What you have in common
      </h2>
      <div className="evidence__grid">
        {rows.map(([label, cat]) => (
          <div key={label} className="evidence__col">
            <p className="evidence__label">
              <span>{label}</span>
              <span>
                {cat.similarity === null ? 'not compared' : `${Math.round(cat.similarity * 100)}%`}
              </span>
            </p>
            <span className="meter" aria-hidden="true">
              <i style={{ width: `${Math.round((cat.similarity ?? 0) * 100)}%` }} />
            </span>
            {cat.shared.length ? (
              <ul role="list">
                {cat.shared.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            ) : (
              <p className="evidence__none">
                {cat.similarity === null
                  ? 'One of you did not list enough.'
                  : 'Nothing shared here.'}
              </p>
            )}
          </div>
        ))}
      </div>
      <details className="how">
        <summary>How this score is worked out</summary>
        <p>
          It is an estimate from the two lists entered here, nothing more. Shared entries count for
          more the higher both of you ranked them. Artists weigh {WEIGHTS.artists * 100}%, songs{' '}
          {WEIGHTS.tracks * 100}% and genres {WEIGHTS.genres * 100}%; a category one of you left
          short is left out.
          {match.evidence.capped
            ? ' Only one of artists and songs could be compared here, so the score is capped at 80.'
            : ''}{' '}
          Scoring method {match.algorithmVersion}.
        </p>
      </details>
    </section>
  );
}

function Asks({ connection, onDone }: { connection: ConnectionView; onDone: () => void }) {
  const { backend, me } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const theirs =
    connection.theirs.socials ?? (connection.theirs.social ? [connection.theirs.social] : []);
  const visible = new Set(theirs.map((c) => c.platform));
  const asked = new Set(connection.myAsks ?? []);
  const mineSocials = me?.socials ?? [];
  const sharing = (p: SocialPlatform) =>
    connection.mine.includes('social') || connection.mine.includes(socialField(p));
  const incoming = (connection.asksToMe ?? []).filter((p) => !sharing(p));

  async function act(key: string, action: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await action();
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="asks">
      {incoming.map((p) => {
        const have = mineSocials.some((c) => c.platform === p);
        return (
          <div key={p} className="asks__incoming" role="status">
            <p>
              They would like your <b>{PLATFORM_LABEL[p]}</b>. Share it only if you want to.
            </p>
            {have ? (
              <Button
                small
                busy={busy === `share-${p}`}
                onClick={() =>
                  void act(`share-${p}`, () =>
                    backend.updateSharing(connection.matchId, [
                      ...new Set([
                        ...(connection.mine.length ? connection.mine : ['nickname' as ShareField]),
                        socialField(p),
                      ]),
                    ]),
                  )
                }
              >
                Share my {PLATFORM_LABEL[p]}
              </Button>
            ) : (
              <LinkButton small to="/settings" variant="ghost">
                Add your {PLATFORM_LABEL[p]} in settings
              </LinkButton>
            )}
          </div>
        );
      })}
      <p className="asks__label">Ask them for a social</p>
      <div className="asks__chips">
        {SOCIAL_PLATFORMS.filter((p) => !visible.has(p) && p !== 'other').map((p) =>
          asked.has(p) ? (
            <span key={p} className="asks__chip asks__chip--done">
              Asked for {PLATFORM_LABEL[p]}
            </span>
          ) : (
            <Button
              key={p}
              small
              variant="ghost"
              busy={busy === `ask-${p}`}
              onClick={() => void act(`ask-${p}`, () => backend.askSocial(connection.matchId, p))}
            >
              {PLATFORM_LABEL[p]}
            </Button>
          ),
        )}
      </div>
      <p className="asks__fine">
        They get a notification and choose whether to share. Asking never tells you if they have
        that account.
      </p>
      {error ? (
        <p className="asks__fine" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Revealed({ connection }: { connection: ConnectionView }) {
  const { nickname, social, topLists } = connection.theirs;
  const socials = connection.theirs.socials ?? (social ? [social] : []);
  const nothing = !nickname && socials.length === 0 && !topLists;
  return (
    <section className="revealed" aria-labelledby="revealed-h">
      <h2 id="revealed-h" className="h3">
        What they share with you
      </h2>
      {nothing ? (
        <p className="revealed__none">They are not sharing anything with you at the moment.</p>
      ) : (
        <dl className="facts">
          {nickname ? (
            <div>
              <dt>Nickname</dt>
              <dd className="revealed__name">{nickname}</dd>
            </div>
          ) : null}
          {socials.map((c) => (
            <div key={c.platform}>
              <dt>{PLATFORM_LABEL[c.platform]}</dt>
              <dd className="revealed__handle">{c.handle}</dd>
            </div>
          ))}
        </dl>
      )}
      {topLists ? (
        <div className="revealed__lists">
          <div>
            <p className="evidence__label">Their artists</p>
            <ol>
              {topLists.artists.map((a) => (
                <li key={a.name}>{a.name}</li>
              ))}
            </ol>
          </div>
          <div>
            <p className="evidence__label">Their songs</p>
            <ol>
              {topLists.tracks.map((t) => (
                <li key={`${t.title}|${t.artist}`}>
                  {t.title} <span>{t.artist}</span>
                </li>
              ))}
            </ol>
          </div>
          {topLists.genres.length ? (
            <div>
              <p className="evidence__label">Their genres</p>
              <ol>
                {topLists.genres.map((g) => (
                  <li key={g.name}>{g.name}</li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      ) : null}
      <p className="revealed__fine">
        They can stop sharing at any time, and so can you. Be kind; treat what you see here as
        private.
      </p>
    </section>
  );
}

export function Match() {
  const { matchId = '' } = useParams();
  const { backend, me, refresh } = useApp();
  const navigate = useNavigate();
  const controls = useDemoControls();
  const data = useLoad(async (b) => {
    const [matches, connections] = await Promise.all([b.listMatches(), b.listConnections()]);
    return {
      match: matches.find((m) => m.matchId === matchId) ?? null,
      connection: connections.find((c) => c.matchId === matchId) ?? null,
    };
  });

  const [fields, setFields] = useState<ShareField[]>(['nickname']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quotaHit, setQuotaHit] = useState(false);
  const [dialog, setDialog] = useState<'block' | 'report' | 'decline' | null>(null);
  const [reason, setReason] = useState<ReportReason>('harassment');
  const [details, setDetails] = useState('');
  const [reported, setReported] = useState(false);

  const connection = data.status === 'ready' ? data.data.connection : null;
  const connectedFields = connection?.mine.join(',');
  useEffect(() => {
    if (connection) setFields(connection.mine.length ? connection.mine : ['nickname']);
    // Re-sync only when the server-side sharing actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectedFields]);

  if (!me) return null;

  async function run(action: () => Promise<void>, after?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refresh();
      after?.();
    } catch (err) {
      if (errorCode(err) === 'quota_exhausted') setQuotaHit(true);
      else if (errorCode(err) === 'not_available') {
        setError('This changed while you were looking at it. The page has been updated.');
        await refresh();
      } else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (data.status === 'loading') {
    return (
      <Shell theme="room" narrow>
        <Loading label="Tuning in" />
      </Shell>
    );
  }
  if (data.status === 'error') {
    return (
      <Shell theme="room" narrow>
        <ErrorState code={data.code} retry={data.retry} />
      </Shell>
    );
  }
  const { match } = data.data;
  if (!match) {
    return (
      <Shell theme="room" narrow>
        <div className="state">
          <p className="state__title">This match is no longer available.</p>
          <p>The other listener may have changed their list, paused their search or left.</p>
          <Link className="btn btn--ghost" to="/waiting">
            Back to your search
          </Link>
        </div>
      </Shell>
    );
  }

  const request = match.request;
  const pending = request?.status === 'pending' ? request : null;
  const outOfCredits = !me.entitlement.unlimited && creditsLeft(me.entitlement) === 0;
  const sendFields = (): ShareField[] => [...new Set<ShareField>(['nickname', ...fields])];

  return (
    <Shell theme="room">
      <MatchReveal key={match.matchId} match={match} />
      <article className="match">
        <header className="match__head">
          <p className="match__back">
            <Link to="/waiting">← All signals</Link>
          </p>
          <Kicker>
            {match.connected ? 'Connected listener' : 'Anonymous listener'}
            {match.score < THRESHOLDS.dashboard ? ' · a small overlap' : ''}
          </Kicker>
          <h1 className="match__score">
            <span className="match__num">{match.score}</span>
            <span className="match__unit">
              out of 100
              <br />
              estimated similarity
            </span>
          </h1>
          <div className="glass glass--scope">
            <TwoSignals
              resonance={match.score / 100}
              animateIn
              title="Two records meeting through music"
            />
          </div>
        </header>

        <div className="match__cols">
          <Evidence match={match} />

          <section className="match__action" aria-live="polite">
            {connection ? (
              <>
                <Revealed connection={connection} />
                <Asks connection={connection} onDone={() => void refresh()} />
                <SharingChooser
                  legend="What you share with them (tick or untick, then update)"
                  value={fields}
                  onChange={setFields}
                  socials={me.socials ?? (me.contact ? [me.contact] : [])}
                  onContactSaved={() => undefined}
                  disabled={busy}
                />
                <div className="actions">
                  <Button
                    busy={busy}
                    disabled={
                      sendFields().slice().sort().join() === [...connection.mine].sort().join()
                    }
                    onClick={() => void run(() => backend.updateSharing(matchId, sendFields()))}
                  >
                    Update what I share
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={busy || connection.mine.length === 0}
                    onClick={() => void run(() => backend.updateSharing(matchId, []))}
                  >
                    Stop sharing everything
                  </Button>
                </div>
                {connection.mine.length === 0 ? (
                  <Notice tone="info" role="status">
                    You are not sharing anything with this listener now.
                  </Notice>
                ) : null}
              </>
            ) : pending?.direction === 'incoming' ? (
              <>
                <h2 className="h2">This listener wants to connect.</h2>
                <p>
                  If you accept, they will share their{' '}
                  <strong>{listFields(pending.offeredFields)}</strong>. You have{' '}
                  {daysUntil(pending.expiresAt)} days to answer. Accepting is free for you.
                </p>
                <SharingChooser
                  legend="If you accept, you share"
                  value={fields}
                  onChange={setFields}
                  socials={me.socials ?? (me.contact ? [me.contact] : [])}
                  onContactSaved={() => undefined}
                  disabled={busy}
                />
                <div className="actions">
                  <Button
                    busy={busy}
                    onClick={() =>
                      void run(() => backend.respondToRequest(pending.id, 'accept', sendFields()))
                    }
                  >
                    Accept and connect
                  </Button>
                  <Button variant="ghost" disabled={busy} onClick={() => setDialog('decline')}>
                    Decline
                  </Button>
                </div>
              </>
            ) : pending ? (
              <>
                <h2 className="h2">Request sent.</h2>
                <p>
                  You offered your <strong>{listFields(pending.offeredFields)}</strong>. Nothing is
                  shared unless they accept. The request lapses on {formatDate(pending.expiresAt)}{' '}
                  and your held connection is returned.
                </p>
                <div className="actions">
                  <Button
                    variant="ghost"
                    busy={busy}
                    onClick={() => void run(() => backend.cancelRequest(pending.id))}
                  >
                    Withdraw request
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h2 className="h2">
                  {request?.status === 'declined' && request.direction === 'outgoing'
                    ? 'They passed this time.'
                    : request?.status === 'expired'
                      ? 'The last request ran out.'
                      : 'Ask to connect.'}
                </h2>
                <p>
                  {request?.status === 'declined' && request.direction === 'outgoing'
                    ? 'No reason is given, and your connection was returned to you. You can leave it there.'
                    : 'They get a request with no details about you beyond this score. If they accept, each of you sees only what the other chose to share.'}
                </p>
                {quotaHit || outOfCredits ? (
                  <Notice
                    tone="warn"
                    title="You have used all your free connections."
                    role="status"
                  >
                    <p>
                      Every account gets {me.entitlement.limit}. A connection is used when someone
                      accepts your request; pending requests hold one until they are answered or
                      lapse. More connections are not on sale yet, and nothing here will charge you.
                    </p>
                    <p>You can still accept requests other listeners send you.</p>
                  </Notice>
                ) : (
                  <>
                    <SharingChooser
                      legend="If they accept, you share"
                      value={fields}
                      onChange={setFields}
                      socials={me.socials ?? (me.contact ? [me.contact] : [])}
                      onContactSaved={() => undefined}
                      disabled={busy}
                    />
                    <QuotaLine entitlement={me.entitlement} />
                    {me.entitlement.unlimited ? null : (
                      <p className="quota__fine">
                        Sending holds one connection. It is used only if they accept, and returned
                        if they decline or do not answer in 7 days.
                      </p>
                    )}
                    <div className="actions">
                      <Button
                        busy={busy}
                        onClick={() => void run(() => backend.sendRequest(matchId, sendFields()))}
                      >
                        Send request
                      </Button>
                    </div>
                  </>
                )}
              </>
            )}
            <div className="match__share">
              <LinkButton to={`/card?match=${encodeURIComponent(matchId)}`} variant="ghost">
                Share my match
              </LinkButton>
              <p>Just your shared music and score. No names or handles.</p>
            </div>
            <ActionError message={error} />
            {reported ? (
              <Notice tone="ok" role="status">
                Thank you. The report was recorded and will be reviewed.
              </Notice>
            ) : null}
          </section>
        </div>

        <footer className="match__safety">
          <p>Something wrong? You can cut contact without the other listener being told why.</p>
          <div className="actions">
            <Button variant="quiet" small onClick={() => setDialog('block')}>
              Block this listener
            </Button>
            <Button variant="quiet" small onClick={() => setDialog('report')}>
              Report
            </Button>
          </div>
        </footer>
      </article>

      {controls ? (
        <DemoPanel title="Demo controls: play the other listener">
          <Button
            variant="ghost"
            small
            disabled={busy || Boolean(pending) || match.connected}
            onClick={() => void run(() => controls.theyRequest(matchId))}
          >
            They send you a request
          </Button>
          <Button
            variant="ghost"
            small
            disabled={busy || pending?.direction !== 'outgoing'}
            onClick={() => void run(() => controls.theyRespond(matchId, 'accept'))}
          >
            They accept
          </Button>
          <Button
            variant="ghost"
            small
            disabled={busy || pending?.direction !== 'outgoing'}
            onClick={() => void run(() => controls.theyRespond(matchId, 'decline'))}
          >
            They decline
          </Button>
          <Button
            variant="quiet"
            small
            disabled={busy}
            onClick={() => void run(() => controls.advanceDays(8))}
          >
            Skip 8 days
          </Button>
        </DemoPanel>
      ) : null}

      <Dialog
        open={dialog === 'decline'}
        title="Decline this request?"
        onClose={() => setDialog(null)}
        actions={
          <>
            <Button
              busy={busy}
              onClick={() => {
                if (!pending) return;
                void run(
                  () => backend.respondToRequest(pending.id, 'decline', []),
                  () => setDialog(null),
                );
              }}
            >
              Decline
            </Button>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Keep thinking
            </Button>
          </>
        }
      >
        <p>
          They are told the request was not accepted, with no reason. Nothing about you is shared.
        </p>
      </Dialog>

      <Dialog
        open={dialog === 'block'}
        title="Block this listener?"
        onClose={() => setDialog(null)}
        actions={
          <>
            <Button
              variant="danger"
              busy={busy}
              onClick={() =>
                void run(
                  () => backend.blockMatch(matchId),
                  () => navigate('/waiting'),
                )
              }
            >
              Block
            </Button>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Cancel
            </Button>
          </>
        }
      >
        <p>
          The match disappears for both of you, any sharing between you stops at once and you will
          not be matched again. They are not notified. This cannot be undone here.
        </p>
      </Dialog>

      <Dialog
        open={dialog === 'report'}
        title="Report this listener"
        onClose={() => setDialog(null)}
        actions={
          <>
            <Button
              busy={busy}
              onClick={() =>
                void run(
                  () => backend.reportMatch(matchId, reason, details.trim()),
                  () => {
                    setDialog(null);
                    setReported(true);
                    setDetails('');
                  },
                )
              }
            >
              Send report
            </Button>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Cancel
            </Button>
          </>
        }
      >
        <fieldset className="radios">
          <legend>What happened?</legend>
          {REASONS.map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name="reason"
                checked={reason === value}
                onChange={() => setReason(value)}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label className="field__label" htmlFor="report-details">
            Details <span className="field__opt">optional</span>
          </label>
          <textarea
            id="report-details"
            className="field__input"
            rows={3}
            maxLength={500}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
          <p className="field__hint">Do not include passwords or other people's private details.</p>
        </div>
        <p>Reporting does not block. If you want no further contact, block them as well.</p>
      </Dialog>
    </Shell>
  );
}
