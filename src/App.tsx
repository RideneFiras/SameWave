import { lazy, Suspense, useMemo, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Shell } from './components/Shell';
import { ErrorState, Loading } from './components/ui';
import { chooseBackend } from './lib/backend';
import { AppProvider, useApp } from './state/AppContext';
import { Landing } from './screens/Landing';
import { AuthCallback, SignIn } from './screens/SignIn';
import { OnboardingMusic, OnboardingProfile } from './screens/Onboarding';
import { Waiting } from './screens/Waiting';
import { Match } from './screens/Match';
import { Inbox } from './screens/Inbox';
import { MyList } from './screens/MyList';
import { Settings } from './screens/Settings';
import { Privacy, Terms } from './screens/Legal';
import { Support } from './screens/Support';
import { Misconfigured, NotFound, Unsubscribe } from './screens/Misc';

// Design exploration and the OCR harness exist in development builds only.
const ConceptRoutes = import.meta.env.DEV ? lazy(() => import('./concepts/ConceptRoutes')) : null;
const OcrHarness = import.meta.env.DEV ? lazy(() => import('./dev/OcrHarness')) : null;
const Card = lazy(() => import('./screens/Card'));
const Admin = lazy(() => import('./screens/Admin'));

function Pending({ theme }: { theme?: 'paper' | 'room' }) {
  return (
    <Shell theme={theme} narrow>
      <Loading />
    </Shell>
  );
}

/** Signed-in pages. `profile` additionally requires the onboarding step to be done. */
function Guard({ children, profile = true }: { children: ReactNode; profile?: boolean }) {
  const { session, me, meError, refresh } = useApp();
  const location = useLocation();
  if (session === undefined) return <Pending />;
  if (!session) return <Navigate to="/start" replace state={{ from: location.pathname }} />;
  if (!me) {
    if (meError) {
      return (
        <Shell narrow>
          <ErrorState code={meError} retry={() => void refresh()} />
        </Shell>
      );
    }
    return <Pending />;
  }
  if (profile && !me.profile) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Suspense fallback={<Pending />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/start" element={<SignIn />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route
          path="/onboarding"
          element={
            <Guard profile={false}>
              <OnboardingProfile />
            </Guard>
          }
        />
        <Route
          path="/onboarding/music"
          element={
            <Guard>
              <OnboardingMusic />
            </Guard>
          }
        />
        <Route
          path="/waiting"
          element={
            <Guard>
              <Waiting />
            </Guard>
          }
        />
        <Route
          path="/matches/:matchId"
          element={
            <Guard>
              <Match />
            </Guard>
          }
        />
        <Route
          path="/requests"
          element={
            <Guard>
              <Inbox />
            </Guard>
          }
        />
        <Route
          path="/profile"
          element={
            <Guard>
              <MyList />
            </Guard>
          }
        />
        <Route
          path="/settings"
          element={
            <Guard>
              <Settings />
            </Guard>
          }
        />
        <Route
          path="/card"
          element={
            <Guard>
              <Card />
            </Guard>
          }
        />
        <Route
          path="/admin"
          element={
            <Guard>
              <Admin />
            </Guard>
          }
        />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/support" element={<Support />} />
        <Route path="/unsubscribe" element={<Unsubscribe />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

export function App() {
  const choice = useMemo(() => chooseBackend(), []);
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          {ConceptRoutes ? <Route path="/concepts/*" element={<ConceptRoutes />} /> : null}
          {OcrHarness ? <Route path="/dev/ocr" element={<OcrHarness />} /> : null}
          <Route
            path="*"
            element={
              choice.kind === 'ready' ? (
                <AppProvider backend={choice.backend}>
                  <AppRoutes />
                </AppProvider>
              ) : (
                <Misconfigured reason={choice.reason} />
              )
            }
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
