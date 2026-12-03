import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { Button, ErrorState, Field, Loading, Notice, PageHead } from '../components/ui';
import { errorCode, errorMessage, useApp } from '../state/AppContext';
import { EMAIL_FEATURES } from '../lib/features';

export function SignIn() {
  const { backend, session, me, meError, refresh } = useApp();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const demo = backend.mode === 'demo';

  if (session && me) return <Navigate to={me.profile ? '/waiting' : '/onboarding'} replace />;
  // Signed in, but the account has not loaded yet (or failed to): never leave a dead form on screen.
  if (session) {
    return (
      <Shell narrow>
        {meError ? <ErrorState code={meError} retry={() => void refresh()} /> : <Loading label="Opening your account" />}
      </Shell>
    );
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a full email address, like name@example.com.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await backend.signInWithEmail(email.trim());
      setStage('code');
    } catch (err) {
      setError(
        errorCode(err) === 'rate_limited'
          ? 'A code was sent a moment ago. Wait a minute before asking for another.'
          : errorMessage(err),
      );
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError('The code is six digits.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await backend.verifyEmailCode(email.trim(), code);
    } catch (err) {
      setError(
        errorCode(err) === 'invalid_input'
          ? 'That code did not work. It may have expired; ask for a new one.'
          : errorMessage(err),
      );
      setBusy(false);
    }
  }

  return (
    <Shell narrow>
      {!EMAIL_FEATURES ? (
        <>
          <PageHead
            kicker="Step 1 of 3"
            title="Sign in."
            lede="Use your Google account. No password to remember. Other listeners never see your name or email."
          />
          <div className="form">
            {error ? (
              <Notice tone="error" role="alert">
                {error}
              </Notice>
            ) : null}
            <Button onClick={() => void backend.signInWithGoogle().catch((err) => setError(errorMessage(err)))}>
              Continue with Google
            </Button>
            <p className="form__fine">
              By continuing you confirm you are 18 or older and accept the <Link to="/terms">terms</Link> and{' '}
              <Link to="/privacy">privacy notice</Link>.
            </p>
          </div>
        </>
      ) : stage === 'email' ? (
        <>
          <PageHead
            kicker="Step 1 of 3"
            title="Your email."
            lede="We send a six-digit code. No password. Your address is used to sign you in and, if you ask, to tell you about a match. Other listeners never see it."
          />
          <form className="form" onSubmit={send} noValidate>
            <Field
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={error}
              required
            />
            {demo ? (
              <Notice tone="info">Demo: no email is sent. Any address and any six digits will do.</Notice>
            ) : null}
            <Button type="submit" busy={busy}>
              Send me a code
            </Button>
            {backend.googleEnabled ? (
              <Button variant="ghost" onClick={() => void backend.signInWithGoogle().catch((err) => setError(errorMessage(err)))}>
                Continue with Google
              </Button>
            ) : null}
            <p className="form__fine">
              By continuing you confirm you are 18 or older and accept the{' '}
              <Link to="/terms">terms</Link> and <Link to="/privacy">privacy notice</Link>.
            </p>
          </form>
        </>
      ) : (
        <>
          <PageHead
            kicker="Step 1 of 3"
            title="Check your inbox."
            lede={
              <>
                We sent a code to <strong>{email.trim()}</strong>. Type it here, or open the link in
                that email on this device.
              </>
            }
          />
          <form className="form" onSubmit={verify} noValidate>
            <Field
              label="Six-digit code"
              name="code"
              className="field--code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              error={error}
              autoFocus
              required
            />
            {demo ? <Notice tone="info">Demo: type any six digits, for example 123456.</Notice> : null}
            {import.meta.env.DEV && !demo ? (
              <Notice tone="info">Local development: the email is in Mailpit at 127.0.0.1:54324.</Notice>
            ) : null}
            <Button type="submit" busy={busy}>
              Sign in
            </Button>
            <Button
              variant="quiet"
              onClick={() => {
                setStage('email');
                setCode('');
                setError(null);
              }}
            >
              Use a different address
            </Button>
          </form>
        </>
      )}
    </Shell>
  );
}

/** Landing point for the emailed link and for Google. The client library finishes the exchange. */
export function AuthCallback() {
  const { session, me } = useApp();
  const navigate = useNavigate();
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    if (session && me) navigate(me.profile ? '/waiting' : '/onboarding', { replace: true });
  }, [session, me, navigate]);

  useEffect(() => {
    const timer = window.setTimeout(() => setStalled(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <Shell narrow>
      {stalled && !session ? (
        <>
          <PageHead
            title="That link did not work."
            lede="Sign-in links expire after an hour and work once, in the browser that asked for them."
          />
          <Link className="btn btn--solid" to="/start">
            Get a new code
          </Link>
        </>
      ) : (
        <Loading label="Signing you in" />
      )}
    </Shell>
  );
}
