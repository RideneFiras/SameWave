import { useEffect, useState } from 'react';
import { appName, installContext, type InstallContext } from '../lib/device';
import { Button } from './ui';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice?: Promise<{ outcome: string }>;
};
const KEY = 'samewave.install.dismissed';

function ShareIcon() {
  return (
    <svg className="install__icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M12 3v12M7.5 7.5 12 3l4.5 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Invites phone users to put Samewave on their home screen, with steps for their exact device. */
export function InstallPrompt() {
  const [context] = useState<InstallContext>(() => installContext());
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      // nothing to remember
    }
  };

  if (hidden || context === 'installed') return null;
  if (context === 'desktop' && !install) return null;
  if (context === 'android' && !install) return null;

  return (
    <aside className="install" aria-label="Add Samewave to your home screen">
      <div className="install__body">
        <p className="install__title">Keep Samewave on your home screen</p>
        {context === 'ios' ? (
          <p className="install__text">
            Tap <ShareIcon /> <strong>Share</strong> at the bottom of the screen, then{' '}
            <strong>Add to Home Screen</strong>. Open it from there to get a notification when you
            have a match.
          </p>
        ) : null}
        {context === 'ios-inapp' || context === 'android-inapp' ? (
          <p className="install__text">
            You are in {appName()}'s browser. Tap <strong>•••</strong> and choose{' '}
            <strong>Open in {context === 'ios-inapp' ? 'Safari' : 'Chrome'}</strong> (or "Open in
            browser"), then add Samewave to your home screen to get match notifications.
          </p>
        ) : null}
        {install ? (
          <p className="install__text">
            One tap, no app store. Get a notification when you have a match.
          </p>
        ) : null}
      </div>
      <div className="install__actions">
        {install ? (
          <Button
            small
            onClick={() => {
              void install.prompt();
              setInstall(null);
            }}
          >
            Add to home screen
          </Button>
        ) : null}
        <Button small variant="ghost" onClick={dismiss}>
          Not now
        </Button>
      </div>
    </aside>
  );
}
