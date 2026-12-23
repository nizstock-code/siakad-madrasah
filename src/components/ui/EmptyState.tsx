import type { LucideIcon } from 'lucide-react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
}

export function EmptyState({ title, description, icon: Icon = Inbox }: EmptyStateProps) {
  return (
    <div className="py-10 px-4 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#EFEAFF] text-[#6D58C8] flex items-center justify-center mx-auto mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <p className="text-sm font-bold text-[#23213D]">{title}</p>
      {description && <p className="text-xs text-[#6E6D86] mt-1 max-w-md mx-auto">{description}</p>}
    </div>
  );
}
