import type { Pengguna, RoleKey } from '../types/database';

const PROFILE_OVERRIDES_KEY = 'siakad-ma-profile-overrides-v1';

export type ProfileOverridePatch = Partial<
  Pick<
    Pengguna,
    'nama' | 'gelar_depan' | 'gelar_belakang' | 'nip' | 'email' | 'no_hp' | 'alamat' | 'avatar_url'
  >
>;

const PREFIX_TOKEN_RE = /^(prof|dr|drs|dra|ir|h|hj|kh|ust|ustadz|ustadzah|k\.h|nyai|hj\.|h\.)$/i;

/** Gabungkan gelar depan, nama inti, dan gelar belakang menjadi nama tampilan formal. */
export function formatNamaDenganGelar(
  namaInti: string,
  gelarDepan?: string,
  gelarBelakang?: string
): string {
  const depan = (gelarDepan ?? '').trim();
  const inti = namaInti.trim();
  const belakang = (gelarBelakang ?? '').trim().replace(/^,\s*/, '');

  const depanDanInti = depan ? `${depan} ${inti}`.trim() : inti;
  if (!depanDanInti) return belakang || 'Pengguna';
  return belakang ? `${depanDanInti}, ${belakang}` : depanDanInti;
}

/**
 * Memecah nama pengguna menjadi { gelar_depan, nama_inti, gelar_belakang }
 * agar input terpisah di modal Ubah Profil tidak menduplikasi gelar.
 */
export function splitNamaDanGelar(
  profile: Pick<Pengguna, 'nama' | 'gelar_depan' | 'gelar_belakang'>
): {
  gelar_depan: string;
  nama_inti: string;
  gelar_belakang: string;
} {
  const rawNama = (profile.nama || '').trim();
  const explicitDepan = (profile.gelar_depan || '').trim();
  const explicitBelakang = (profile.gelar_belakang || '').trim();

  if (explicitDepan || explicitBelakang) {
    let core = rawNama;
    if (explicitDepan && core.toLowerCase().startsWith(explicitDepan.toLowerCase())) {
      core = core.slice(explicitDepan.length).trim();
    }
    if (explicitBelakang) {
      const escaped = explicitBelakang.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      core = core.replace(new RegExp(`,?\\s*${escaped}$`, 'i'), '').trim();
    }
    return {
      gelar_depan: explicitDepan,
      nama_inti: core || rawNama,
      gelar_belakang: explicitBelakang,
    };
  }

  // Auto-parse jika gelar belum terpisah di database
  const commaIdx = rawNama.indexOf(',');
  const leftPart = commaIdx >= 0 ? rawNama.slice(0, commaIdx).trim() : rawNama;
  const gelarBelakang = commaIdx >= 0 ? rawNama.slice(commaIdx + 1).trim() : '';

  const tokens = leftPart.split(/\s+/).filter(Boolean);
  const prefixTokens: string[] = [];
  let idx = 0;
  while (idx < tokens.length - 1) {
    const cleanToken = tokens[idx].replace(/\.+$/, '');
    if (PREFIX_TOKEN_RE.test(cleanToken)) {
      prefixTokens.push(tokens[idx]);
      idx += 1;
    } else {
      break;
    }
  }

  return {
    gelar_depan: prefixTokens.join(' '),
    nama_inti: tokens.slice(idx).join(' ') || leftPart,
    gelar_belakang: gelarBelakang,
  };
}

/** Mengembalikan nama lengkap dengan gelar secara rapi dan konsisten. */
export function getProfileDisplayName(
  profile: Pick<Pengguna, 'nama' | 'gelar_depan' | 'gelar_belakang'> | null | undefined
): string {
  if (!profile) return 'Pengguna';
  const raw = (profile.nama || '').trim();
  const depan = (profile.gelar_depan || '').trim();
  const belakang = (profile.gelar_belakang || '').trim();

  if (!depan && !belakang) return raw || 'Pengguna';

  // Jika nama sudah mengandung gelar depan & belakang, kembalikan langsung
  const hasDepan = !depan || raw.toLowerCase().startsWith(depan.toLowerCase());
  const hasBelakang = !belakang || raw.toLowerCase().includes(belakang.toLowerCase());
  if (hasDepan && hasBelakang && raw) return raw;

  const parsed = splitNamaDanGelar(profile);
  return formatNamaDenganGelar(parsed.nama_inti, depan || parsed.gelar_depan, belakang || parsed.gelar_belakang);
}

/** Mengambil maksimal 2 huruf inisial dari nama inti (mengabaikan gelar seperti Dr., H., Dra.). */
export function getAvatarInitials(name: string): string {
  const { nama_inti } = splitNamaDanGelar({ nama: name });
  const words = nama_inti
    .replace(/[^a-zA-Z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'U';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/** Gradien avatar lembut yang berbeda per peran agar perpindahan peran terasa hidup. */
export function getRoleAvatarGradient(role: RoleKey | null | undefined): string {
  switch (role) {
    case 'admin':
      return 'linear-gradient(135deg, #7C5CF0 0%, #38BDF8 100%)';
    case 'kepsek':
      return 'linear-gradient(135deg, #0F766E 0%, #D97706 100%)';
    case 'waka_kurikulum':
      return 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)';
    case 'waka_kesiswaan':
      return 'linear-gradient(135deg, #D97706 0%, #F43F5E 100%)';
    case 'wali_kelas':
      return 'linear-gradient(135deg, #059669 0%, #14B8A6 100%)';
    case 'guru':
    default:
      return 'linear-gradient(135deg, #6366F1 0%, #A855F7 100%)';
  }
}

export function loadAllProfileOverrides(): Record<string, ProfileOverridePatch> {
  try {
    const raw = window.localStorage.getItem(PROFILE_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ProfileOverridePatch>) : {};
  } catch {
    return {};
  }
}

export function getProfileOverride(userId: string): ProfileOverridePatch | null {
  if (!userId) return null;
  return loadAllProfileOverrides()[userId] ?? null;
}

export function saveProfileOverride(userId: string, patch: ProfileOverridePatch): void {
  if (!userId) return;
  try {
    const all = loadAllProfileOverrides();
    all[userId] = {
      ...(all[userId] ?? {}),
      ...patch,
    };
    window.localStorage.setItem(PROFILE_OVERRIDES_KEY, JSON.stringify(all));
  } catch {
    // Abaikan quota error localStorage
  }
}

export function mergeProfileWithOverride(user: Pengguna): Pengguna {
  const override = getProfileOverride(user.id);
  if (!override) return user;
  return {
    ...user,
    ...override,
  };
}

/** Kompres gambar profil menjadi data URL ringkas (256x256) untuk fallback base64/localStorage. */
export async function compressAvatarToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar tidak dapat diproses.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, 0.84));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
