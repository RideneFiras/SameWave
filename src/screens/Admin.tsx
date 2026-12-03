import { useState } from 'react';
import { Shell } from '../components/Shell';
import { Button, ErrorState, Loading, PageHead } from '../components/ui';
import type { AdminOverview, AdminReport, FunnelEvent, NamedCount } from '../lib/contracts';
import { useApp, useLoad } from '../state/AppContext';
import '../styles/admin.css';

const RANGES = [7, 30, 90] as const;

const STAGES: [FunnelEvent, string][] = [
  ['visit', 'Visits'],
  ['signup', 'Sign-ups'],
  ['profile_completed', 'Profiles completed'],
  ['waiting', 'Reached the waiting room'],
  ['match_created', 'Matches created'],
  ['request_sent', 'Requests sent'],
  ['request_accepted', 'Requests accepted'],
  ['share', 'Shares'],
  ['quota_reached', 'Hit the free limit'],
];

const REASONS: Record<AdminReport['reason'], string> = {
  harassment: 'Harassment',
  spam: 'Spam',
  impersonation: 'Impersonation',
  underage: 'Under 18',
  other: 'Other',
};

const fmt = (n: number) => n.toLocaleString();
const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');

function change(now: number, before: number) {
  if (!before) return now ? 'New this period' : 'No visits yet';
  const delta = Math.round(((now - before) / before) * 100);
  return `${delta >= 0 ? '+' : ''}${delta}% on the previous period`;
}

