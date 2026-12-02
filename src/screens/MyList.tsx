import { useState } from 'react';
import { MusicEditor, starterMusic, tidyMusic } from '../components/MusicEditor';
import { Shell } from '../components/Shell';
import { Button, LinkButton, Notice, PageHead } from '../components/ui';
import type { MusicProfile } from '../lib/contracts';
import { errorCode, errorMessage, useApp } from '../state/AppContext';

export function MyList() {
  const { backend, me, refresh } = useApp();
  const [music, setMusic] = useState<MusicProfile>(() =>
    starterMusic(me?.music ?? { artists: [], tracks: [], genres: [], minutes: null }),
  );
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setTried(true);
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await backend.saveMusic(tidyMusic(music));
      await refresh();
      setSaved(true);
    } catch (err) {
      const code = errorCode(err);
      setError(
        code === 'rate_limited'
          ? 'You have changed your list several times in the last hour. Try again later.'
          : code === 'invalid_input'
            ? 'One of the entries could not be saved. Check for very long names or repeated rows.'
            : errorMessage(err),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <div className="column">
        <PageHead
          kicker="My list"
          title="Your year in music."
          lede="Saving a change re-runs your search against everyone already here. Matches that no longer fit are removed."
        />
        <MusicEditor
          value={music}
          onChange={(next) => {
            setMusic(next);
            setSaved(false);
          }}
          showErrors={tried}
        />
        {error ? (
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        ) : null}
        {saved ? (
          <Notice tone="ok" role="status">
            Saved. Your search is using the new list.
          </Notice>
        ) : null}
        <div className="actions actions--sticky">
          <Button busy={busy} onClick={() => void save()}>
            Save my list
          </Button>
          <LinkButton to="/waiting" variant="ghost">
            Back to search
          </LinkButton>
        </div>
      </div>
    </Shell>
  );
}
