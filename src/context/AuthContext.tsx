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
import {
  getCombinedCanEdit,
  getCombinedMenus,
  getPrimaryRole,
  isDualRoleAccount,
  normalizeRoles,
} from '../lib/constants';
import { getDemoProfiles, getDemoUserId, setDemoUserId } from '../lib/demoStore';
import { mapAuthErrorMessage } from '../lib/format';
import type { EditableModule, MenuKey, Pengguna, RoleKey } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  authUser: User | null;
  profile: Pengguna | null;
  /** Semua peran asli milik pengguna (dari kolom roles[]) */
  userRoles: RoleKey[];
  /** Peran aktif yang ditampilkan di UI (admin dapat mempratinjau 1 peran) */
  effectiveRoles: RoleKey[];
  effectiveRole: RoleKey | null;
  isDualRole: boolean;
  isPreviewingRole: boolean;
  canSwitchRolePreview: boolean;
  isDemoMode: boolean;
  setViewRole: (role: RoleKey | null) => void;
  isLoading: boolean;
  authError: string | null;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signInDemo: (userId: string) => void;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  canEdit: (moduleName: EditableModule) => boolean;
  hasMenu: (menu: MenuKey) => boolean;
  hasRole: (role: RoleKey) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function hydrateProfile(row: Record<string, unknown>): Pengguna {
  const rawRoles = Array.isArray(row.roles) ? (row.roles as RoleKey[]) : null;
  const legacyRole = (row.role as RoleKey) ?? 'guru';
  const roles = normalizeRoles(rawRoles, legacyRole);
  const primary = getPrimaryRole(roles);
  return {
    ...(row as unknown as Pengguna),
    role: primary,
    roles,
    guru_id: typeof row.guru_id === 'number' ? row.guru_id : row.guru_id ? Number(row.guru_id) : null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Pengguna | null>(null);
  const [viewRole, setViewRoleState] = useState<RoleKey | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const isDemoMode = !isSupabaseConfigured;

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
    return hydrateProfile(data as Record<string, unknown>);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (isDemoMode) {
      const uid = getDemoUserId();
      if (!uid) {
        setProfile(null);
        return;
      }
      const found = getDemoProfiles().find((u) => u.id === uid && u.is_active) ?? null;
      setProfile(found ? hydrateProfile(found as unknown as Record<string, unknown>) : null);
      return;
    }
    if (!session?.user) {
      setProfile(null);
      return;
    }
    const p = await loadProfile(session.user.id);
    setProfile(p);
  }, [isDemoMode, session?.user, loadProfile]);

  useEffect(() => {
    if (isDemoMode) {
      const uid = getDemoUserId();
      if (uid) {
        const found = getDemoProfiles().find((u) => u.id === uid && u.is_active) ?? null;
        if (found) setProfile(hydrateProfile(found as unknown as Record<string, unknown>));
      }
      setIsLoading(false);
      return;
    }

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
  }, [isDemoMode, loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) {
        return {
          error:
            'Supabase belum dikonfigurasi. Gunakan tombol Mode Demo Lokal di bawah atau lengkapi file .env.local.',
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
          return {
            error: 'Profil peran pengguna tidak aktif atau belum terdaftar di tabel pengguna.',
          };
        }
      }
      return { error: null };
    },
    [loadProfile]
  );

  const signInDemo = useCallback(
    (userId: string) => {
      if (!isDemoMode) return;
      const found = getDemoProfiles().find((u) => u.id === userId);
      if (!found) return;
      setDemoUserId(found.id);
      setViewRoleState(null);
      setAuthError(null);
      setProfile(hydrateProfile(found as unknown as Record<string, unknown>));
    },
    [isDemoMode]
  );

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) {
      return { error: 'Fitur reset kata sandi memerlukan koneksi Supabase.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/`,
    });
    if (error) return { error: mapAuthErrorMessage(error.message) };
    return { error: null };
  }, []);

  const signOut = useCallback(async () => {
    if (isDemoMode) {
      setDemoUserId(null);
    } else if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setViewRoleState(null);
    setAuthError(null);
  }, [isDemoMode]);

  const userRoles = useMemo<RoleKey[]>(() => {
    if (!profile) return [];
    return normalizeRoles(profile.roles, profile.role);
  }, [profile]);

  const canSwitchRolePreview = userRoles.includes('admin');

  const effectiveRoles = useMemo<RoleKey[]>(() => {
    if (!profile) return [];
    if (canSwitchRolePreview && viewRole) return [viewRole];
    return userRoles;
  }, [profile, canSwitchRolePreview, viewRole, userRoles]);

  const effectiveRole = useMemo<RoleKey | null>(() => {
    if (effectiveRoles.length === 0) return null;
    return getPrimaryRole(effectiveRoles);
  }, [effectiveRoles]);

  const isPreviewingRole = Boolean(canSwitchRolePreview && viewRole && !userRoles.includes(viewRole));
  const isDualRole = useMemo(() => isDualRoleAccount(effectiveRoles), [effectiveRoles]);

  const setViewRole = useCallback(
    (role: RoleKey | null) => {
      if (!canSwitchRolePreview) return;
      if (!role || role === 'admin') {
        setViewRoleState(null);
      } else {
        setViewRoleState(role);
      }
    },
    [canSwitchRolePreview]
  );

  const realCanEdit = useMemo(() => getCombinedCanEdit(userRoles), [userRoles]);
  const viewCanEdit = useMemo(() => getCombinedCanEdit(effectiveRoles), [effectiveRoles]);
  const viewMenus = useMemo(() => new Set(getCombinedMenus(effectiveRoles)), [effectiveRoles]);

  const canEdit = useCallback(
    (moduleName: EditableModule) => {
      if (!profile) return false;
      // Tidak pernah menaikkan izin melebihi role asli di database
      return Boolean(realCanEdit[moduleName]) && Boolean(viewCanEdit[moduleName]);
    },
    [profile, realCanEdit, viewCanEdit]
  );

  const hasMenu = useCallback(
    (menu: MenuKey) => {
      if (!profile) return false;
      return viewMenus.has(menu);
    },
    [profile, viewMenus]
  );

  const hasRole = useCallback(
    (role: RoleKey) => effectiveRoles.includes(role),
    [effectiveRoles]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      authUser: session?.user ?? null,
      profile,
      userRoles,
      effectiveRoles,
      effectiveRole,
      isDualRole,
      isPreviewingRole,
      canSwitchRolePreview,
      isDemoMode,
      setViewRole,
      isLoading,
      authError,
      isConfigured: isSupabaseConfigured,
      signIn,
      signInDemo,
      resetPassword,
      signOut,
      refreshProfile,
      canEdit,
      hasMenu,
      hasRole,
    }),
    [
      session,
      profile,
      userRoles,
      effectiveRoles,
      effectiveRole,
      isDualRole,
      isPreviewingRole,
      canSwitchRolePreview,
      isDemoMode,
      setViewRole,
      isLoading,
      authError,
      signIn,
      signInDemo,
      resetPassword,
      signOut,
      refreshProfile,
      canEdit,
      hasMenu,
      hasRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
