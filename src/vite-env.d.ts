/// <reference types="vite/client" />
declare module '@fontsource-variable/big-shoulders-display';
declare module '@fontsource-variable/instrument-sans';

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_DEMO?: string;
  readonly VITE_GOOGLE_AUTH?: string;
  readonly VITE_CONTACT_EMAIL?: string;
}
