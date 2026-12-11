"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, FormEvent, MouseEvent } from "react";
import { editFor, withEdit, withHidden, type Edits } from "@/lib/edits";
import type { Story } from "@/lib/story";
import { cardToBlob, deliver } from "@/lib/export";
import { cn } from "@/lib/utils/cn";
import { useGlow } from "@/components/Backdrop";
import { buildCards, T, TONE } from "@/components/cards";
import StartOver from "@/components/StartOver";

type Props = {
  story: Story;
  sample: boolean;
  /** Cards the visitor removed and words they rewrote, as saved for this tab. */
  edits: Edits;
  onEdits: (change: (edits: Edits) => Edits) => void;
  onReset: () => void;
  /** Present when the story has no counts yet. Resolves to an error message, or "" on success. */
  onExport?: (file: File, onStep: (message: string) => void) => Promise<string>;
  /** Present when the deck was built from an export alone. */
  onAddStory?: () => void;
};

const step = (i: number) => ({ "--i": i }) as CSSProperties;
const fileName = (k: number) => `year-in-chats-${String(k + 1).padStart(2, "0")}.png`;

/** Call `each` with every editable node in the deck and the key its edit is saved under. */
function eachSpot(deck: HTMLElement | null, each: (node: HTMLElement, key: string) => void) {
  deck?.querySelectorAll<HTMLElement>("[data-card]").forEach((card) => {
    card.querySelectorAll<HTMLElement>("[data-e]").forEach((node, k) => each(node, `${card.dataset.card}/${k}`));
  });
}

