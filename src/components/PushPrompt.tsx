import { useEffect, useState } from 'react';
import { disablePush, enablePush, pushState, testPush, type PushState } from '../lib/push';
import { useApp } from '../state/AppContext';
import { Button } from './ui';

/** Match notifications, shown only where the browser can deliver them. */
export function PushPrompt({ compact = false }: { compact?: boolean }) {
  const { backend } = useApp();
  const [state, setState] = useState<PushState>('unavailable');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    pushState().then(
      (s) => live && setState(s),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  async function run(next: () => Promise<PushState>) {
    setBusy(true);
    setError(null);
    try {
      setState(await next());
    } catch {
      setError('That did not work. Try again, or check your browser settings.');
    } finally {
      setBusy(false);
    }
  }

  // On iPhone outside the home-screen app, InstallPrompt explains the steps instead.
  if (state === 'unavailable' || state === 'ios-install') return null;

  return (
    <div className={compact ? 'push push--compact' : 'push'}>
      {state === 'off' ? (
        <>
          <p className="push__text">Get a notification the moment you have a match.</p>
          <Button small busy={busy} onClick={() => void run(() => enablePush(backend))}>
            Notify me
          </Button>
        </>
      ) : null}
      {state === 'on' ? (
        <>
          <p className="push__text">Match notifications are on for this device.</p>
          <Button small variant="ghost" busy={busy} onClick={() => void run(() => testPush())}>
            Send a test
          </Button>
          <Button
            small
            variant="ghost"
            busy={busy}
            onClick={() => void run(() => disablePush(backend))}
          >
            Turn off
          </Button>
        </>
      ) : null}
      {state === 'blocked' ? (
        <p className="push__text">
          Notifications are blocked for this site. Allow them in your browser settings to get match
          alerts.
        </p>
      ) : null}

      {error ? (
        <p className="push__text" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
