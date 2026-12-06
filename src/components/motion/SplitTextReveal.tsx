"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

interface SplitTextRevealProps {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  delay?: number;
  stagger?: number;
}

/**
 * Arabic-safe word-level masked reveal using GSAP.
 * Uses subtle initial offset and clean padding so Arabic ascenders/descenders are never clipped.
 */
export function SplitTextReveal({
  text,
  className = "",
  as: Tag = "h1",
  delay = 0,
  stagger = 0.032,
}: SplitTextRevealProps) {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const words = el.querySelectorAll("[data-split-word]");
    const ctx = gsap.context(() => {
      gsap.from(words, {
        y: 16,
        opacity: 0,
        duration: 0.48,
        stagger,
        delay,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    }, el);

    return () => ctx.revert();
  }, [text, delay, stagger]);

  const tokens = text.split(" ");

  return (
    <Tag ref={rootRef as React.RefObject<never>} className={className}>
      {tokens.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          className="inline-block overflow-hidden align-bottom py-[0.12em]"
        >
          <span data-split-word className="inline-block will-change-transform">
            {word}
          </span>
          {idx < tokens.length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </Tag>
  );
}
