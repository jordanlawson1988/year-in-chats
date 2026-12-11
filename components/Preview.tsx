"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { useGlow } from "@/components/Backdrop";
import { buildCards, TONE } from "@/components/cards";
import { sampleStory } from "@/lib/story";
import { cn } from "@/lib/utils/cn";

type Props = {
  /** The first name typed on the home screen. It goes on the sample's cover as it is typed. */
  name: string;
  onOpen: () => void;
};

const EVERY = 3200;

/** The sample deck playing by itself beside the home screen on a wide screen. */
export default function Preview({ name, onOpen }: Props) {
  const story = useMemo(() => {
    const s = sampleStory(new Date().getFullYear());
    const who = name.trim().slice(0, 24);
    return who ? { ...s, name: who } : s;
  }, [name]);
  const cards = useMemo(() => buildCards(story, true), [story]);
  const [at, setAt] = useState(0);
  const [hold, setHold] = useState(false);
  const tilt = useRef<HTMLDivElement>(null);

  // Typing a name jumps back to the cover so the visitor sees it land.
  const named = name.trim() !== "";
  const [last, setLast] = useState(name);
  if (name !== last) {
    setLast(name);
    if (named) setAt(0);
  }

  useEffect(() => {
    if (hold || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setAt((a) => (a + 1) % cards.length), EVERY);
    return () => window.clearInterval(t);
  }, [hold, cards.length, at]);

  const cur = cards[Math.min(at, cards.length - 1)];
  useGlow(cur.color);

  const lean = (e: PointerEvent<HTMLDivElement>) => {
    const el = tilt.current;
    if (!el) return;
    const box = e.currentTarget.getBoundingClientRect();
    el.style.setProperty("--ry", (((e.clientX - box.left) / box.width - 0.5) * 18).toFixed(2));
    el.style.setProperty("--rx", (((e.clientY - box.top) / box.height - 0.5) * -14).toFixed(2));
  };
  const rest = () => {
    tilt.current?.style.setProperty("--ry", "0");
    tilt.current?.style.setProperty("--rx", "0");
    setHold(false);
  };

  return (
    <div className="pv">
      <div className="pv-hit" onPointerMove={lean} onPointerEnter={() => setHold(true)} onPointerLeave={rest} onClick={onOpen}>
        <div className="pv-tilt" ref={tilt}>
          <div className="phone pv-phone" data-tone={TONE[cur.color]} aria-hidden="true" inert>
            <div className="top">
              <div className="segs">
                {cards.map((c, k) => (
                  <i key={c.id} className={cn("seg", k <= at && "done")} />
                ))}
              </div>
            </div>
            {cards.map((c, k) => (
              <section key={c.id} className={cn("card", `k-${c.color}`, k === at && "on")}>
                {c.body}
              </section>
            ))}
          </div>
          <svg className="pv-badge" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <path id="pv-ring" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
            </defs>
            <circle cx="60" cy="60" r="58" />
            <text>
              <textPath href="#pv-ring">open the sample · open the sample · </textPath>
            </text>
          </svg>
        </div>
      </div>
      <div className="pv-dots" role="group" aria-label="Sample cards">
        {cards.map((c, k) => (
          <button
            key={c.id}
            type="button"
            className={cn(k === at && "now")}
            aria-label={`Show ${c.label}`}
            aria-current={k === at}
            onClick={() => setAt(k)}
          />
        ))}
      </div>
      <p className="pv-cap">{named ? `That's ${name.trim().slice(0, 24)} on the cover.` : "A sample deck. Type your name to see it on the cover."}</p>
    </div>
  );
}
