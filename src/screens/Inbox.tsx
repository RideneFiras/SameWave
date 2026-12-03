import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { EmptyState, ErrorState, LinkButton, Loading, PageHead } from '../components/ui';
import type { NotificationKind } from '../lib/contracts';
import { useApp, useLoad } from '../state/AppContext';
import { daysUntil, formatDate, listFields } from './shared';

const ACTIVITY: Record<NotificationKind, string> = {
  new_match: 'A listener on your wavelength joined.',
  request_received: 'A listener asked to connect.',
  request_accepted: 'Your request was accepted. You are connected.',
  request_declined: 'Your request was not accepted this time.',
  request_expired: 'A request ran out without an answer.',
  social_requested: 'A connection asked for one of your socials.',
};

export function Inbox() {
  const { backend, notifications, refresh } = useApp();
  const data = useLoad(async (b) => {
    const [matches, connections] = await Promise.all([b.listMatches(), b.listConnections()]);
    return { matches, connections };
  });

  // Opening the inbox is what marks activity as seen.
  const unreadIds = notifications.filter((n) => !n.readAt).map((n) => n.id);
  const unreadKey = unreadIds.join(',');
  useEffect(() => {
    if (!unreadKey) return;
    const timer = window.setTimeout(() => {
      void backend
        .markNotificationsRead(unreadKey.split(','))
        .then(refresh)
        .catch(() => undefined);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [backend, unreadKey, refresh]);

  if (data.status === 'loading') {
    return (
      <Shell narrow>
        <Loading />
      </Shell>
    );
  }
  if (data.status === 'error') {
    return (
      <Shell narrow>
        <ErrorState code={data.code} retry={data.retry} />
      </Shell>
    );
  }

  const { matches, connections } = data.data;
  const incoming = matches.filter((m) => m.request?.status === 'pending' && m.request.direction === 'incoming');
  const outgoing = matches.filter((m) => m.request?.status === 'pending' && m.request.direction === 'outgoing');
  const empty = !incoming.length && !outgoing.length && !connections.length && !notifications.length;

  return (
    <Shell>
      <div className="column">
        <PageHead
          kicker="Requests and connections"
          title="Your inbox."
          lede="Everything that needs an answer, everyone you are connected with, and what happened recently."
        />

        {empty ? (
          <EmptyState title="Nothing here yet.">
            <p>Requests and connections appear once you have a match.</p>
            <LinkButton to="/waiting" variant="ghost">
              Back to your search
            </LinkButton>
          </EmptyState>
        ) : null}

        {incoming.length ? (
          <section className="inbox__section" aria-labelledby="in-h">
            <h2 id="in-h" className="h3">
              Waiting for your answer
            </h2>
            <ul className="rows" role="list">
              {incoming.map((m) => (
                <li key={m.matchId}>
                  <Link to={`/matches/${m.matchId}`} className="row row--hot">
                    <span className="row__score">{m.score}</span>
                    <span className="row__body">
                      <strong>A listener wants to connect</strong>
                      <span>
                        Offers {listFields(m.request!.offeredFields)} · {daysUntil(m.request!.expiresAt)} days left
                      </span>
                    </span>
                    <span className="row__go">Answer →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {outgoing.length ? (
          <section className="inbox__section" aria-labelledby="out-h">
            <h2 id="out-h" className="h3">
              Sent by you
            </h2>
            <ul className="rows" role="list">
              {outgoing.map((m) => (
                <li key={m.matchId}>
                  <Link to={`/matches/${m.matchId}`} className="row">
                    <span className="row__score">{m.score}</span>
                    <span className="row__body">
                      <strong>Waiting for their answer</strong>
                      <span>Lapses on {formatDate(m.request!.expiresAt)}</span>
                    </span>
                    <span className="row__go">View →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {connections.length ? (
          <section className="inbox__section" aria-labelledby="conn-h">
            <h2 id="conn-h" className="h3">
              Connections
            </h2>
            <ul className="rows" role="list">
              {connections.map((c) => (
                <li key={c.matchId}>
                  <Link to={`/matches/${c.matchId}`} className="row">
                    <span className="row__score">{c.score}</span>
                    <span className="row__body">
                      <strong>{c.theirs.nickname ?? 'A listener (not sharing a name now)'}</strong>
                      <span>
                        Connected {formatDate(c.connectedAt)} ·{' '}
                        {c.mine.length ? `you share ${listFields(c.mine)}` : 'you share nothing'}
                      </span>
                    </span>
                    <span className="row__go">Open →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {notifications.length ? (
          <section className="inbox__section" aria-labelledby="act-h">
            <h2 id="act-h" className="h3">
              Recent activity
            </h2>
            <ul className="activity" role="list">
              {notifications.slice(0, 20).map((n) => (
                <li key={n.id} className={n.readAt ? '' : 'is-new'}>
                  <time dateTime={n.createdAt}>{formatDate(n.createdAt)}</time>
                  <span>
                    {!n.readAt ? <span className="visually-hidden">New: </span> : null}
                    {ACTIVITY[n.kind]}
                  </span>
                  {n.matchId && matches.some((m) => m.matchId === n.matchId) ? (
                    <Link to={`/matches/${n.matchId}`}>View</Link>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </Shell>
  );
}
