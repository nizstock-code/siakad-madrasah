/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_SCHOOL_NAME?: string;
  readonly VITE_TAHUN_AJARAN?: string;
  readonly VITE_SEMESTER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