export default function Deck({ story, sample, edits, onEdits, onReset, onExport, onAddStory }: Props) {
  const cards = useMemo(() => buildCards(story, sample), [story, sample]);
  const hidden = edits.hidden;
  const [at, setAt] = useState(0);
  const [edit, setEdit] = useState(false);
  const [clean, setClean] = useState(false);
  const [busy, setBusy] = useState<"" | "one" | "all" | "file">("");
  const [msg, setMsg] = useState("");
  const [ready, setReady] = useState<File[] | null>(null);
  const deck = useRef<HTMLDivElement>(null);
  const lastTap = useRef(0);
  // What each editable spot said as first drawn, before any edit went back in.
  const originals = useRef<Map<string, string> | null>(null);

  const visible = cards.filter((c) => !hidden.includes(c.id));
  const total = visible.length + 1; // the closing card is always last
  const cur = Math.min(at, total - 1);
  const onEnd = cur === total - 1;
  const endColor = visible[visible.length - 1]?.color === "ink" ? "pine" : "ink";
  const tone = onEnd ? "dark" : TONE[visible[cur].color];
  useGlow(onEnd ? endColor : visible[cur].color);

  const go = (n: number) => {
    const el = deck.current;
    if (!el) return;
    const k = Math.max(0, Math.min(total - 1, n));
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: k * el.clientWidth, behavior: calm ? "auto" : "smooth" });
  };

  // Put saved edits back into the cards. The words are edited in the page
  // itself, outside React, so this runs once, before the first paint.
  const restore = useEffectEvent(() => {
    if (originals.current) return;
    const first = new Map<string, string>();
    eachSpot(deck.current, (node, key) => {
      const was = node.textContent ?? "";
      first.set(key, was);
      const now = editFor(edits, key, was);
      if (now !== undefined) node.textContent = now;
    });
    originals.current = first;
  });
  useLayoutEffect(() => restore(), []);

  // Follow the scroller: the card in view decides the counter and the chrome color.
  useEffect(() => {
    const el = deck.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setAt(Math.round(el.scrollLeft / (el.clientWidth || 1)));
      });
    };
    const onResize = () => {
      el.scrollLeft = Math.round(el.scrollLeft / (el.clientWidth || 1)) * el.clientWidth;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // Play a card's entrance each time it comes into view.
  useEffect(() => {
    const el = deck.current;
    if (!el) return;
    const nodes = Array.from(el.querySelectorAll<HTMLElement>(".card"));
    if (!("IntersectionObserver" in window)) {
      nodes.forEach((n) => n.classList.add("on"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (en.intersectionRatio >= 0.25) en.target.classList.add("on");
          else if (!en.isIntersecting) en.target.classList.remove("on");
        }),
      { root: el, threshold: [0, 0.25] },
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [total]);

  // "Edit text" makes the words on every card editable in place.
  useEffect(() => {
    deck.current?.querySelectorAll("[data-e]").forEach((n) => {
      if (edit) n.setAttribute("contenteditable", "plaintext-only");
      else n.removeAttribute("contenteditable");
    });
  }, [edit, total]);

  const tap = (e: MouseEvent<HTMLDivElement>) => {
    if (edit || (e.target as HTMLElement).closest("button, a, label, input, dialog")) return;
    if (clean) {
      // Clean view has no buttons, so a double tap is the way back out.
      if (e.timeStamp - lastTap.current < 320) {
        lastTap.current = 0;
        setClean(false);
        return;
      }
      lastTap.current = e.timeStamp;
    }
    const box = e.currentTarget.getBoundingClientRect();
    go(e.clientX - box.left < box.width * 0.3 ? cur - 1 : cur + 1);
  };

  const remove = () => {
    if (onEnd) return;
    const id = visible[cur].id;
    onEdits((e) => withHidden(e, id));
  };

  // Save each edit as it is typed, so a reload doesn't undo it.
  const typed = (e: FormEvent<HTMLDivElement>) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>("[data-e]");
    const card = node?.closest<HTMLElement>("[data-card]");
    if (!node || !card) return;
    const key = `${card.dataset.card}/${Array.from(card.querySelectorAll("[data-e]")).indexOf(node)}`;
    const was = originals.current?.get(key);
    const now = node.textContent ?? "";
    if (was !== undefined) onEdits((saved) => withEdit(saved, key, was, now));
  };

  const hand = async (files: File[]) => {
    const how = await deliver(files);
    const many = files.length > 1;
    if (how === "blocked") {
      setReady(files);
      setMsg(many ? `${files.length} images are ready.` : "Your image is ready.");
    } else {
      setReady(null);
      setMsg(how === "downloaded" ? (many ? `${files.length} images downloaded.` : "Image downloaded.") : "");
    }
  };

  const save = async (which: "one" | "all") => {
    const el = deck.current;
    if (!el || busy) return;
    setBusy(which);
    setReady(null);
    setMsg(which === "all" ? "Making your images" : "");
    try {
      const nodes = Array.from(el.querySelectorAll<HTMLElement>(".card"));
      const picks = which === "one" ? [cur] : visible.map((_, k) => k);
      const files: File[] = [];
      for (const k of picks) {
        const blob = await cardToBlob(nodes[k], window.location.host);
        files.push(new File([blob], fileName(k), { type: "image/png" }));
      }
      await hand(files);
    } catch {
      setMsg("That didn't save. Use Clean view on the last card and take a screenshot instead.");
    } finally {
      setBusy("");
    }
  };

  const addExport = async (file: File | undefined) => {
    if (!file || !onExport || busy) return;
    setBusy("file");
    setReady(null);
    setMsg(`Reading ${file.name}`);
    const problem = await onExport(file, setMsg);
    setBusy("");
    setMsg(problem);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    if (el?.isContentEditable || (el && /INPUT|TEXTAREA/.test(el.tagName))) return;
    // The "Start over?" question is open: its own keys only.
    if (document.querySelector("dialog[open]")) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(cur + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(cur - 1);
    } else if (e.key === "Escape") {
      setClean(false);
      setEdit(false);
    } else if (e.metaKey || e.ctrlKey || e.altKey) {
      return;
    } else if (e.key === "e" || e.key === "E") {
      e.preventDefault();
      setEdit((v) => !v);
    } else if ((e.key === "s" || e.key === "S") && !onEnd) {
      e.preventDefault();
      void save("one");
    }
  });
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className={cn("stage", clean && "clean")}>
      <button type="button" className="side prev" aria-label="Previous card" disabled={cur === 0} onClick={() => go(cur - 1)}>
        <span aria-hidden="true">←</span>
      </button>
      <div className={cn("phone", clean && "clean", edit && "editing")} data-tone={tone}>
        <header className="top">
          <div className="segs" aria-hidden="true">
            {Array.from({ length: total }, (_, k) => (
              <i key={k} className={cn("seg", k <= cur && "done")} />
            ))}
          </div>
          <div className="brand">
            <span>{`${cur + 1} / ${total}`}</span>
            <span className="tools">
              <button type="button" aria-pressed={edit} onClick={() => setEdit((v) => !v)}>
                {edit ? "Done editing" : "Edit text"}
              </button>
              {!onEnd && (
                <button type="button" onClick={remove}>
                  Remove card
                </button>
              )}
              <StartOver onConfirm={onReset} />
            </span>
          </div>
        </header>

        <div className="deck" ref={deck} tabIndex={0} aria-roledescription="carousel" aria-label="Your year in chats" onClick={tap} onInput={typed}>
          {visible.map((c, k) => (
            <section
              key={c.id}
              className={`card k-${c.color}`}
              data-card={c.id}
              data-tone={TONE[c.color]}
              aria-label={`${k + 1} of ${total}, ${c.label}`}
            >
              {c.body}
            </section>
          ))}
          <section className={`card k-${endColor}`} data-card="end" data-tone="dark" aria-label={`${total} of ${total}, the end`}>
            <T as="h2" className="h pop r">{`That's ${story.year}.`}</T>
            <T className="p r" i={1}>
              {story.seen ??
                (story.counted ? `Counted by ${story.ai} from your chat history.` : `Written by ${story.ai} from what it remembers of your chats.`)}
            </T>
            <div className="btns r noshot" style={step(2)}>
              <button type="button" className="act" disabled={busy !== ""} onClick={() => save("all")}>
                {busy === "all" ? "Making images" : "Save all images"}
              </button>
              <button
                type="button"
                className="act alt"
                onClick={() => {
                  setEdit(false);
                  setClean(true);
                  go(0);
                }}
              >
                Clean view
              </button>
              {onExport && (
                <label className="act alt">
                  {busy === "file" ? "Reading your export" : "Add counts from my ChatGPT export"}
                  <input
                    className="vh"
                    type="file"
                    accept=".zip,.json,application/zip,application/json"
                    disabled={busy !== ""}
                    onChange={(e) => {
                      void addExport(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
              {onAddStory && (
                <button type="button" className="act alt" onClick={onAddStory}>
                  Add my AI&apos;s story
                </button>
              )}
              <StartOver className="act alt" onConfirm={onReset} />
            </div>
            <p className="note r noshot" style={step(3)}>
              In clean view, double-tap to bring the buttons back.
            </p>
          </section>
        </div>

        {msg && (
          <p className="toast" role="status">
            <span>{msg}</span>
            {ready && (
              <button type="button" onClick={() => hand(ready)}>
                Share
              </button>
            )}
            <button
              type="button"
              className="x"
              aria-label="Dismiss"
              onClick={() => {
                setMsg("");
                setReady(null);
              }}
            >
              ×
            </button>
          </p>
        )}

        <nav className="nav" aria-label="Cards">
          <button type="button" disabled={cur === 0} onClick={() => go(cur - 1)}>
            Back
          </button>
          {!onEnd && (
            <button type="button" className="save" disabled={busy !== ""} onClick={() => save("one")}>
              {busy === "one" ? "Saving" : "Save image"}
            </button>
          )}
          <button type="button" onClick={() => go(onEnd ? 0 : cur + 1)}>
            {onEnd ? "Replay" : "Next"}
          </button>
        </nav>
      </div>
      <button type="button" className="side next" aria-label={onEnd ? "Back to the first card" : "Next card"} onClick={() => go(onEnd ? 0 : cur + 1)}>
        <span aria-hidden="true">{onEnd ? "↺" : "→"}</span>
      </button>
      <aside className="rail" aria-label="All cards">
        <p className="rail-h">{`Your ${story.year} in ${total} cards`}</p>
        <ol>
          {[...visible.map((c) => c.label), "The end"].map((label, k) => (
            <li key={k}>
              <button type="button" className={cn(k === cur && "now")} aria-current={k === cur} onClick={() => go(k)}>
                <b>{String(k + 1).padStart(2, "0")}</b>
                {label}
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="act" disabled={busy !== ""} onClick={() => save("all")}>
          {busy === "all" ? "Making images" : "Save all images"}
        </button>
        <dl className="keys">
          <div>
            <dt>← →</dt>
            <dd>Move between cards</dd>
          </div>
          <div>
            <dt>E</dt>
            <dd>Edit text</dd>
          </div>
          <div>
            <dt>S</dt>
            <dd>Save this card</dd>
          </div>
          <div>
            <dt>Esc</dt>
            <dd>Leave clean view</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}
