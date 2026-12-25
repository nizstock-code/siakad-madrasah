import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_PENGATURAN } from './constants';
import type { Semester } from '../types/database';

const REMEMBER_KEY = 'siakad-remember-me';

export function getRememberMe(): boolean {
  try {
    const val = window.localStorage.getItem(REMEMBER_KEY);
    return val !== 'false';
  } catch {
    return true;
  }
}

export function setRememberMe(remember: boolean): void {
  try {
    window.localStorage.setItem(REMEMBER_KEY, remember ? 'true' : 'false');
    // When switching storage mode, clear stale session tokens from the inactive storage
    const inactive = remember ? window.sessionStorage : window.localStorage;
    Object.keys(inactive).forEach((k) => {
      if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
        inactive.removeItem(k);
      }
    });
  } catch {
    // Ignore storage errors
  }
}

const authStorageAdapter = {
  getItem: (key: string): string | null => {
    try {
      if (getRememberMe()) {
        return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      }
      return window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      if (getRememberMe()) {
        window.localStorage.setItem(key, value);
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, value);
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage quota errors
    }
  },
  removeItem: (key: string): void => {
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore
    }
  },
};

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
        storage: authStorageAdapter,
      },
    })
  : null;

export interface MadrasahBranding {
  nama_madrasah: string;
  nsm: string;
  npsn: string;
  tahun_ajaran: string;
  semester_aktif: Semester;
  alamat: string;
  logo_url: string;
}

export async function fetchMadrasahBranding(): Promise<MadrasahBranding> {
  const fallback: MadrasahBranding = {
    nama_madrasah: DEFAULT_PENGATURAN.nama_madrasah,
    nsm: DEFAULT_PENGATURAN.nsm,
    npsn: DEFAULT_PENGATURAN.npsn,
    tahun_ajaran: DEFAULT_PENGATURAN.tahun_ajaran,
    semester_aktif: DEFAULT_PENGATURAN.semester_aktif,
    alamat: DEFAULT_PENGATURAN.alamat,
    logo_url: DEFAULT_PENGATURAN.logo_url,
  };

  if (!supabase) return fallback;
  try {
    const { data, error } = await supabase.rpc('get_madrasah_branding');
    if (error || !data) return fallback;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return fallback;
    return {
      nama_madrasah: row.nama_madrasah || fallback.nama_madrasah,
      nsm: row.nsm || '',
      npsn: row.npsn || '',
      tahun_ajaran: row.tahun_ajaran || fallback.tahun_ajaran,
      semester_aktif: row.semester_aktif === 'Genap' ? 'Genap' : 'Ganjil',
      alamat: row.alamat || fallback.alamat,
      logo_url: row.logo_url || '',
    };
  } catch {
    return fallback;
  }
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env.local.'
    );
  }
  return supabase;
}
