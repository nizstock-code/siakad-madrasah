export function GlobalLoader({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div
      className="fixed top-0 left-0 right-0 z-[95] h-1 bg-[#EFEAFF] no-print"
      role="status"
      aria-label="Memuat data"
    >
      <div className="h-full bg-gradient-to-r from-[#AA97F3] via-[#F8846D] to-[#846EDE] animate-pulse w-full" />
    </div>
  );
}
