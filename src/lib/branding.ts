import { DEFAULT_PENGATURAN } from './constants';
import type { MadrasahBranding } from './supabase';
import type { Pengaturan, ThemeId } from '../types/database';

const BRANDING_CACHE_KEY = 'siakad-branding-cache-v1';

export function isValidThemeId(value: unknown): value is ThemeId {
  return value === 'classic-madrasah' || value === 'liquid-glass' || value === 'dark-glass';
}

export function getDefaultBranding(): MadrasahBranding {
  return {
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
}

export function normalizeBranding(
  partial?: Partial<MadrasahBranding & Pengaturan> | null
): MadrasahBranding {
  const base = getDefaultBranding();
  if (!partial) return base;

  const logoUtama =
    (partial.logo_utama_url ?? '').trim() || (partial.logo_url ?? '').trim() || '';

  return {
    nama_madrasah: (partial.nama_madrasah ?? '').trim() || base.nama_madrasah,
    nsm: partial.nsm ?? base.nsm,
    npsn: partial.npsn ?? base.npsn,
    tahun_ajaran: (partial.tahun_ajaran ?? '').trim() || base.tahun_ajaran,
    semester_aktif: partial.semester_aktif === 'Genap' ? 'Genap' : 'Ganjil',
    alamat: partial.alamat ?? base.alamat,
    logo_url: logoUtama,
    logo_utama_url: logoUtama,
    logo_login_url: (partial.logo_login_url ?? '').trim() || base.logo_login_url,
    favicon_url: (partial.favicon_url ?? '').trim() || base.favicon_url,
    tema_default: isValidThemeId(partial.tema_default) ? partial.tema_default : base.tema_default,
    izinkan_ganti_tema:
      typeof partial.izinkan_ganti_tema === 'boolean'
        ? partial.izinkan_ganti_tema
        : base.izinkan_ganti_tema,
    app_title: (partial.app_title ?? '').trim() || base.app_title,
    app_header_name: (partial.app_header_name ?? '').trim() || base.app_header_name,
    login_subtitle: (partial.login_subtitle ?? '').trim() || base.login_subtitle,
    login_watermark: (partial.login_watermark ?? '').trim() || base.login_watermark,
  };
}

export function normalizePengaturan(partial?: Partial<Pengaturan> | null): Pengaturan {
  const branding = normalizeBranding(partial);
  return {
    ...DEFAULT_PENGATURAN,
    ...(partial ?? {}),
    id: 1,
    nama_madrasah: branding.nama_madrasah,
    nsm: branding.nsm,
    npsn: branding.npsn,
    tahun_ajaran: branding.tahun_ajaran,
    semester_aktif: branding.semester_aktif,
    alamat: branding.alamat,
    logo_url: branding.logo_utama_url,
    logo_utama_url: branding.logo_utama_url,
    logo_login_url: branding.logo_login_url,
    favicon_url: branding.favicon_url,
    tema_default: branding.tema_default,
    izinkan_ganti_tema: branding.izinkan_ganti_tema,
    app_title: branding.app_title,
    app_header_name: branding.app_header_name,
    login_subtitle: branding.login_subtitle,
    login_watermark: branding.login_watermark,
  };
}

export function loadCachedBranding(): MadrasahBranding {
  if (typeof window === 'undefined') return getDefaultBranding();
  try {
    const raw = window.localStorage.getItem(BRANDING_CACHE_KEY);
    if (!raw) return getDefaultBranding();
    return normalizeBranding(JSON.parse(raw) as Partial<MadrasahBranding>);
  } catch {
    return getDefaultBranding();
  }
}

export function saveCachedBranding(branding: MadrasahBranding): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify(branding));
  } catch {
    // Abaikan jika quota localStorage penuh (misal base64 gambar sangat besar)
  }
}

function guessIconMimeType(href: string): string {
  const lower = href.toLowerCase().split('?')[0];
  if (lower.startsWith('data:image/svg+xml') || lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.startsWith('data:image/jpeg') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  if (lower.startsWith('data:image/webp') || lower.endsWith('.webp')) return 'image/webp';
  return 'image/png';
}

export function applyDocumentBranding(branding: MadrasahBranding): void {
  if (typeof document === 'undefined') return;

  const title = branding.app_title || DEFAULT_PENGATURAN.app_title;
  if (document.title !== title) {
    document.title = title;
  }

  const href = branding.favicon_url || DEFAULT_PENGATURAN.favicon_url;
  const mime = guessIconMimeType(href);

  let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!iconLink) {
    iconLink = document.createElement('link');
    iconLink.rel = 'icon';
    document.head.appendChild(iconLink);
  }
  if (iconLink.getAttribute('href') !== href) {
    iconLink.setAttribute('href', href);
  }
  iconLink.setAttribute('type', mime);

  let appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (!appleLink) {
    appleLink = document.createElement('link');
    appleLink.rel = 'apple-touch-icon';
    document.head.appendChild(appleLink);
  }
  if (appleLink.getAttribute('href') !== href) {
    appleLink.setAttribute('href', href);
  }
}
