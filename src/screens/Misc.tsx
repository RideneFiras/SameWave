import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { Wordmark } from '../components/Signals';
import { Loading, PageHead } from '../components/ui';
import { SupabaseBackend } from '../lib/backend';
import { useApp } from '../state/AppContext';

export function NotFound() {
  return (
    <Shell narrow>
      <PageHead kicker="404" title="Nothing on this frequency." lede="The page may have moved, or the link was mistyped." />
      <Link className="btn btn--solid" to="/">
        Go to the start
      </Link>
    </Shell>
  );
}

/** One-click unsubscribe from the link in an email. Works signed out. */
export function Unsubscribe() {
  const { backend } = useApp();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<'working' | 'done' | 'failed'>('working');

  useEffect(() => {
    let active = true;
    if (!token || !(backend instanceof SupabaseBackend)) {
      setState(backend.mode === 'demo' ? 'done' : 'failed');
      return;
    }
    backend.unsubscribe(token).then(
      () => active && setState('done'),
      () => active && setState('failed'),
    );
    return () => {
      active = false;
    };
  }, [backend, token]);

  return (
    <Shell narrow>
      {state === 'working' ? <Loading label="Updating your preference" /> : null}
      {state === 'done' ? (
        <PageHead
          title="Email alerts are off."
          lede="You will not get any more emails about matches or requests. Your account and search are unchanged, and you can switch alerts back on in settings."
        />
      ) : null}
      {state === 'failed' ? (
        <PageHead
          title="That link did not work."
          lede="It may be incomplete. Sign in and switch off email alerts in settings instead."
        />
      ) : null}
      {state !== 'working' ? (
        <Link className="btn btn--ghost" to="/settings">
          Open settings
        </Link>
      ) : null}
    </Shell>
  );
}

/** Shown instead of the app when it has no backend settings. Never falls back to invented data. */
export function Misconfigured({ reason }: { reason: string }) {
  return (
    <div className="shell">
      <header className="mast">
        <Wordmark />
      </header>
      <main className="main main--narrow">
        <PageHead kicker="Setup needed" title="Samewave is not configured." lede={reason} />
      </main>
    </div>
  );
}
