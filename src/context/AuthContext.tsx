import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { ROLE_META } from '../lib/constants';
import { mapAuthErrorMessage } from '../lib/format';
import type { EditableModule, MenuKey, Pengguna } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  authUser: User | null;
  profile: Pengguna | null;
  isLoading: boolean;
  authError: string | null;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  canEdit: (moduleName: EditableModule) => boolean;
  hasMenu: (menu: MenuKey) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Pengguna | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('pengguna')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      setAuthError(
        `Gagal memuat profil peran pengguna dari tabel public.pengguna: ${error.message}`
      );
      return null;
    }

    if (!data) {
      setAuthError(
        'Akun Auth ditemukan, tetapi profil Anda belum terdaftar di tabel public.pengguna. Hubungi TU/Admin.'
      );
      return null;
    }

    if (!data.is_active) {
      setAuthError('Akun Anda sedang dinonaktifkan. Hubungi TU/Admin madrasah.');
      await supabase.auth.signOut();
      return null;
    }

    setAuthError(null);
    return data as Pengguna;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session?.user) {
      setProfile(null);
      return;
    }
    const p = await loadProfile(session.user.id);
    setProfile(p);
  }, [session?.user, loadProfile]);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setAuthError(mapAuthErrorMessage(error.message));
        setIsLoading(false);
        return;
      }
      setSession(data.session);
      if (data.session?.user) {
        const p = await loadProfile(data.session.user.id);
        if (mounted) setProfile(p);
      }
      if (mounted) setIsLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (!nextSession?.user) {
        setProfile(null);
        setAuthError(null);
        setIsLoading(false);
        return;
      }
      // Jangan memanggil async query langsung secara sinkron di callback auth lock
      window.setTimeout(async () => {
        if (!mounted) return;
        const p = await loadProfile(nextSession.user.id);
        if (mounted) {
          setProfile(p);
          setIsLoading(false);
        }
      }, 0);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      return {
        error:
          'Supabase belum dikonfigurasi. Lengkapi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env.local.',
      };
    }
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      return { error: mapAuthErrorMessage(error.message) };
    }
    if (data.user) {
      const p = await loadProfile(data.user.id);
      setProfile(p);
      if (!p) {
        return { error: 'Profil peran pengguna tidak aktif atau belum terdaftar di tabel pengguna.' };
      }
    }
    return { error: null };
  }, [loadProfile]);

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) {
      return { error: 'Supabase belum dikonfigurasi.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/`,
    });
    if (error) return { error: mapAuthErrorMessage(error.message) };
    return { error: null };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setAuthError(null);
  }, []);

  const canEdit = useCallback(
    (moduleName: EditableModule) => {
      if (!profile) return false;
      return Boolean(ROLE_META[profile.role]?.canEdit[moduleName]);
    },
    [profile]
  );

  const hasMenu = useCallback(
    (menu: MenuKey) => {
      if (!profile) return false;
      return Boolean(ROLE_META[profile.role]?.menus.includes(menu));
    },
    [profile]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      authUser: session?.user ?? null,
      profile,
      isLoading,
      authError,
      isConfigured: isSupabaseConfigured,
      signIn,
      resetPassword,
      signOut,
      refreshProfile,
      canEdit,
      hasMenu,
    }),
    [session, profile, isLoading, authError, signIn, resetPassword, signOut, refreshProfile, canEdit, hasMenu]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