function Bars({ title, rows, total }: { title: string; rows: NamedCount[]; total: number }) {
  return (
    <section className="adm-panel" aria-label={title}>
      <h2 className="adm-panel__title">{title}</h2>
      {rows.length ? (
        <ul className="adm-bars">
          {rows.map((r) => (
            <li key={r.name}>
              <span className="adm-bars__name">{r.name}</span>
              <span className="adm-bars__n">
                {fmt(r.visits)} <small>{pct(r.visits, total)}</small>
              </span>
              <span className="adm-bars__track" aria-hidden="true">
                <i style={{ width: `${total ? (r.visits / total) * 100 : 0}%` }} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="adm-empty">Nothing yet.</p>
      )}
    </section>
  );
}

function Chart({ daily }: { daily: AdminOverview['daily'] }) {
  const max = Math.max(1, ...daily.map((d) => d.visits));
  const first = daily[0]?.day;
  const last = daily[daily.length - 1]?.day;
  return (
    <section className="adm-panel adm-panel--chart" aria-label="Visits and sign-ups per day">
      <div className="adm-panel__head">
        <h2 className="adm-panel__title">Visits and sign-ups per day</h2>
        <span className="adm-legend">
          <i className="is-visits" /> Visits <i className="is-signups" /> Sign-ups
        </span>
      </div>
      <div className="adm-chart">
        <span className="adm-chart__max">{fmt(max)}</span>
        <div className="adm-chart__plot">
          {daily.map((d) => (
            <div
              key={d.day}
              className="adm-chart__day"
              title={`${d.day}: ${d.visits} visits, ${d.signups} sign-ups`}
            >
              <i className="is-visits" style={{ height: `${(d.visits / max) * 100}%` }} />
              <i
                className="is-signups"
                style={{ height: `${(Math.min(d.signups, d.visits || d.signups) / max) * 100}%` }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="adm-chart__axis">
        <span>{first}</span>
        <span>{last}</span>
      </div>
    </section>
  );
}

function Reports() {
  const reports = useLoad((b) => b.adminReports());
  const { backend } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resolve(id: string, action: 'dismiss' | 'pause') {
    setBusy(id);
    setError(null);
    try {
      await backend.adminResolveReport(id, action);
      if (reports.status === 'ready') reports.reload();
    } catch {
      setError('That did not work. Reload and try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="adm-panel" aria-labelledby="adm-reports">
      <h2 id="adm-reports" className="adm-panel__title">
        Open reports
      </h2>
      {reports.status === 'loading' ? <Loading /> : null}
      {reports.status === 'error' ? <ErrorState code={reports.code} retry={reports.retry} /> : null}
      {error ? (
        <p className="adm-error" role="alert">
          {error}
        </p>
      ) : null}
      {reports.status === 'ready' && reports.data.length === 0 ? (
        <p className="adm-empty">No open reports.</p>
      ) : null}
      {reports.status === 'ready' && reports.data.length ? (
        <ul className="adm-reports">
          {reports.data.map((r) => (
            <li key={r.id}>
              <div className="adm-reports__meta">
                <strong>{REASONS[r.reason]}</strong>
                <span>{new Date(r.createdAt).toLocaleString()}</span>
                <span>
                  {r.reportedGone
                    ? 'Account already deleted'
                    : `Listener ${r.reportedRef} · ${r.reportsAgainst} report${r.reportsAgainst === 1 ? '' : 's'} in total`}
                </span>
              </div>
              {r.details ? <p className="adm-reports__details">{r.details}</p> : null}
              <div className="adm-reports__actions">
                <Button
                  small
                  variant="ghost"
                  busy={busy === r.id}
                  onClick={() => void resolve(r.id, 'dismiss')}
                >
                  Close, no action
                </Button>
                {r.reportedGone ? null : (
                  <Button small busy={busy === r.id} onClick={() => void resolve(r.id, 'pause')}>
                    Hide listener from matching
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="adm-note">
        Hiding switches the listener's discovery off and closes the report. Deleting an account is
        done by hand (OPERATIONS.md).
      </p>
    </section>
  );
}

/** Founder dashboard. Aggregates only: no individual listener's identity ever reaches the browser. */
export default function Admin() {
  const { me } = useApp();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const overview = useLoad((b) => b.adminOverview(days), [days]);
  const funnel = useLoad((b) => b.adminFunnel());

  if (!me?.isAdmin) {
    return (
      <Shell narrow>
        <ErrorState code="not_allowed" />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="column column--wide adm">
        <div className="adm-top">
          <PageHead
            kicker="Founder only"
            title="Dashboard"
            lede="People only: crawlers, link previews and automated browsers are not counted. No individual listener appears here."
          />
          <div className="adm-range" role="group" aria-label="Period">
            {RANGES.map((r) => (
              <button key={r} type="button" aria-pressed={days === r} onClick={() => setDays(r)}>
                {r} days
              </button>
            ))}
          </div>
        </div>

        {overview.status === 'loading' ? <Loading /> : null}
        {overview.status === 'error' ? (
          <ErrorState code={overview.code} retry={overview.retry} />
        ) : null}
        {overview.status === 'ready' ? <OverviewBody data={overview.data} /> : null}

        {funnel.status === 'ready' ? (
          <section className="adm-panel" aria-labelledby="adm-funnel">
            <h2 id="adm-funnel" className="adm-panel__title">
              From visit to connection, all time
            </h2>
            <ul className="adm-bars">
              {STAGES.map(([key, label], i) => {
                const n = funnel.data.totals[key] ?? 0;
                const prev =
                  i > 0 && key !== 'share' && key !== 'quota_reached'
                    ? (funnel.data.totals[STAGES[i - 1]![0]] ?? 0)
                    : 0;
                const top = Math.max(1, funnel.data.totals.visit ?? 0);
                return (
                  <li key={key}>
                    <span className="adm-bars__name">{label}</span>
                    <span className="adm-bars__n">
                      {fmt(n)} {prev ? <small>{pct(n, prev)} of previous step</small> : null}
                    </span>
                    <span className="adm-bars__track" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, (n / top) * 100)}%` }} />
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="adm-note">
              Median wait for a first match:{' '}
              {funnel.data.medianHoursToFirstMatch === null
                ? 'not enough data yet'
                : `${funnel.data.medianHoursToFirstMatch.toFixed(1)} hours`}
              . Generated {new Date(funnel.data.generatedAt).toLocaleString()}.
            </p>
          </section>
        ) : null}

        <Reports />
      </div>
    </Shell>
  );
}

function OverviewBody({ data }: { data: AdminOverview }) {
  const t = data.totals;
  const stats = [
    { label: 'Visits', value: fmt(t.visits), note: change(t.visits, t.visitsPrevious) },
    { label: 'Sign-ups', value: fmt(t.signups), note: `${pct(t.signups, t.visits)} of visits` },
    {
      label: 'Matched (25+)',
      value: fmt(t.matchedPeople ?? t.withMatch),
      note: `${pct(t.matchedPeople ?? t.withMatch, t.searchable)} of ${fmt(t.searchable)} searching · ${fmt(t.matchedPairs ?? 0)} pairs`,
    },
    {
      label: 'Got a suggestion (5+)',
      value: fmt(t.suggestedPeople ?? 0),
      note: `${pct(t.suggestedPeople ?? 0, t.searchable)} of searching · ${fmt(t.suggestedPairs ?? 0)} small-overlap pairs`,
    },
    {
      label: 'Connections',
      value: fmt(t.connections),
      note: `${pct(t.connections, t.requests)} of ${fmt(t.requests)} requests`,
    },
    { label: 'Shares', value: fmt(t.shares), note: `${fmt(t.accounts)} accounts in total` },
    {
      label: 'Notifications on',
      value: fmt(t.notificationsOn ?? 0),
      note: `${pct(t.notificationsOn ?? 0, t.profiles)} of listeners · ${fmt(t.pushesSent ?? 0)} sent this period`,
    },
  ];
  return (
    <>
      <dl className="adm-stats">
        {stats.map((s) => (
          <div key={s.label}>
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
            <p>{s.note}</p>
          </div>
        ))}
        <div className={t.openReports ? 'is-alert' : ''}>
          <dt>Open reports</dt>
          <dd>{fmt(t.openReports)}</dd>
          <p>{t.openReports ? 'Need a look' : 'All clear'}</p>
        </div>
      </dl>
      <div className="adm-grid">
        <Chart daily={data.daily} />
        <Bars title="Where people come from" rows={data.sources} total={t.visits} />
      </div>
      <div className="adm-grid adm-grid--three">
        <Bars title="Campaigns and shared links" rows={data.campaigns} total={t.visits} />
        <Bars title="Regions (time zone)" rows={data.regions} total={t.visits} />
        <Bars title="Devices" rows={data.devices} total={t.visits} />
      </div>
    </>
  );
}
