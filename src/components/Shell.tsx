import { useEffect, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import { Wordmark } from './Signals';

export const DISCLAIMER =
  'Samewave is an independent project. It is not affiliated with, sponsored by or endorsed by Spotify.';

interface ShellProps {
  children: ReactNode;
  /** Compatibility for existing route/loading callers; every screen now uses one dark theme. */
  theme?: 'paper' | 'room';
  /** Narrow reading column for forms and documents. */
  narrow?: boolean;
}

export function Shell({ children, narrow }: ShellProps) {
  const { backend, session, me, unread, online } = useApp();
  const location = useLocation();
  const signedIn = Boolean(session);
  const hasProfile = Boolean(me?.profile);

  useEffect(() => {
    document.documentElement.style.background = '#121212';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', '#121212');
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    // Move focus to the page heading so keyboard and screen reader users land on new content.
    const heading = document.querySelector<HTMLElement>('main h1');
    if (heading && location.key !== 'default') {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
  }, [location.pathname, location.key]);

  return (
    <div className={`shell ${signedIn && hasProfile ? 'shell--member' : ''}`}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {backend.mode === 'demo' ? (
        <p className="demo-ribbon" role="note">
          <strong>Demo</strong> Everything here is invented and stays in this browser.
        </p>
      ) : null}
      {!online ? (
        <p className="offline" role="status">
          You are offline. Changes will not be saved until you reconnect.
        </p>
      ) : null}
      <header className="mast">
        <Link to={signedIn && hasProfile ? '/waiting' : '/'} className="mast__brand" aria-label="Samewave home">
          <Wordmark />
        </Link>
        {signedIn && hasProfile ? (
          <nav className="mast__nav" aria-label="Main">
            <NavLink to="/waiting">Search</NavLink>
            <NavLink to="/requests">
              Requests
              {unread > 0 ? (
                <span className="badge" aria-label={`${unread} unread`}>
                  {unread}
                </span>
              ) : null}
            </NavLink>
            <NavLink to="/profile">My list</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </nav>
        ) : (
          <nav className="mast__nav" aria-label="Main">
            {signedIn ? <NavLink to="/onboarding">Continue</NavLink> : <NavLink to="/start">Sign in</NavLink>}
          </nav>
        )}
      </header>
      <main id="main" className={`main ${narrow ? 'main--narrow' : ''}`}>
        {children}
      </main>
      <footer className="foot">
        <p>{DISCLAIMER}</p>
        <nav aria-label="Legal">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/support">Support Samewave</Link>
        </nav>
      </footer>
    </div>
  );
}
