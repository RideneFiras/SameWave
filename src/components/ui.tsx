import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import type { ErrorCode } from '../lib/contracts';

type Variant = 'solid' | 'ghost' | 'quiet' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  busy?: boolean;
  small?: boolean;
}

export function Button({ variant = 'solid', busy, small, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`btn btn--${variant} ${small ? 'btn--small' : ''} ${className ?? ''}`}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  variant = 'solid',
  small,
  className,
  ...rest
}: LinkProps & { variant?: Variant; small?: boolean }) {
  return <Link {...rest} className={`btn btn--${variant} ${small ? 'btn--small' : ''} ${className ?? ''}`} />;
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  hideLabel?: boolean;
}

export function Field({ label, hint, error, hideLabel, className, id, ...rest }: FieldProps) {
  const auto = useId();
  const inputId = id ?? auto;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className={`field ${error ? 'field--error' : ''} ${className ?? ''}`}>
      <label htmlFor={inputId} className={hideLabel ? 'visually-hidden' : 'field__label'}>
        {label}
      </label>
      <input
        id={inputId}
        className="field__input"
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        {...rest}
      />
      {hint ? (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface ToggleProps {
  label: string;
  description?: ReactNode;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  name?: string;
}

/** A labelled checkbox drawn as a switch. The whole row is the touch target. */
export function Toggle({ label, description, checked, onChange, disabled, name }: ToggleProps) {
  const id = useId();
  return (
    <div className="toggle">
      <input
        id={id}
        name={name}
        type="checkbox"
        role="switch"
        className="toggle__input"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={description ? `${id}-d` : undefined}
      />
      <label htmlFor={id} className="toggle__label">
        <span className="toggle__track" aria-hidden="true">
          <span className="toggle__thumb" />
        </span>
        <span className="toggle__text">{label}</span>
        <span className="toggle__state" aria-hidden="true">
          {checked ? 'On' : 'Off'}
        </span>
      </label>
      {description ? (
        <p id={`${id}-d`} className="toggle__desc">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function Check({
  label,
  description,
  checked,
  onChange,
  disabled,
  required,
}: ToggleProps & { required?: boolean }) {
  const id = useId();
  return (
    <div className="check">
      <input
        id={id}
        type="checkbox"
        className="check__input"
        checked={checked}
        disabled={disabled}
        required={required}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={description ? `${id}-d` : undefined}
      />
      <label htmlFor={id} className="check__label">
        {label}
      </label>
      {description ? (
        <p id={`${id}-d`} className="check__desc">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
  role,
}: {
  tone?: 'info' | 'warn' | 'error' | 'ok';
  title?: string;
  children: ReactNode;
  role?: 'alert' | 'status';
}) {
  return (
    <div className={`notice notice--${tone}`} role={role}>
      {title ? <p className="notice__title">{title}</p> : null}
      <div className="notice__body">{children}</div>
    </div>
  );
}

export function Kicker({ children }: { children: ReactNode }) {
  return <p className="kicker">{children}</p>;
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="loading__bars" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span>{label}…</span>
    </div>
  );
}

const ERROR_TEXT: Partial<Record<ErrorCode, string>> = {
  network: 'We could not reach the server. Check your connection.',
  not_authenticated: 'Your session has ended. Sign in again.',
  not_available: 'This is no longer available.',
  not_allowed: 'You do not have access to this page.',
};

export function ErrorState({ code, retry }: { code: ErrorCode; retry?: () => void }) {
  return (
    <div className="state" role="alert">
      <p className="state__title">That did not load.</p>
      <p>{ERROR_TEXT[code] ?? 'Something went wrong on our side.'}</p>
      {retry ? (
        <Button variant="ghost" onClick={retry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="state">
      <p className="state__title">{title}</p>
      {children}
    </div>
  );
}

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions: ReactNode;
}

/** Modal built on the native dialog element: focus trap and Escape come for free. */
export function Dialog({ open, title, onClose, children, actions }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog__inner">
        <h2 id={titleId} className="dialog__title">
          {title}
        </h2>
        <div className="dialog__body">{children}</div>
        <div className="dialog__actions">{actions}</div>
      </div>
    </dialog>
  );
}

export function PageHead({ kicker, title, lede }: { kicker?: string; title: string; lede?: ReactNode }) {
  return (
    <header className="pagehead">
      {kicker ? <Kicker>{kicker}</Kicker> : null}
      <h1 className="pagehead__title">{title}</h1>
      {lede ? <p className="pagehead__lede">{lede}</p> : null}
    </header>
  );
}
