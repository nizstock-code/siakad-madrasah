import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const isPlaceholder =
  !rawUrl ||
  !rawKey ||
  rawUrl.includes('YOUR_PROJECT_REF') ||
  rawKey.includes('YOUR_SUPABASE_');

export const isSupabaseConfigured = !isPlaceholder;

export const supabaseConfigInfo = {
  url: isSupabaseConfigured ? rawUrl : '',
  keyMode: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ? 'Publishable Key' : 'Anon Public Key',
  configured: isSupabaseConfigured,
};

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env.local.'
    );
  }
  return supabase;
}
