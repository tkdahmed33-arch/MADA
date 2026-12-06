"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<"default" | "button" | "card">("default");

  const mx = useMotionValue(-100);
  const my = useMotionValue(-100);
  const sx = useSpring(mx, { stiffness: 500, damping: 38, mass: 0.4 });
  const sy = useSpring(my, { stiffness: 500, damping: 38, mass: 0.4 });

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;
    setEnabled(true);

    const onMove = (e: PointerEvent) => {
      if (!visible) setVisible(true);
      mx.set(e.clientX);
      my.set(e.clientY);
      const target = (e.target as HTMLElement | null)?.closest("[data-cursor]");
      const attr = target?.getAttribute("data-cursor");
      if (attr === "button") setMode("button");
      else if (attr === "card") setMode("card");
      else setMode("default");
    };

    const onLeave = () => setVisible(false);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [mx, my, visible]);

  if (!enabled || !visible) return null;

  const size = mode === "button" ? 32 : mode === "card" ? 24 : 12;

  return (
    <motion.div
      aria-hidden="true"
      style={{
        x: sx,
        y: sy,
        translateX: "-50%",
        translateY: "-50%",
      }}
      animate={{
        width: size,
        height: size,
        opacity: mode === "default" ? 0.35 : 0.7,
      }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed top-0 left-0 z-[100] rounded-full border border-[var(--accent)] bg-[var(--accent)]/5"
    />
  );
}
