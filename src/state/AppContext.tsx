import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DemoBackend } from '../lib/backend';
import {
  BackendError,
  type Backend,
  type ErrorCode,
  type Me,
  type NotificationView,
  type Session,
} from '../lib/contracts';

interface AppState {
  backend: Backend;
  /** undefined while the first session check is running. */
  session: Session | null | undefined;
  me: Me | null;
  meError: ErrorCode | null;
  notifications: NotificationView[];
  unread: number;
  online: boolean;
  /** Increments whenever data may have changed; screens refetch on it. */
  version: number;
  refresh: () => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function errorCode(error: unknown): ErrorCode {
  return error instanceof BackendError ? error.code : 'unknown';
}

const MESSAGES: Record<ErrorCode, string> = {
  not_authenticated: 'Your session has ended. Sign in again to continue.',
  profile_incomplete: 'Finish your profile and music list first.',
  invalid_input: 'Something in that form is not valid. Check it and try again.',
  rate_limited: 'That was a lot in a short time. Wait a little and try again.',
  quota_exhausted: 'You have used all your free connections.',
  not_available: 'That is no longer available.',
  not_allowed: 'You do not have access to that.',
  network: 'We could not reach the server. Check your connection and try again.',
  unknown: 'Something went wrong on our side. Try again in a moment.',
};

export function errorMessage(error: unknown): string {
  return MESSAGES[errorCode(error)];
}

export function AppProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null>(null);
  const [meError, setMeError] = useState<ErrorCode | null>(null);
  const [notifications, setNotifications] = useState<NotificationView[]>([]);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [version, setVersion] = useState(0);
  const userRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [nextMe, nextNotifications] = await Promise.all([
        backend.getMe(),
        backend.listNotifications().catch(() => [] as NotificationView[]),
      ]);
      setMe(nextMe);
      setNotifications(nextNotifications);
      setMeError(null);
    } catch (error) {
      setMeError(errorCode(error));
    }
    setVersion((v) => v + 1);
  }, [backend]);

  useEffect(() => {
    let active = true;
    const apply = (next: Session | null) => {
      if (!active) return;
      const changed = userRef.current !== (next?.userId ?? null);
      userRef.current = next?.userId ?? null;
      setSession(next);
      if (!next) {
        setMe(null);
        setNotifications([]);
        setMeError(null);
      } else if (changed) {
        void load();
      }
    };
    backend.getSession().then(apply, () => apply(null));
    const off = backend.onAuthChange(apply);
    return () => {
      active = false;
      off();
    };
  }, [backend, load]);

  useEffect(() => {
    if (!(backend instanceof DemoBackend)) return;
    return backend.onChange(() => {
      if (userRef.current) void load();
    });
  }, [backend, load]);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  // Pick up new matches or requests when the tab is looked at again. No polling.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && userRef.current) void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const value = useMemo<AppState>(
    () => ({
      backend,
      session,
      me,
      meError,
      notifications,
      unread: notifications.filter((n) => !n.readAt).length,
      online,
      version,
      refresh: load,
    }),
    [backend, session, me, meError, notifications, online, version, load],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; code: ErrorCode; retry: () => void }
  | { status: 'ready'; data: T; reload: () => void };

/** Loads data on mount and whenever app data changes. */
export function useLoad<T>(loader: (backend: Backend) => Promise<T>, deps: readonly unknown[] = []): LoadState<T> {
  const { backend, version } = useApp();
  const [state, setState] = useState<{ data?: T; code?: ErrorCode; loaded: boolean }>({ loaded: false });
  const [attempt, setAttempt] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const key = JSON.stringify(deps);

  useEffect(() => {
    let active = true;
    loaderRef.current(backend).then(
      (data) => active && setState({ data, loaded: true }),
      (error) => active && setState((prev) => ({ ...prev, code: errorCode(error), loaded: true })),
    );
    return () => {
      active = false;
    };
  }, [backend, version, attempt, key]);

  const retry = useCallback(() => {
    setState({ loaded: false });
    setAttempt((a) => a + 1);
  }, []);

  if (!state.loaded && state.data === undefined) return { status: 'loading' };
  if (state.data === undefined) return { status: 'error', code: state.code ?? 'unknown', retry };
  return { status: 'ready', data: state.data, reload: retry };
}
