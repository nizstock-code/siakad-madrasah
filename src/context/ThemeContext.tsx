import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ThemeId =
  | 'classic-madrasah'
  | 'liquid-glass'
  | 'dark-glass';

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
const DEFAULT_THEME: ThemeId = 'classic-madrasah';

function isValidTheme(value: string | null): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}

interface ThemeContextValue {
  theme: ThemeId;
  themeMeta: ThemeMeta;
  setTheme: (next: ThemeId) => void;
  themes: ThemeMeta[];
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    if (typeof window === 'undefined') return DEFAULT_THEME;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return isValidTheme(saved) ? saved : DEFAULT_THEME;
    } catch {
      return DEFAULT_THEME;
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme === 'dark-glass' ? 'dark' : 'light';
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
  }, []);

  const themeMeta = useMemo(
    () => THEMES.find((t) => t.id === theme) ?? THEMES[0],
    [theme]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, themeMeta, setTheme, themes: THEMES }),
    [theme, themeMeta, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme harus digunakan di dalam ThemeProvider');
  return ctx;
}
