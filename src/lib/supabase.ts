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
  logo_login_url: string;
  logo_utama_url: string;
  favicon_url: string;
  tema_default: 'classic-madrasah' | 'liquid-glass' | 'dark-glass';
  izinkan_ganti_tema: boolean;
  app_title: string;
  app_header_name: string;
  login_subtitle: string;
  login_watermark: string;
}

function isValidThemeId(value: unknown): value is MadrasahBranding['tema_default'] {
  return value === 'classic-madrasah' || value === 'liquid-glass' || value === 'dark-glass';
}

function mapBrandingRow(row: Record<string, unknown>, fallback: MadrasahBranding): MadrasahBranding {
  const logoUrl = String(row.logo_url ?? '').trim();
  const logoUtamaUrl = String(row.logo_utama_url ?? '').trim() || logoUrl;
  return {
    nama_madrasah: String(row.nama_madrasah ?? '').trim() || fallback.nama_madrasah,
    nsm: String(row.nsm ?? ''),
    npsn: String(row.npsn ?? ''),
    tahun_ajaran: String(row.tahun_ajaran ?? '').trim() || fallback.tahun_ajaran,
    semester_aktif: row.semester_aktif === 'Genap' ? 'Genap' : 'Ganjil',
    alamat: String(row.alamat ?? '') || fallback.alamat,
    logo_url: logoUtamaUrl,
    logo_login_url: String(row.logo_login_url ?? '').trim() || fallback.logo_login_url,
    logo_utama_url: logoUtamaUrl,
    favicon_url: String(row.favicon_url ?? '').trim() || fallback.favicon_url,
    tema_default: isValidThemeId(row.tema_default) ? row.tema_default : fallback.tema_default,
    izinkan_ganti_tema:
      typeof row.izinkan_ganti_tema === 'boolean'
        ? row.izinkan_ganti_tema
        : fallback.izinkan_ganti_tema,
    app_title: String(row.app_title ?? '').trim() || fallback.app_title,
    app_header_name: String(row.app_header_name ?? '').trim() || fallback.app_header_name,
    login_subtitle: String(row.login_subtitle ?? '').trim() || fallback.login_subtitle,
    login_watermark: String(row.login_watermark ?? '').trim() || fallback.login_watermark,
  };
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
    logo_login_url: DEFAULT_PENGATURAN.logo_login_url,
    logo_utama_url: DEFAULT_PENGATURAN.logo_utama_url,
    favicon_url: DEFAULT_PENGATURAN.favicon_url,
    tema_default: DEFAULT_PENGATURAN.tema_default,
    izinkan_ganti_tema: DEFAULT_PENGATURAN.izinkan_ganti_tema,
    app_title: DEFAULT_PENGATURAN.app_title,
    app_header_name: DEFAULT_PENGATURAN.app_header_name,
    login_subtitle: DEFAULT_PENGATURAN.login_subtitle,
    login_watermark: DEFAULT_PENGATURAN.login_watermark,
  };

  if (!supabase) return fallback;
  try {
    const { data, error } = await supabase
      .from('pengaturan')
      .select(
        'nama_madrasah, nsm, npsn, tahun_ajaran, semester_aktif, alamat, logo_url, logo_login_url, logo_utama_url, favicon_url, tema_default, izinkan_ganti_tema, app_title, app_header_name, login_subtitle, login_watermark'
      )
      .eq('id', 1)
      .maybeSingle();

    if (!error && data) {
      return mapBrandingRow(data as Record<string, unknown>, fallback);
    }

    const { data: rpcData, error: rpcError } = await supabase.rpc('get_madrasah_branding');
    if (rpcError || !rpcData) return fallback;
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    if (!row) return fallback;
    return mapBrandingRow(row as Record<string, unknown>, fallback);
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
