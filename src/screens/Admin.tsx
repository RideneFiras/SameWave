import { Shell } from '../components/Shell';
import { ErrorState, Loading, PageHead } from '../components/ui';
import type { FunnelEvent } from '../lib/contracts';
import { useApp, useLoad } from '../state/AppContext';

const STAGES: [FunnelEvent, string][] = [
  ['visit', 'Landing visits'],
  ['signup', 'Sign-ups'],
  ['profile_completed', 'Profiles completed'],
  ['waiting', 'Reached waiting room'],
  ['match_created', 'Matches created'],
  ['request_sent', 'Requests sent'],
  ['request_accepted', 'Requests accepted'],
  ['share', 'Card shares'],
  ['quota_reached', 'Hit the free limit'],
];

/** Aggregate counts only. No user-level rows are ever sent to the browser. */
export default function Admin() {
  const { me } = useApp();
  const report = useLoad((b) => b.adminFunnel());

  if (!me?.isAdmin) {
    return (
      <Shell narrow>
        <ErrorState code="not_allowed" />
      </Shell>
    );
  }
  if (report.status === 'loading') {
    return (
      <Shell narrow>
        <Loading />
      </Shell>
    );
  }
  if (report.status === 'error') {
    return (
      <Shell narrow>
        <ErrorState code={report.code} retry={report.retry} />
      </Shell>
    );
  }

  const { totals, matchCoverage, medianHoursToFirstMatch, daily, generatedAt } = report.data;
  const max = Math.max(1, ...STAGES.map(([key]) => totals[key] ?? 0));
  const coverage = matchCoverage.searchableProfiles
    ? Math.round((matchCoverage.withMatch / matchCoverage.searchableProfiles) * 100)
    : null;
  const days = [...new Set(daily.map((d) => d.day))].sort().reverse().slice(0, 14);

  return (
    <Shell>
      <div className="column column--wide">
        <PageHead
          kicker="Founder only"
          title="Funnel."
          lede={`Aggregate first-party counts. No individual listener appears here. Generated ${new Date(generatedAt).toLocaleString()}.`}
        />
        <dl className="kpis">
          <div>
            <dt>Match coverage</dt>
            <dd>{coverage === null ? '—' : `${coverage}%`}</dd>
            <p>
              {matchCoverage.withMatch} of {matchCoverage.searchableProfiles} searchable profiles have a match
            </p>
          </div>
          <div>
            <dt>Median wait for first match</dt>
            <dd>{medianHoursToFirstMatch === null ? '—' : `${medianHoursToFirstMatch.toFixed(1)} h`}</dd>
            <p>Among profiles that have one</p>
          </div>
          <div>
            <dt>Acceptance</dt>
            <dd>
              {totals.request_sent ? `${Math.round((totals.request_accepted / totals.request_sent) * 100)}%` : '—'}
            </dd>
            <p>Requests accepted out of sent</p>
          </div>
        </dl>

        <table className="table">
          <caption className="h3">All time</caption>
          <thead>
            <tr>
              <th scope="col">Stage</th>
              <th scope="col" className="num">
                Count
              </th>
              <th scope="col" aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {STAGES.map(([key, label]) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td className="num">{totals[key] ?? 0}</td>
                <td aria-hidden="true">
                  <span className="meter">
                    <i style={{ width: `${((totals[key] ?? 0) / max) * 100}%` }} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {days.length ? (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Daily counts">
            <table className="table table--dense">
              <caption className="h3">Last {days.length} days</caption>
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  {STAGES.map(([key, label]) => (
                    <th key={key} scope="col" className="num">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((day) => (
                  <tr key={day}>
                    <th scope="row">{day}</th>
                    {STAGES.map(([key]) => (
                      <td key={key} className="num">
                        {daily.find((d) => d.day === day && d.event === key)?.count ?? 0}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </Shell>
  );
}
