import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MusicEditor, starterMusic, tidyMusic } from '../components/MusicEditor';
import { Shell } from '../components/Shell';
import { Button, Check, Field, Notice, PageHead } from '../components/ui';
import { LIMITS, type MusicProfile } from '../lib/contracts';
import { profileReadiness } from '../lib/matching';
import { errorCode, errorMessage, useApp } from '../state/AppContext';
import { EMAIL_FEATURES } from '../lib/features';

export function nicknameProblem(value: string): string | null {
  const name = value.trim();
  if (name.length < LIMITS.nicknameMin) return `Use at least ${LIMITS.nicknameMin} characters.`;
  if (name.length > LIMITS.nicknameMax) return `Keep it to ${LIMITS.nicknameMax} characters.`;
  if (/@|https?:|www\./i.test(name)) return 'Leave out email addresses and links.';
  return null;
}

export function OnboardingProfile() {
  const { backend, me, refresh } = useApp();
  const navigate = useNavigate();
  const existing = me?.profile;
  const [nickname, setNickname] = useState(existing?.nickname ?? '');
  const [adult, setAdult] = useState(existing?.adultAttested ?? false);
  const [discoverable, setDiscoverable] = useState(existing?.discoverable ?? false);
  const [alerts, setAlerts] = useState(existing?.emailAlerts ?? false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameError = nicknameProblem(nickname);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (nameError || !adult) return;
    setBusy(true);
    setError(null);
    try {
      await backend.saveProfile({
        nickname: nickname.trim(),
        adultAttested: adult,
        discoverable,
        emailAlerts: alerts,
      });
      await refresh();
      navigate('/onboarding/music');
    } catch (err) {
      setError(
        errorCode(err) === 'invalid_input'
          ? 'That nickname cannot be used. Try another without links or symbols.'
          : errorMessage(err),
      );
      setBusy(false);
    }
  }

  return (
    <Shell narrow>
      <PageHead
        kicker="Step 2 of 3"
        title="How you appear."
        lede="A match sees none of this until you choose to share it with that one listener."
      />
      <form className="form" onSubmit={submit} noValidate>
        <Field
          label="Nickname"
          name="nickname"
          autoComplete="off"
          maxLength={LIMITS.nicknameMax}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          hint="Not your real name. You can change it later."
          error={tried ? nameError : null}
          required
        />
        <fieldset className="consents">
          <legend className="h3">Your choices</legend>
          <Check
            label="I am 18 or older."
            description="Samewave is for adults. This is required."
            checked={adult}
            onChange={setAdult}
            required
          />
          {tried && !adult ? (
            <p className="field__error" role="alert">
              Confirm you are 18 or older to continue.
            </p>
          ) : null}
          <Check
            label="Include my list in matching."
            description="Your list is compared with other listeners' lists to find a match. Without this your search stays paused. You can switch it off at any time."
            checked={discoverable}
            onChange={setDiscoverable}
          />
          {EMAIL_FEATURES ? (
          <Check
            label="Email me when a strong match appears."
            description="Optional. At most one email per match or request, never marketing. Every email has an unsubscribe link."
            checked={alerts}
            onChange={setAlerts}
          />
          ) : null}
        </fieldset>
        {error ? (
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        ) : null}
        <Button type="submit" busy={busy}>
          Continue to your music
        </Button>
        <p className="form__fine">
          How your data is used is set out in the <Link to="/privacy">privacy notice</Link>.
        </p>
      </form>
    </Shell>
  );
}

export function OnboardingMusic() {
  const { backend, me, refresh } = useApp();
  const navigate = useNavigate();
  const [music, setMusic] = useState<MusicProfile>(() =>
    starterMusic(me?.music ?? { artists: [], tracks: [], genres: [], minutes: null }),
  );
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(allowShort: boolean) {
    const tidy = tidyMusic(music);
    setTried(true);
    if (!allowShort && !profileReadiness(tidy).searchable) return;
    setBusy(true);
    setError(null);
    try {
      await backend.saveMusic(tidy);
      await refresh();
      navigate('/waiting');
    } catch (err) {
      setError(
        errorCode(err) === 'invalid_input'
          ? 'One of the entries could not be saved. Check for very long names or repeated rows.'
          : errorMessage(err),
      );
      setBusy(false);
    }
  }

  const short = tried && !profileReadiness(tidyMusic(music)).searchable;

  return (
    <Shell>
      <div className="column">
        <PageHead
          kicker="Step 3 of 3"
          title="Your year in music."
          lede="Your Wrapped screenshots fill this in for you. Five artists or five songs are enough to start matching."
        />
        <MusicEditor value={music} onChange={setMusic} showErrors={tried} importFirst />
        {error ? (
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        ) : null}
        <div className="actions actions--sticky">
          <Button busy={busy} onClick={() => void save(false)}>
            Save and start searching
          </Button>
          {short ? (
            <Button variant="quiet" disabled={busy} onClick={() => void save(true)}>
              Save what I have and finish later
            </Button>
          ) : null}
        </div>
      </div>
    </Shell>
  );
}
