import { useEffect, useRef, useState } from 'react';
import { Check, Palette, Sparkles } from 'lucide-react';
import { useTheme, type ThemeId } from '../../context/ThemeContext';

interface ThemeSwitcherProps {
  /** 'header' = compact button opening popover downwards; 'sidebar' = full-width pill opening upwards */
  variant?: 'header' | 'sidebar';
}

export function ThemeSwitcher({ variant = 'header' }: ThemeSwitcherProps) {
  const { theme, themeMeta, themes, setTheme, allowUserThemeSwitch } = useTheme();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!allowUserThemeSwitch) return null;

  const handleSelect = (id: ThemeId) => {
    setTheme(id);
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative no-print">
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="w-full py-2.5 px-3.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-[12px] font-bold flex items-center justify-between gap-2 transition cursor-pointer"
          style={{ color: 'var(--sidebar-text)' }}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Palette className="w-4 h-4 shrink-0" />
            <span className="truncate">Ganti Tampilan</span>
          </span>
          <span className="flex items-center gap-1 shrink-0">
            {themeMeta.swatches.map((hex) => (
              <span
                key={hex}
                className="w-2.5 h-2.5 rounded-full ring-1 ring-white/70"
                style={{ backgroundColor: hex }}
              />
            ))}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label="Ganti Tampilan"
          title={`Tema: ${themeMeta.name}`}
          className="glass-pill h-10 px-3 rounded-full text-xs font-bold flex items-center gap-2 hover:brightness-105 transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
        >
          <Palette className="w-4 h-4" style={{ color: 'var(--brand)' }} aria-hidden="true" />
          <span className="hidden xl:inline">Ganti Tampilan</span>
        </button>
      )}

      {open && (
        <div
          role="menu"
          className={`glass-popover absolute z-[90] w-[264px] rounded-3xl p-3 space-y-2 fade-in ${
            variant === 'sidebar'
              ? 'bottom-full mb-2.5 left-0'
              : 'top-full mt-2.5 right-0'
          }`}
        >
          <div className="px-2 pt-1 pb-1.5 flex items-center justify-between border-b border-[var(--row-divider)]">
            <span className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
              Pilih Tema Tampilan
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider tabular-nums" style={{ color: 'var(--ink-soft)' }}>
              {themes.length} Tema
            </span>
          </div>

          <div className="space-y-1.5">
            {themes.map((item) => {
              const active = item.id === theme;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => handleSelect(item.id)}
                  className="w-full p-2.5 rounded-2xl flex items-center justify-between gap-2.5 text-left transition cursor-pointer"
                  style={{
                    background: active ? 'var(--surface-hover)' : 'transparent',
                    border: active
                      ? '1px solid var(--brand)'
                      : '1px solid transparent',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center shadow-sm ring-1 ring-white/40"
                      style={{
                        background: `linear-gradient(135deg, ${item.swatches[0]} 0%, ${item.swatches[1]} 55%, ${item.swatches[2]} 100%)`,
                      }}
                    >
                      {active && (
                        <Check className="w-4 h-4 text-white drop-shadow" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-xs font-extrabold truncate"
                        style={{ color: 'var(--ink)' }}
                      >
                        {item.name}
                      </div>
                      <div
                        className="text-[10.5px] leading-snug truncate"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
