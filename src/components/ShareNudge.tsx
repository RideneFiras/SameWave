import { LinkButton } from './ui';

/** A loud, friendly invitation to share. Samewave grows only when people bring people. */
export function ShareNudge({ title, text, cta, to = '/card' }: { title: string; text: string; cta: string; to?: string }) {
  return (
    <aside className="share-nudge" aria-label="Share Samewave">
      <p className="share-nudge__title">{title}</p>
      <p className="share-nudge__text">{text}</p>
      <LinkButton to={to}>{cta}</LinkButton>
    </aside>
  );
}
