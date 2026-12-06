"use client";

export function KineticMarquee({ items }: { items: string[] }) {
  const repeated = [...items, ...items];
  return (
    <div
      dir="ltr"
      className="marquee-wrap relative overflow-hidden border-y border-[var(--border)] bg-[var(--surface-elevated)] py-2.5 backdrop-blur-md"
    >
      <div className="animate-marquee-rtl items-center gap-6">
        {repeated.map((label, i) => (
          <div
            key={`${label}-${i}`}
            dir="rtl"
            className="flex shrink-0 items-center gap-2.5 text-xs font-medium text-[var(--ink-2)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
