import { useEffect, useState } from 'react';
import { disablePush, enablePush, pushState, type PushState } from '../lib/push';
import { useApp } from '../state/AppContext';
import { Button } from './ui';

type InstallEvent = Event & { prompt: () => Promise<void> };

/** Match notifications and "add to home screen", shown only where the browser can do them. */
export function PushPrompt({ compact = false }: { compact?: boolean }) {
  const { backend } = useApp();
  const [state, setState] = useState<PushState>('unavailable');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [install, setInstall] = useState<InstallEvent | null>(null);

  useEffect(() => {
    let live = true;
    pushState().then((s) => live && setState(s), () => undefined);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => {
      live = false;
      window.removeEventListener('beforeinstallprompt', onPrompt);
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

  if (state === 'unavailable' && !install) return null;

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
          <Button small variant="ghost" busy={busy} onClick={() => void run(() => disablePush(backend))}>
            Turn off
          </Button>
        </>
      ) : null}
      {state === 'blocked' ? (
        <p className="push__text">Notifications are blocked for this site. Allow them in your browser settings to get match alerts.</p>
      ) : null}
      {state === 'ios-install' ? (
        <p className="push__text">
          On iPhone, add Samewave to your Home Screen to get match notifications: tap Share, then Add to Home
          Screen, then open Samewave from there.
        </p>
      ) : null}
      {install ? (
        <Button
          small
          variant="ghost"
          onClick={() => {
            void install.prompt();
            setInstall(null);
          }}
        >
          Add to home screen
        </Button>
      ) : null}
      {error ? (
        <p className="push__text" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
