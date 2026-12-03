import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../components/Shell';
import { Button, Dialog, Field, Notice, PageHead, Toggle } from '../components/ui';
import { LIMITS } from '../lib/contracts';
import { errorMessage, useApp } from '../state/AppContext';
import { nicknameProblem } from './Onboarding';
import { ContactForm, PLATFORM_LABEL, QuotaLine } from './shared';
import { EMAIL_FEATURES } from '../lib/features';
import { PushPrompt } from '../components/PushPrompt';
import { ShareNudge } from '../components/ShareNudge';

export function Settings() {
  const { backend, session, me, refresh } = useApp();
  const [nickname, setNickname] = useState(me?.profile?.nickname ?? '');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [editingContact, setEditingContact] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState('');

  if (!me?.profile) return null;
  const profile = me.profile;

  async function run(action: () => Promise<void>, done?: string) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      await action();
      await refresh();
      if (done) setNote(done);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function saveName(e: FormEvent) {
    e.preventDefault();
    const problem = nicknameProblem(nickname);
    setNameError(problem);
    if (problem) return;
    void run(
      () =>
        backend.saveProfile({
          nickname: nickname.trim(),
          adultAttested: profile.adultAttested,
          discoverable: profile.discoverable,
          emailAlerts: profile.emailAlerts,
        }),
      'Nickname saved.',
    );
  }

  async function exportData() {
    setBusy(true);
    setError(null);
    try {
      const data = await backend.exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'samewave-my-data.json';
      a.click();
      URL.revokeObjectURL(url);
      setNote('Your data was downloaded as a JSON file.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await backend.deleteAccount();
      // A full reload drops every in-memory trace of the account.
      window.location.replace('/');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
      setDeleting(false);
    }
  }

  return (
    <Shell>
      <div className="column">
        <PageHead kicker="Settings" title="Your account." />

        {note ? (
          <Notice tone="ok" role="status">
            {note}
          </Notice>
        ) : null}
        {error ? (
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        ) : null}

        <section className="panel" aria-labelledby="s-id">
          <h2 id="s-id" className="h3">
            Identity
          </h2>
          <form className="inline-form" onSubmit={saveName} noValidate>
            <Field
              label="Nickname"
              value={nickname}
              maxLength={LIMITS.nicknameMax}
              autoComplete="off"
              onChange={(e) => setNickname(e.target.value)}
              error={nameError}
              hint="Shown only to listeners you connect with."
            />
            <Button
              type="submit"
              variant="ghost"
              busy={busy}
              disabled={nickname.trim() === profile.nickname}
            >
              Save nickname
            </Button>
          </form>
          <dl className="facts">
            <div>
              <dt>Sign-in email</dt>
              <dd>{session?.email ?? 'Not available'} · never shared</dd>
            </div>
          </dl>
          <h3 className="h3">Your socials</h3>
          <p className="panel__fine">
            Private. You choose, per connection, which ones that listener can see.
          </p>
          {(me.socials ?? []).length ? (
            <ul className="socials-list">
              {(me.socials ?? []).map((c) => (
                <li key={c.platform}>
                  <span>
                    <b>{PLATFORM_LABEL[c.platform]}</b> {c.handle}
                  </span>
                  <Button
                    variant="quiet"
                    small
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => backend.removeSocial(c.platform),
                        `${PLATFORM_LABEL[c.platform]} removed.`,
                      )
                    }
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="panel__fine">None saved yet.</p>
          )}
          {editingContact ? (
            <ContactForm
              contact={null}
              taken={(me.socials ?? []).map((c) => c.platform)}
              onDone={() => {
                setEditingContact(false);
                setNote('Social saved.');
              }}
              onCancel={() => setEditingContact(false)}
            />
          ) : (
            <Button variant="ghost" small onClick={() => setEditingContact(true)}>
              {(me.socials ?? []).length ? 'Add another social' : 'Add a social'}
            </Button>
          )}
        </section>

        <ShareNudge
          title="Know someone with your taste?"
          text="Samewave works better with every person who joins. Share your card on your story or send it to a friend."
          cta="Share Samewave"
        />
        <section className="panel" aria-labelledby="s-search">
          <h2 id="s-search" className="h3">
            {EMAIL_FEATURES ? 'Search and alerts' : 'Search'}
          </h2>
          <Toggle
            label="Discovery"
            description="Compare my list with other listeners. Off pauses your search and hides you from new matches."
            checked={profile.discoverable}
            disabled={busy}
            onChange={(v) => void run(() => backend.setDiscoverable(v))}
          />
          {EMAIL_FEATURES ? (
            <Toggle
              label="Email alerts"
              description="One email for a strong match or a request. No marketing."
              checked={profile.emailAlerts}
              disabled={busy}
              onChange={(v) => void run(() => backend.setEmailAlerts(v))}
            />
          ) : null}
          <PushPrompt compact />
          <QuotaLine entitlement={me.entitlement} />
          <p className="panel__fine">
            {me.entitlement.unlimited
              ? 'Connections are free and unlimited. Nothing in Samewave can charge you.'
              : 'A connection is used when a listener accepts a request you sent. Accepting requests is free. Paid connections are not available and nothing in Samewave can charge you.'}
          </p>
          <p className="panel__fine">
            Samewave is free. If you want to help with the domain and database costs, you can{' '}
            <Link to="/support">support it</Link>.
          </p>
        </section>

        <section className="panel" aria-labelledby="s-data">
          <h2 id="s-data" className="h3">
            Your data
          </h2>
          <p>
            Download everything stored about you, or delete your account. See the{' '}
            <Link to="/privacy">privacy notice</Link>.
          </p>
          <div className="actions">
            <Button variant="ghost" busy={busy} onClick={() => void exportData()}>
              Download my data
            </Button>
            <Button
              variant="ghost"
              onClick={() => void backend.signOut().then(() => window.location.replace('/'))}
            >
              Sign out
            </Button>
            {me.isAdmin ? (
              <Link className="btn btn--quiet" to="/admin">
                Funnel report
              </Link>
            ) : null}
          </div>
        </section>

        <section className="panel panel--danger" aria-labelledby="s-del">
          <h2 id="s-del" className="h3">
            Delete account
          </h2>
          <p>
            Removes your profile, list, handle, matches, requests and everything you share with
            connections. This is immediate and cannot be undone.
          </p>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            Delete my account
          </Button>
        </section>
      </div>

      <Dialog
        open={deleting}
        title="Delete your account?"
        onClose={() => {
          setDeleting(false);
          setConfirm('');
        }}
        actions={
          <>
            <Button
              variant="danger"
              busy={busy}
              disabled={confirm.trim().toUpperCase() !== 'DELETE'}
              onClick={() => void remove()}
            >
              Delete everything
            </Button>
            <Button variant="ghost" onClick={() => setDeleting(false)}>
              Keep my account
            </Button>
          </>
        }
      >
        <p>
          Your connections lose access to anything you shared. Used connections are not restored if
          you return.
        </p>
        <Field
          label="Type DELETE to confirm"
          value={confirm}
          autoComplete="off"
          autoCapitalize="characters"
          onChange={(e) => setConfirm(e.target.value)}
        />
      </Dialog>
    </Shell>
  );
}
