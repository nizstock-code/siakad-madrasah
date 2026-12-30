import { useEffect, useState } from 'react';
import { getAvatarInitials, getRoleAvatarGradient } from '../../lib/profileHelpers';
import type { RoleKey } from '../../types/database';

interface UserAvatarProps {
  src?: string | null;
  name: string;
  role?: RoleKey | null;
  sizePx?: number;
  sizeClass?: string;
  textClass?: string;
  roundedClass?: string;
  className?: string;
}

export function UserAvatar({
  src,
  name,
  role,
  sizePx = 40,
  sizeClass = 'w-10 h-10',
  textClass = 'text-xs',
  roundedClass = 'rounded-full',
  className = '',
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const cleanSrc = (src || '').trim();
  const initials = getAvatarInitials(name);

  if (cleanSrc && !imgFailed) {
    return (
      <img
        src={cleanSrc}
        alt={`Foto profil ${name}`}
        width={sizePx}
        height={sizePx}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} ${roundedClass} object-cover shrink-0 ring-2 ring-white/60 shadow-md ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} ${roundedClass} ${textClass} font-extrabold text-white flex items-center justify-center shrink-0 shadow-md select-none tracking-tight ${className}`}
      style={{ background: getRoleAvatarGradient(role) }}
    >
      {initials}
    </div>
  );
}
