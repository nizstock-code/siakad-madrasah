import type { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  bgClass: string;
  iconBgClass: string;
  icon: LucideIcon;
  title: string;
  value: string | number;
  subtitle: string;
}

export function KpiCard({
  bgClass,
  iconBgClass,
  icon: Icon,
  title,
  value,
  subtitle,
}: KpiCardProps) {
  return (
    <div className={`${bgClass} rounded-3xl p-5 shadow-[var(--shadow-soft)] border border-white/70`}>
      <div
        className={`w-11 h-11 rounded-[14px] ${iconBgClass} text-white flex items-center justify-center mb-3 shadow-sm`}
      >
        <Icon className="w-5 h-5" />
      </div>
      <div className="text-xs font-semibold text-[#6E6D86]">{title}</div>
      <div className="text-3xl font-extrabold text-[#23213D] mt-0.5 tabular-nums">{value}</div>
      <div className="text-[11px] font-bold text-[#6E6D86] mt-2">{subtitle}</div>
    </div>
  );
}
