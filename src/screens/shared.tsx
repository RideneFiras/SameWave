import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, Check, Field, Notice } from '../components/ui';
import { DemoBackend } from '../lib/backend';
import {
  LIMITS,
  SOCIAL_PLATFORMS,
  type Contact,
  type Entitlement,
  type ShareField,
  type SocialPlatform,
} from '../lib/contracts';
import { errorCode, errorMessage, useApp } from '../state/AppContext';

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
}

export function daysUntil(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

export const FIELD_LABEL: Record<ShareField, string> = {
  nickname: 'Nickname',
  social: 'Social handle',
  top_lists: 'Full top lists',
};

export const PLATFORM_LABEL: Record<SocialPlatform, string> = {
  instagram: 'Instagram',
  x: 'X',
  tiktok: 'TikTok',
  discord: 'Discord',
  lastfm: 'Last.fm',
  other: 'Other',
};

export function listFields(fields: ShareField[]): string {
  return fields.map((f) => FIELD_LABEL[f].toLowerCase()).join(', ');
}

export function creditsLeft(e: Entitlement): number {
  return Math.max(0, e.limit - e.consumed - e.reserved);
}

/** Plain-language account of the free connection allowance. */
export function QuotaLine({ entitlement }: { entitlement: Entitlement }) {
  if (entitlement.unlimited) {
    return <p className="quota">Connections are unlimited during the launch period.</p>;
  }
  const left = creditsLeft(entitlement);
  return (
    <p className="quota">
      <span className="quota__pips" aria-hidden="true">
        {Array.from({ length: entitlement.limit }, (_, i) => (
          <i
            key={i}
            className={
              i < entitlement.consumed ? 'is-used' : i < entitlement.consumed + entitlement.reserved ? 'is-held' : ''
            }
          />
        ))}
      </span>
      <span>
        <strong>
          {left} of {entitlement.limit}
        </strong>{' '}
        free connections left
        {entitlement.reserved > 0 ? ` (${entitlement.reserved} held by requests awaiting an answer)` : ''}.
      </span>
    </p>
  );
}

interface SharingChooserProps {
  value: ShareField[];
  onChange: (fields: ShareField[]) => void;
  contact: Contact | null;
  onContactSaved: () => void;
  legend: string;
  disabled?: boolean;
}

/** Nickname is always part of a connection; the handle and full list are opt-in. */
export function SharingChooser({ value, onChange, contact, onContactSaved, legend, disabled }: SharingChooserProps) {
  const [editing, setEditing] = useState(false);
  const toggle = (field: ShareField, on: boolean) =>
    onChange(on ? [...new Set([...value, field])] : value.filter((f) => f !== field));
  return (
    <fieldset className="sharing">
      <legend className="h3">{legend}</legend>
      <Check
        label="My nickname"
        description="Always shared with a connection."
        checked
        disabled
        onChange={() => undefined}
      />
      <Check
        label={contact ? `My ${PLATFORM_LABEL[contact.platform]} handle: ${contact.handle}` : 'My social handle'}
        description={
          contact ? 'So you can talk somewhere you already use.' : 'Add a handle first if you want to share one.'
        }
        checked={value.includes('social') && Boolean(contact)}
        disabled={disabled || !contact}
        onChange={(on) => toggle('social', on)}
      />
      {editing ? (
        <ContactForm
          contact={contact}
          onDone={() => {
            setEditing(false);
            onContactSaved();
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <Button variant="quiet" small onClick={() => setEditing(true)} disabled={disabled}>
          {contact ? 'Change handle' : '+ Add a handle'}
        </Button>
      )}
      <Check
        label="My full top lists"
        description="Every artist, song and genre you entered, not only the shared ones."
        checked={value.includes('top_lists')}
        disabled={disabled}
        onChange={(on) => toggle('top_lists', on)}
      />
    </fieldset>
  );
}

interface ContactFormProps {
  contact: Contact | null;
  onDone: () => void;
  onCancel?: () => void;
}

export function ContactForm({ contact, onDone, onCancel }: ContactFormProps) {
  const { backend, refresh } = useApp();
  const [platform, setPlatform] = useState<SocialPlatform>(contact?.platform ?? 'instagram');
  const [handle, setHandle] = useState(contact?.handle ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(next: Contact | null) {
    setBusy(true);
    setError(null);
    try {
      await backend.saveContact(next);
      await refresh();
      onDone();
    } catch (err) {
      setError(
        errorCode(err) === 'invalid_input'
          ? 'That handle is not valid. Use the handle only, without spaces or a link.'
          : errorMessage(err),
      );
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const clean = handle.trim().replace(/^@/, '');
    if (!clean) {
      setError('Type your handle.');
      return;
    }
    if (/\s|https?:|\//i.test(clean)) {
      setError('Use the handle only, without spaces or a link.');
      return;
    }
    void save({ platform, handle: clean });
  }

  return (
    <form className="contact" onSubmit={submit} noValidate>
      <div className="field">
        <label className="field__label" htmlFor="contact-platform">
          Platform
        </label>
        <select
          id="contact-platform"
          className="field__input"
          value={platform}
          onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
        >
          {SOCIAL_PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {PLATFORM_LABEL[p]}
            </option>
          ))}
        </select>
      </div>
      <Field
        label="Handle"
        name="handle"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={LIMITS.handleMax}
        value={handle}
        onChange={(e) => setHandle(e.target.value)}
        hint="Stored privately. Shown only to connections you choose."
        error={error}
      />
      <div className="actions">
        <Button type="submit" small busy={busy}>
          Save handle
        </Button>
        {contact ? (
          <Button variant="quiet" small disabled={busy} onClick={() => void save(null)}>
            Remove
          </Button>
        ) : null}
        {onCancel ? (
          <Button variant="quiet" small disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}

/** Demo-only switchboard for playing the other side of the story. */
export function DemoPanel({ title = 'Demo controls', children }: { title?: string; children: ReactNode }) {
  const { backend } = useApp();
  if (!(backend instanceof DemoBackend)) return null;
  return (
    <aside className="demo-panel" aria-label={title}>
      <p className="demo-panel__title">{title}</p>
      <p className="demo-panel__note">Stand in for other listeners. Nothing here exists outside this browser.</p>
      <div className="demo-panel__actions">{children}</div>
    </aside>
  );
}

export function useDemoControls() {
  const { backend } = useApp();
  return backend instanceof DemoBackend ? backend.controls : null;
}

export function ActionError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Notice tone="error" role="alert">
      {message}
    </Notice>
  );
}
