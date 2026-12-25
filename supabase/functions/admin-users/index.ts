import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ROLE_PRIORITY = [
  'admin',
  'kepsek',
  'waka_kurikulum',
  'waka_kesiswaan',
  'wali_kelas',
  'guru',
] as const;

type RoleKey = (typeof ROLE_PRIORITY)[number];

const VALID_ROLES = new Set<string>(ROLE_PRIORITY);

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function normalizeRoles(rawRoles: unknown): RoleKey[] {
  if (!Array.isArray(rawRoles)) return [];
  const picked = new Set<RoleKey>();
  for (const r of rawRoles) {
    if (typeof r === 'string' && VALID_ROLES.has(r)) {
      picked.add(r as RoleKey);
    }
  }
  return ROLE_PRIORITY.filter((r) => picked.has(r));
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function sanitizeOptionalText(value: unknown, maxLen = 120): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('already been registered') || lower.includes('already exists')) {
    return 'Email tersebut sudah terdaftar pada akun lain.';
  }
  if (lower.includes('password') && lower.includes('short')) {
    return 'Password minimal 6 karakter.';
  }
  if (lower.includes('invalid email')) {
    return 'Format email tidak valid.';
  }
  return message;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Metode HTTP tidak diizinkan.' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Konfigurasi server Supabase tidak lengkap.' }, 500);
    }

    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return jsonResponse({ error: 'Token autentikasi tidak ditemukan.' }, 401);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !userData?.user) {
      return jsonResponse({ error: 'Sesi login tidak valid atau telah berakhir.' }, 401);
    }

    const callerId = userData.user.id;
    const { data: callerProfile, error: profileError } = await supabaseAdmin
      .from('pengguna')
      .select('id, role, roles, is_active')
      .eq('id', callerId)
      .maybeSingle();

    if (profileError || !callerProfile || !callerProfile.is_active) {
      return jsonResponse({ error: 'Akun peminta tidak aktif atau tidak ditemukan.' }, 403);
    }

    const callerRoles = Array.isArray(callerProfile.roles)
      ? callerProfile.roles
      : callerProfile.role
        ? [callerProfile.role]
        : [];
    const isAdmin = callerRoles.includes('admin') || callerProfile.role === 'admin';
    if (!isAdmin) {
      return jsonResponse({ error: 'Akses ditolak. Hanya Admin/TU yang dapat mengelola pengguna.' }, 403);
    }

    const payload = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!payload || typeof payload.action !== 'string') {
      return jsonResponse({ error: 'Payload permintaan tidak valid.' }, 400);
    }

    const action = payload.action;

    if (action === 'create') {
      const email = sanitizeOptionalText(payload.email, 160).toLowerCase();
      const password = typeof payload.password === 'string' ? payload.password : '';
      const nama = sanitizeOptionalText(payload.nama, 120);
      const username = sanitizeOptionalText(payload.username, 50) || null;
      const roles = normalizeRoles(payload.roles);
      const guruId =
        typeof payload.guru_id === 'number' && Number.isInteger(payload.guru_id) && payload.guru_id > 0
          ? payload.guru_id
          : null;
      const kelasBinaan = sanitizeOptionalText(payload.kelas_binaan, 40);
      const mapelAmpu = sanitizeOptionalText(payload.mapel_ampu, 80);
      const isActive = payload.is_active === undefined ? true : Boolean(payload.is_active);

      if (!email || !isValidEmail(email)) {
        return jsonResponse({ error: 'Email wajib diisi dengan format yang benar.' }, 400);
      }
      if (password.length < 6) {
        return jsonResponse({ error: 'Password minimal 6 karakter.' }, 400);
      }
      if (nama.length < 2) {
        return jsonResponse({ error: 'Nama lengkap minimal 2 karakter.' }, 400);
      }
      if (roles.length === 0) {
        return jsonResponse({ error: 'Pilih minimal 1 peran untuk akun ini.' }, 400);
      }

      const primaryRole = roles[0];

      const { data: createdAuth, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nama },
      });

      if (createAuthError || !createdAuth?.user) {
        return jsonResponse(
          { error: translateAuthError(createAuthError?.message ?? 'Gagal membuat akun auth.') },
          400
        );
      }

      const newUserId = createdAuth.user.id;
      const { data: insertedProfile, error: upsertError } = await supabaseAdmin
        .from('pengguna')
        .upsert(
          {
            id: newUserId,
            email,
            username,
            nama,
            role: primaryRole,
            roles,
            guru_id: guruId,
            kelas_binaan: kelasBinaan,
            mapel_ampu: mapelAmpu,
            is_active: isActive,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

      if (upsertError) {
        // Rollback auth user so no orphan remains
        await supabaseAdmin.auth.admin.deleteUser(newUserId).catch(() => {});
        const msg =
          upsertError.code === '23505'
            ? 'Username atau email sudah digunakan oleh pengguna lain.'
            : upsertError.message;
        return jsonResponse({ error: msg }, 400);
      }

      return jsonResponse({
        message: `Akun ${nama} berhasil dibuat.`,
        data: insertedProfile,
      });
    }

    if (action === 'update') {
      const userId = sanitizeOptionalText(payload.user_id, 64);
      const email = payload.email !== undefined ? sanitizeOptionalText(payload.email, 160).toLowerCase() : undefined;
      const password = typeof payload.password === 'string' && payload.password.length > 0 ? payload.password : undefined;
      const nama = sanitizeOptionalText(payload.nama, 120);
      const username = sanitizeOptionalText(payload.username, 50) || null;
      const roles = normalizeRoles(payload.roles);
      const guruId =
        typeof payload.guru_id === 'number' && Number.isInteger(payload.guru_id) && payload.guru_id > 0
          ? payload.guru_id
          : null;
      const kelasBinaan = sanitizeOptionalText(payload.kelas_binaan, 40);
      const mapelAmpu = sanitizeOptionalText(payload.mapel_ampu, 80);
      const isActive = payload.is_active === undefined ? true : Boolean(payload.is_active);

      if (!userId) {
        return jsonResponse({ error: 'ID pengguna wajib diisi.' }, 400);
      }
      if (email !== undefined && (!email || !isValidEmail(email))) {
        return jsonResponse({ error: 'Format email tidak valid.' }, 400);
      }
      if (password !== undefined && password.length < 6) {
        return jsonResponse({ error: 'Password baru minimal 6 karakter.' }, 400);
      }
      if (nama.length < 2) {
        return jsonResponse({ error: 'Nama lengkap minimal 2 karakter.' }, 400);
      }
      if (roles.length === 0) {
        return jsonResponse({ error: 'Pilih minimal 1 peran untuk akun ini.' }, 400);
      }
      if (userId === callerId && (!roles.includes('admin') || !isActive)) {
        return jsonResponse(
          { error: 'Tidak dapat menonaktifkan atau mencabut peran Admin dari akun Anda sendiri.' },
          400
        );
      }

      const authPatch: {
        email?: string;
        email_confirm?: boolean;
        password?: string;
        user_metadata?: { nama: string };
      } = {
        user_metadata: { nama },
      };
      if (email !== undefined) {
        authPatch.email = email;
        authPatch.email_confirm = true;
      }
      if (password !== undefined) {
        authPatch.password = password;
      }

      const { error: updateAuthError } = await supabaseAdmin.auth.admin.updateUserById(userId, authPatch);
      if (updateAuthError) {
        return jsonResponse({ error: translateAuthError(updateAuthError.message) }, 400);
      }

      const primaryRole = roles[0];
      const profilePatch: Record<string, unknown> = {
        username,
        nama,
        role: primaryRole,
        roles,
        guru_id: guruId,
        kelas_binaan: kelasBinaan,
        mapel_ampu: mapelAmpu,
        is_active: isActive,
      };
      if (email !== undefined) {
        profilePatch.email = email;
      }

      const { data: updatedProfile, error: updateProfileError } = await supabaseAdmin
        .from('pengguna')
        .update(profilePatch)
        .eq('id', userId)
        .select('*')
        .single();

      if (updateProfileError) {
        const msg =
          updateProfileError.code === '23505'
            ? 'Username atau email sudah digunakan oleh pengguna lain.'
            : updateProfileError.message;
        return jsonResponse({ error: msg }, 400);
      }

      return jsonResponse({
        message: `Data pengguna ${nama} berhasil diperbarui.`,
        data: updatedProfile,
      });
    }

    if (action === 'delete') {
      const userId = sanitizeOptionalText(payload.user_id, 64);
      if (!userId) {
        return jsonResponse({ error: 'ID pengguna wajib diisi.' }, 400);
      }
      if (userId === callerId) {
        return jsonResponse({ error: 'Anda tidak dapat menghapus akun Anda sendiri.' }, 400);
      }

      const { error: deleteAuthError } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (deleteAuthError) {
        return jsonResponse({ error: translateAuthError(deleteAuthError.message) }, 400);
      }

      await supabaseAdmin.from('pengguna').delete().eq('id', userId);

      return jsonResponse({
        message: 'Akun pengguna berhasil dihapus.',
        data: { id: userId },
      });
    }

    return jsonResponse({ error: `Aksi '${action}' tidak dikenali.` }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal server.';
    return jsonResponse({ error: message }, 500);
  }
});
