"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export interface PillTabItem<T extends string> {
  key: T;
  label: string;
  icon?: React.ReactNode;
}

interface SharedPillTabsProps<T extends string> {
  items: PillTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  className?: string;
  fullWidth?: boolean;
}

export function SharedPillTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId,
  className,
  fullWidth = false,
}: SharedPillTabsProps<T>) {
  return (
    <div
      className={cn(
        "relative inline-flex items-center gap-1 rounded-[12px] border border-[var(--border)] bg-[var(--surface-muted)]/60 p-1",
        fullWidth && "flex w-full",
        className
      )}
    >
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            data-cursor="button"
            className={cn(
              "relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[9px] px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap",
              fullWidth && "flex-1",
              active ? "text-[var(--ink)] font-semibold" : "text-[var(--mut)] hover:text-[var(--ink)]"
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 -z-10 rounded-[9px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-xs)]"
              />
            )}
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
