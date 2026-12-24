import type { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  variant: 1 | 2 | 3 | 4;
  iconGradient: string;
  iconGlow: string;
  icon: LucideIcon;
  title: string;
  value: string | number;
  highlight?: string;
  highlightColor?: string;
  subtitle: string;
  onClick?: () => void;
}

export function KpiCard({
  variant,
  iconGradient,
  iconGlow,
  icon: Icon,
  title,
  value,
  highlight,
  highlightColor = '#10B981',
  subtitle,
  onClick,
}: KpiCardProps) {
  const Component = onClick ? 'button' : 'div';
  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-left w-full rounded-[26px] p-5 border transition-all duration-200 relative overflow-hidden group ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''
      }`}
      style={{
        background: `var(--kpi-${variant}-bg)`,
        backdropFilter: 'var(--glass-blur)',
        WebkitBackdropFilter: 'var(--glass-blur)',
        borderColor: 'var(--surface-border)',
        boxShadow: 'var(--shadow-glass)',
      }}
    >
      {/* Subtle diagonal shimmer highlight */}
      <div
        className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full opacity-45 blur-2xl transition-opacity group-hover:opacity-70"
        style={{ background: iconGlow }}
      />

      <div className="relative z-10 flex items-start gap-4">
        <div
          className="w-13 h-13 rounded-[18px] text-white flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
          style={{
            background: iconGradient,
            boxShadow: `0 12px 24px -8px ${iconGlow}`,
          }}
        >
          <Icon className="w-6 h-6" />
        </div>

        <div className="min-w-0 flex-1">
          <div
            className="text-xs font-bold truncate"
            style={{ color: 'var(--ink-muted)' }}
          >
            {title}
          </div>
          <div
            className="text-[28px] sm:text-[31px] font-extrabold leading-tight tracking-tight mt-0.5 tabular-nums"
            style={{ color: 'var(--ink)' }}
          >
            {value}
          </div>
        </div>
      </div>

      <div
        className="relative z-10 mt-3.5 pt-2.5 border-t flex items-center gap-1.5 text-[11.5px] font-semibold truncate"
        style={{
          borderColor: 'var(--row-divider)',
          color: 'var(--ink-muted)',
        }}
      >
        {highlight && (
          <span className="font-extrabold tabular-nums" style={{ color: highlightColor }}>
            {highlight}
          </span>
        )}
        <span className="truncate">{subtitle}</span>
      </div>
    </Component>
  );
}
