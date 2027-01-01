import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  applyDocumentBranding,
  isValidThemeId,
  loadCachedBranding,
  normalizeBranding,
  saveCachedBranding,
} from '../lib/branding';
import { loadDemoData } from '../lib/demoStore';
import {
  fetchMadrasahBranding,
  isSupabaseConfigured,
  type MadrasahBranding,
} from '../lib/supabase';
import type { ThemeId } from '../types/database';

export type { ThemeId };

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  subtitle: string;
  swatches: [string, string, string];
  isDark: boolean;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'classic-madrasah',
    name: 'Classic Madrasah',
    subtitle: 'Hijau madrasah lembut & krem hangat',
    swatches: ['#0F766E', '#34D399', '#F6F1E5'],
    isDark: false,
  },
  {
    id: 'liquid-glass',
    name: 'Soft Pastel Liquid Glass',
    subtitle: 'Warna soft pastel & efek frosted liquid glass',
    swatches: ['#AA97F3', '#67E8F9', '#F9A8D4'],
    isDark: false,
  },
  {
    id: 'dark-glass',
    name: 'Dark Glassmorphism',
    subtitle: 'Gaya malam premium frosted dark glass',
    swatches: ['#0F172A', '#38BDF8', '#A855F7'],
    isDark: true,
  },
];

const STORAGE_KEY = 'siakad-ma-theme-v2';

function readSavedUserTheme(): ThemeId | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isValidThemeId(saved) ? saved : null;
  } catch {
    return null;
  }
}

interface ThemeContextValue {
  theme: ThemeId;
  themeMeta: ThemeMeta;
  defaultTheme: ThemeId;
  allowUserThemeSwitch: boolean;
  branding: MadrasahBranding;
  setTheme: (next: ThemeId) => void;
  applyBranding: (next: Partial<MadrasahBranding>) => void;
  refreshBranding: () => Promise<void>;
  themes: ThemeMeta[];
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [branding, setBrandingState] = useState<MadrasahBranding>(() => loadCachedBranding());
  const [userTheme, setUserTheme] = useState<ThemeId | null>(() => readSavedUserTheme());

  const defaultTheme: ThemeId = branding.tema_default;
  const allowUserThemeSwitch: boolean = branding.izinkan_ganti_tema;
  const theme: ThemeId = allowUserThemeSwitch ? (userTheme ?? defaultTheme) : defaultTheme;

  const applyBranding = useCallback((next: Partial<MadrasahBranding>) => {
    setBrandingState((prev) => {
      const merged = normalizeBranding({ ...prev, ...next });
      applyDocumentBranding(merged);
      saveCachedBranding(merged);
      return merged;
    });
  }, []);

  const refreshBranding = useCallback(async () => {
    if (!isSupabaseConfigured) {
      const demo = loadDemoData().pengaturan;
      const merged = normalizeBranding(demo);
      setBrandingState(merged);
      applyDocumentBranding(merged);
      saveCachedBranding(merged);
      return;
    }
    const fetched = await fetchMadrasahBranding();
    const merged = normalizeBranding(fetched);
    setBrandingState(merged);
    applyDocumentBranding(merged);
    saveCachedBranding(merged);
  }, []);

  // Sinkronkan dokumen (<title> & favicon) pada mount dan setiap perubahan branding
  useEffect(() => {
    applyDocumentBranding(branding);
    saveCachedBranding(branding);
  }, [branding]);

  // Ambil branding terbaru dari Supabase (publik/anon) atau localStorage demo saat aplikasi dimuat
  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured) {
      const merged = normalizeBranding(loadDemoData().pengaturan);
      setBrandingState(merged);
      applyDocumentBranding(merged);
      saveCachedBranding(merged);
      return;
    }
    fetchMadrasahBranding().then((fetched) => {
      if (!active) return;
      const merged = normalizeBranding(fetched);
      setBrandingState(merged);
      applyDocumentBranding(merged);
      saveCachedBranding(merged);
    });
    return () => {
      active = false;
    };
  }, []);

  // Terapkan data-theme dan color-scheme ke elemen <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme === 'dark-glass' ? 'dark' : 'light';
  }, [theme]);

  const setTheme = useCallback(
    (next: ThemeId) => {
      if (!allowUserThemeSwitch) return;
      setUserTheme(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Abaikan jika storage tidak tersedia
      }
    },
    [allowUserThemeSwitch]
  );

  const themeMeta = useMemo(
    () => THEMES.find((t) => t.id === theme) ?? THEMES[0],
    [theme]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeMeta,
      defaultTheme,
      allowUserThemeSwitch,
      branding,
      setTheme,
      applyBranding,
      refreshBranding,
      themes: THEMES,
    }),
    [
      theme,
      themeMeta,
      defaultTheme,
      allowUserThemeSwitch,
      branding,
      setTheme,
      applyBranding,
      refreshBranding,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme harus digunakan di dalam ThemeProvider');
  return ctx;
}
