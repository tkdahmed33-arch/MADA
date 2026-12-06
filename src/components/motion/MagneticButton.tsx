"use client";

import { useRef } from "react";
import { motion, useMotionValue, useSpring, type HTMLMotionProps } from "motion/react";
import { cn } from "@/lib/utils";

interface MagneticButtonProps extends Omit<HTMLMotionProps<"button">, "ref"> {
  strength?: number;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
}

export function MagneticButton({
  children,
  className,
  strength = 0.22,
  variant = "primary",
  size = "md",
  onPointerMove,
  onPointerLeave,
  ...props
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 320, damping: 22, mass: 0.5 });
  const sy = useSpring(y, { stiffness: 320, damping: 22, mass: 0.5 });

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      x.set(dx * strength);
      y.set(dy * strength);
    }
    onPointerMove?.(e);
  };

  const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    x.set(0);
    y.set(0);
    onPointerLeave?.(e);
  };

  const variants = {
    primary:
      "bg-[var(--ink)] text-[var(--surface)] border border-transparent shadow-[var(--shadow-sm)] hover:bg-[var(--accent)] hover:text-white",
    secondary:
      "bg-[var(--surface)] text-[var(--ink)] border border-[var(--border)] shadow-[var(--shadow-xs)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)]/50",
    danger:
      "bg-[var(--crimson)] text-white border border-transparent shadow-[var(--shadow-xs)] hover:brightness-110",
    ghost:
      "bg-transparent text-[var(--ink-2)] border border-transparent hover:bg-[var(--surface-muted)]/60 hover:text-[var(--ink)]",
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-[9px] gap-1.5",
    md: "px-[18px] py-2.5 text-sm rounded-[11px] gap-2",
    lg: "px-6 py-3 text-sm rounded-[12px] gap-2.5",
  };

  return (
    <motion.button
      ref={ref}
      style={{ x: sx, y: sy }}
      whileTap={{ scale: 0.965 }}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      data-cursor="button"
      className={cn(
        "relative inline-flex items-center justify-center font-semibold cursor-pointer select-none transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </motion.button>
  );
}
