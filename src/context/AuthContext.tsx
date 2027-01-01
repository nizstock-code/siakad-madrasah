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
  ROLE_DUMMY_ACCOUNTS,
} from '../lib/constants';
import {
  getDemoProfiles,
  getDemoUserId,
  setDemoUserId,
  updateDemoProfile,
} from '../lib/demoStore';
import { mapAuthErrorMessage } from '../lib/format';
import {
  formatNamaDenganGelar,
  mergeProfileWithOverride,
  saveProfileOverride,
} from '../lib/profileHelpers';
import type { EditableModule, MenuKey, Pengguna, RoleKey } from '../types/database';

export interface ProfileUpdatePayload {
  gelar_depan: string;
  nama_inti: string;
  gelar_belakang: string;
  nip: string;
  email: string;
  no_hp: string;
  alamat: string;
  avatar_url: string;
  password?: string;
}

export interface ProfileUpdateResult {
  error: string | null;
  notice?: string;
}

interface AuthContextValue {
  session: Session | null;
  authUser: User | null;
  /** Profil aktif saat ini (otomatis berubah sesuai role pratinjau jika admin berpindah role) */
  profile: Pengguna | null;
  /** Profil asli akun yang sedang login di Auth/Demo */
  realProfile: Pengguna | null;
  /** Semua peran asli milik pengguna yang login (dari kolom roles[]) */
  userRoles: RoleKey[];
  /** Peran aktif yang ditampilkan di UI (mengikuti akun dummy lengkap saat pratinjau role) */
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
  updateCurrentProfile: (payload: ProfileUpdatePayload) => Promise<ProfileUpdateResult>;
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
  const rawNama = String(row.nama ?? '').trim();

  // Ganti nama placeholder lama 'Administrator TU' dengan profil realistis Admin/TU
  const isLegacyPlaceholder = rawNama.toLowerCase() === 'administrator tu' && primary === 'admin';
  const fallbackAdmin = ROLE_DUMMY_ACCOUNTS.admin;

  const base: Pengguna = {
    ...(row as unknown as Pengguna),
    nama: isLegacyPlaceholder ? fallbackAdmin.nama : rawNama || fallbackAdmin.nama,
    gelar_depan: String(row.gelar_depan ?? (isLegacyPlaceholder ? fallbackAdmin.gelar_depan : '')),
    gelar_belakang: String(
      row.gelar_belakang ?? (isLegacyPlaceholder ? fallbackAdmin.gelar_belakang : '')
    ),
    nip: String(row.nip ?? (isLegacyPlaceholder ? fallbackAdmin.nip : '')),
    no_hp: String(row.no_hp ?? (isLegacyPlaceholder ? fallbackAdmin.no_hp : '')),
    alamat: String(row.alamat ?? (isLegacyPlaceholder ? fallbackAdmin.alamat : '')),
    avatar_url: String(row.avatar_url ?? ''),
    role: primary,
    roles,
    guru_id:
      typeof row.guru_id === 'number' ? row.guru_id : row.guru_id ? Number(row.guru_id) : null,
    kelas_binaan: String(row.kelas_binaan ?? ''),
    mapel_ampu: String(row.mapel_ampu ?? ''),
  };

