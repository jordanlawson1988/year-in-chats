"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { Color } from "@/components/cards";

// Things people ask an AI. They drift up the sides of the page on a wide screen.
const BUBBLES = [
  "plan a week of dinners",
  "why is my code slow",
  "make this email shorter",
  "name my band",
  "explain it like I'm five",
  "help me pick a gift",
  "what does this error mean",
  "a workout for 30 minutes",
  "fix my resume",
  "is this a good idea",
];

/**
 * The moving background behind the stage on a tablet or desktop. It is pure
 * decoration: hidden from assistive tech, and stopped when motion is reduced.
 * The page tints it with `useGlow`.
 */
export default function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        el.style.setProperty("--px", `${x}px`);
        el.style.setProperty("--py", `${y}px`);
        el.style.setProperty("--mx", (x / window.innerWidth - 0.5).toFixed(3));
        el.style.setProperty("--my", (y / window.innerHeight - 0.5).toFixed(3));
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="bd" ref={ref} aria-hidden="true">
      <i className="blob b1" />
      <i className="blob b2" />
      <i className="blob b3" />
      <i className="blob b4" />
      <i className="spot" />
      <div className="bubbles">
        {BUBBLES.map((t, k) => (
          <span key={t} style={{ "--k": k, "--x": `${k % 2 ? 92 + ((k * 3) % 6) : 2 + ((k * 5) % 7)}%` } as CSSProperties}>
            {t}
          </span>
        ))}
      </div>
      <i className="grain" />
    </div>
  );
}

/** Tint the backdrop with a card color while this component is on screen. */
export function useGlow(color: Color) {
  useEffect(() => {
    document.documentElement.dataset.glow = color;
  }, [color]);
}
