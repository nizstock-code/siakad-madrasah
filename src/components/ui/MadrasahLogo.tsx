import { useEffect, useState } from 'react';

interface MadrasahLogoProps {
  logoUrl?: string | null;
  alt?: string;
  sizeClass?: string;
  roundedClass?: string;
  /** 'brand' renders gradient crest backing, 'glass' renders translucent backing, 'plain' for official letterhead */
  variant?: 'brand' | 'glass' | 'plain';
  className?: string;
}

/**
 * Displays the uploaded Madrasah logo from Supabase Storage / pengaturan.logo_url.
 * Falls back cleanly to a bespoke Madrasah Aliyah crest emblem (crescent, arch & open book).
 */
export function MadrasahLogo({
  logoUrl,
  alt = 'Logo MA Nurul Islam Tengaran',
  sizeClass = 'w-10 h-10',
  roundedClass = 'rounded-2xl',
  variant = 'brand',
  className = '',
}: MadrasahLogoProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  const trimmed = (logoUrl || '').trim();
  const showImage = Boolean(trimmed) && !imgError;

  const wrapperBase = `${sizeClass} ${roundedClass} flex items-center justify-center shrink-0 overflow-hidden ${className}`;

  if (showImage) {
    return (
      <div
        className={`${wrapperBase} ${
          variant === 'plain'
            ? 'bg-transparent'
            : variant === 'glass'
              ? 'bg-white/90 border border-white/60 shadow-lg p-1.5'
              : 'bg-white/95 border border-white/50 shadow-md p-1'
        }`}
      >
        <img
          src={trimmed}
          alt={alt}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  if (variant === 'plain') {
    return (
      <div className={`${wrapperBase} text-[#0F5132]`}>
        <svg viewBox="0 0 64 64" className="w-full h-full" fill="none" aria-label={alt}>
          {/* Outer Islamic 8-point geometric frame */}
          <path
            d="M32 4 L40 12 L52 12 L52 24 L60 32 L52 40 L52 52 L40 52 L32 60 L24 52 L12 52 L12 40 L4 32 L12 24 L12 12 L24 12 Z"
            fill="#ECFDF5"
            stroke="#0F5132"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="32" r="20" stroke="#0F5132" strokeWidth="1.8" strokeDasharray="2 2" />
          {/* Crescent & Star */}
          <path
            d="M35.5 16.5a6.5 6.5 0 1 0 3.2 11.4 5.2 5.2 0 1 1-3.2-11.4Z"
            fill="#0F5132"
          />
          <circle cx="38" cy="20.5" r="1.4" fill="#B45309" />
          {/* Open Book */}
          <path
            d="M19 35.5c4.5-1.5 9.5-.8 13 2 3.5-2.8 8.5-3.5 13-2v10c-4.5-1.4-9.5-.8-13 2-3.5-2.8-8.5-3.4-13-2v-10Z"
            fill="#0F5132"
            fillOpacity="0.14"
            stroke="#0F5132"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M32 37.5v10" stroke="#0F5132" strokeWidth="1.8" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${wrapperBase} ${
        variant === 'glass'
          ? 'bg-white/22 backdrop-blur-md border border-white/40 shadow-xl'
          : 'shadow-md'
      }`}
      style={
        variant === 'brand'
          ? {
              background:
                'linear-gradient(135deg, rgba(16,185,129,0.92) 0%, rgba(124,92,240,0.92) 55%, rgba(6,182,212,0.9) 100%)',
            }
          : undefined
      }
    >
      <svg viewBox="0 0 64 64" className="w-[70%] h-[70%] text-white" fill="none" aria-label={alt}>
        {/* Arch / Mihrab Crest */}
        <path
          d="M32 7C21 15 14 23.5 14 35.5 14 46.5 22 55 32 57c10-2 18-10.5 18-21.5C50 23.5 43 15 32 7Z"
          stroke="currentColor"
          strokeWidth="2.8"
          fill="currentColor"
          fillOpacity="0.14"
          strokeLinejoin="round"
        />
        {/* Crescent */}
        <path
          d="M34.5 18.5a6.2 6.2 0 1 0 3.2 10.7 4.9 4.9 0 1 1-3.2-10.7Z"
          fill="currentColor"
        />
        {/* Star */}
        <path
          d="m38.5 19.5.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z"
          fill="#FDE68A"
        />
        {/* Open Book */}
        <path
          d="M21 37c4-1.3 8-.6 11 1.9 3-2.5 7-3.2 11-1.9v9c-4-1.2-8-.6-11 1.8-3-2.4-7-3-11-1.8v-9Z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M32 38.9v9" stroke="currentColor" strokeWidth="2" />
      </svg>
    </div>
  );
}