  return mergeProfileWithOverride(base);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [realProfile, setRealProfile] = useState<Pengguna | null>(null);
  const [viewRole, setViewRoleState] = useState<RoleKey | null>(null);
  const [overrideTick, setOverrideTick] = useState(0);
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
        setRealProfile(null);
        return;
      }
      const found = getDemoProfiles().find((u) => u.id === uid && u.is_active) ?? null;
      setRealProfile(found ? hydrateProfile(found as unknown as Record<string, unknown>) : null);
      setOverrideTick((t) => t + 1);
      return;
    }
    if (!session?.user) {
      setRealProfile(null);
      return;
    }
    const p = await loadProfile(session.user.id);
    setRealProfile(p);
    setOverrideTick((t) => t + 1);
  }, [isDemoMode, session?.user, loadProfile]);

  useEffect(() => {
    if (isDemoMode) {
      const uid = getDemoUserId();
      if (uid) {
        const profiles = getDemoProfiles();
        const found = profiles.find((u) => u.id === uid && u.is_active) ?? null;
        if (found) {
          setRealProfile(hydrateProfile(found as unknown as Record<string, unknown>));
        } else {
          // Bersihkan session ID demo lama yang sudah tidak valid
          setDemoUserId(null);
        }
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
        if (mounted) setRealProfile(p);
      }
      if (mounted) setIsLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (!nextSession?.user) {
        setRealProfile(null);
        setAuthError(null);
        setIsLoading(false);
        return;
      }
      window.setTimeout(async () => {
        if (!mounted) return;
        const p = await loadProfile(nextSession.user.id);
        if (mounted) {
          setRealProfile(p);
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
      const rawIdentifier = email.trim().toLowerCase();
      const authEmail = rawIdentifier.includes('@')
        ? rawIdentifier
        : `${rawIdentifier}@manista.sch.id`;
      const { data, error } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password,
      });
      if (error) {
        return { error: mapAuthErrorMessage(error.message) };
      }
      if (data.user) {
        const p = await loadProfile(data.user.id);
        setRealProfile(p);
        setViewRoleState(null);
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
      setRealProfile(hydrateProfile(found as unknown as Record<string, unknown>));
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
    setRealProfile(null);
    setViewRoleState(null);
    setAuthError(null);
  }, [isDemoMode]);

  const userRoles = useMemo<RoleKey[]>(() => {
    if (!realProfile) return [];
    return normalizeRoles(realProfile.roles, realProfile.role);
  }, [realProfile]);

  const canSwitchRolePreview = userRoles.includes('admin');
  const isPreviewingRole = Boolean(canSwitchRolePreview && viewRole && viewRole !== 'admin');

  // Profil aktif: saat Admin berpindah role pratinjau, ganti seluruh persona ke akun dummy realistis role tsb
  const profile = useMemo<Pengguna | null>(() => {
    void overrideTick; // re-compute saat profil diperbarui di localStorage
    if (!realProfile) return null;

    if (canSwitchRolePreview && viewRole && viewRole !== 'admin') {
      const demoMatch = isDemoMode
        ? getDemoProfiles().find((u) => u.role === viewRole || u.roles?.includes(viewRole))
        : null;
      const basePersona = demoMatch ?? ROLE_DUMMY_ACCOUNTS[viewRole];
      return mergeProfileWithOverride({
        ...basePersona,
        roles: normalizeRoles(basePersona.roles, basePersona.role),
      });
    }

    return mergeProfileWithOverride(realProfile);
  }, [realProfile, canSwitchRolePreview, viewRole, isDemoMode, overrideTick]);

  const effectiveRoles = useMemo<RoleKey[]>(() => {
    if (!profile) return [];
    if (isPreviewingRole) {
      return normalizeRoles(profile.roles, profile.role);
    }
    return userRoles;
  }, [profile, isPreviewingRole, userRoles]);

  const effectiveRole = useMemo<RoleKey | null>(() => {
    if (isPreviewingRole && viewRole) return viewRole;
    if (effectiveRoles.length === 0) return null;
    return getPrimaryRole(effectiveRoles);
  }, [isPreviewingRole, viewRole, effectiveRoles]);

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

  const updateCurrentProfile = useCallback(
    async (payload: ProfileUpdatePayload): Promise<ProfileUpdateResult> => {
      if (!profile) {
        return { error: 'Sesi pengguna tidak ditemukan.' };
      }

      const formattedNama = formatNamaDenganGelar(
        payload.nama_inti,
        payload.gelar_depan,
        payload.gelar_belakang
      );
      const cleanEmail = payload.email.trim().toLowerCase();
      const profilePatch = {
        nama: formattedNama,
        gelar_depan: payload.gelar_depan.trim(),
        gelar_belakang: payload.gelar_belakang.trim(),
        nip: payload.nip.trim(),
        email: cleanEmail,
        no_hp: payload.no_hp.trim(),
        alamat: payload.alamat.trim(),
        avatar_url: payload.avatar_url.trim(),
      };

      // Simpan ke localStorage sebagai cache & fallback otomatis
      saveProfileOverride(profile.id, profilePatch);

      if (isDemoMode) {
        updateDemoProfile(profile.id, profilePatch);
        if (realProfile && realProfile.id === profile.id) {
          setRealProfile((prev) => (prev ? { ...prev, ...profilePatch } : prev));
        }
        setOverrideTick((t) => t + 1);
        return {
          error: null,
          notice: payload.password
            ? 'Profil dan kata sandi (Mode Demo) berhasil diperbarui.'
            : 'Profil berhasil diperbarui.',
        };
      }

      // Jika Admin sedang pratinjau akun dummy role lain di mode Supabase
      if (isPreviewingRole) {
        setOverrideTick((t) => t + 1);
        return {
          error: null,
          notice: 'Perubahan profil akun pratinjau berhasil disimpan secara lokal.',
        };
      }

      if (!supabase || !realProfile) {
        setOverrideTick((t) => t + 1);
        return { error: null, notice: 'Profil disimpan secara lokal.' };
      }

      // 1. Update tabel public.pengguna (fallback kolom dasar jika migrasi 004 belum dijalankan di remote DB)
      let dbFallbackNotice = '';
      const { error: fullErr } = await supabase
        .from('pengguna')
        .update(profilePatch)
        .eq('id', realProfile.id);

      if (fullErr) {
        const msgLower = fullErr.message.toLowerCase();
        const isMissingCol =
          fullErr.code === '42703' ||
          fullErr.code === 'PGRST204' ||
          msgLower.includes('column') ||
          msgLower.includes('schema cache');

        if (isMissingCol) {
          const { error: basicErr } = await supabase
            .from('pengguna')
            .update({ nama: formattedNama, email: cleanEmail })
            .eq('id', realProfile.id);
          if (basicErr) {
            return { error: `Gagal memperbarui profil di Supabase: ${basicErr.message}` };
          }
          dbFallbackNotice = ' (detail lanjutan & foto disimpan lokal hingga migrasi 004 dijalankan)';
        } else {
          return { error: `Gagal memperbarui profil di Supabase: ${fullErr.message}` };
        }
      }

      // 2. Update Auth password / email jika diubah
      const authUpdate: { email?: string; password?: string; data?: { nama: string } } = {
        data: { nama: formattedNama },
      };
      let emailChanged = false;
      if (cleanEmail && cleanEmail !== (realProfile.email || '').trim().toLowerCase()) {
        authUpdate.email = cleanEmail;
        emailChanged = true;
      }
      if (payload.password && payload.password.length >= 6) {
        authUpdate.password = payload.password;
      }

      if (authUpdate.email || authUpdate.password) {
        const { error: authUpdErr } = await supabase.auth.updateUser(authUpdate);
        if (authUpdErr) {
          return { error: mapAuthErrorMessage(authUpdErr.message) };
        }
      }

      const refreshed = await loadProfile(realProfile.id);
      if (refreshed) {
        setRealProfile(refreshed);
      } else {
        setRealProfile((prev) => (prev ? { ...prev, ...profilePatch } : prev));
      }
      setOverrideTick((t) => t + 1);

      let notice = 'Profil berhasil disimpan ke database' + dbFallbackNotice + '.';
      if (payload.password && emailChanged) {
        notice = 'Profil & kata sandi diperbarui. Periksa email baru Anda untuk konfirmasi perubahan email.';
      } else if (payload.password) {
        notice = 'Profil dan kata sandi baru berhasil disimpan.';
      } else if (emailChanged) {
        notice = 'Profil disimpan. Periksa kotak masuk email baru Anda jika konfirmasi email diaktifkan.';
      }

      return { error: null, notice };
    },
    [profile, realProfile, isDemoMode, isPreviewingRole, loadProfile]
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
      realProfile,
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
      updateCurrentProfile,
      canEdit,
      hasMenu,
      hasRole,
    }),
    [
      session,
      profile,
      realProfile,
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
      updateCurrentProfile,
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
