/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_DEMO?: string;
  readonly VITE_GOOGLE_AUTH?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_EMAIL_FEATURES?: string;
  readonly VITE_VAPID_PUBLIC_KEY?: string;
}
