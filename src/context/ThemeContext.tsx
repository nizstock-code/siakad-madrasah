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
  | 'liquid-glass'
  | 'soft-lavender'
  | 'dark-glass'
  | 'classic-madrasah';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  subtitle: string;
  swatches: [string, string, string];
  isDark: boolean;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'liquid-glass',
    name: 'Liquid Glass',
    subtitle: 'Frosted glass pastel + neon glow',
    swatches: ['#AA97F3', '#67E8F9', '#F9A8D4'],
    isDark: false,
  },
  {
    id: 'soft-lavender',
    name: 'Soft Pastel Lavender',
    subtitle: 'Ungu pastel solid bersih & lembut',
    swatches: ['#846EDE', '#AA97F3', '#F3F4FA'],
    isDark: false,
  },
  {
    id: 'dark-glass',
    name: 'Dark Glassmorphism',
    subtitle: 'Malam premium + neon cyan & ungu',
    swatches: ['#0F172A', '#38BDF8', '#A855F7'],
    isDark: true,
  },
  {
    id: 'classic-madrasah',
    name: 'Classic Madrasah',
    subtitle: 'Hijau madrasah lembut & krem hangat',
    swatches: ['#0F766E', '#34D399', '#F6F1E5'],
    isDark: false,
  },
];

const STORAGE_KEY = 'siakad-ma-theme';
const DEFAULT_THEME: ThemeId = 'liquid-glass';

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
