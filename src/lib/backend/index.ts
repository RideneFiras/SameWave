import type { Backend } from '../contracts';
import { DemoBackend } from './demo';
import { SupabaseBackend } from './supabase';

export type BackendChoice =
  { kind: 'ready'; backend: Backend } | { kind: 'misconfigured'; reason: string };

/**
 * Demo mode must be asked for explicitly (`vite --mode demo` or VITE_DEMO=1).
 * A build without Supabase settings and without the demo flag refuses to run
 * rather than quietly showing invented data.
 */
export function chooseBackend(): BackendChoice {
  const env = import.meta.env;
  if (env.MODE === 'demo' || env.VITE_DEMO === '1') {
    return { kind: 'ready', backend: new DemoBackend() };
  }
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return {
      kind: 'misconfigured',
      reason:
        'VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are not set. Copy .env.example to .env.local, or run the demo with "npm run dev:demo".',
    };
  }
  if (/secret|service_role/i.test(key)) {
    return { kind: 'misconfigured', reason: 'A secret key must never be used in the browser.' };
  }
  return {
    kind: 'ready',
    backend: new SupabaseBackend({ url, publishableKey: key, googleEnabled: env.VITE_GOOGLE_AUTH === '1' }),
  };
}

export { DemoBackend } from './demo';
export { SupabaseBackend } from './supabase';
