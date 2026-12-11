import { useEffect, useEffectEvent, useState } from "react";
import { useGlow } from "@/components/Backdrop";
import StartOver from "@/components/StartOver";
import { pickColor } from "@/components/cards";
import { pasteKeys, useDesktop } from "@/components/useDesktop";
import { AIS, type Ai } from "@/lib/prompt";
import { parseStory, type Story } from "@/lib/story";
import { cn } from "@/lib/utils/cn";

type Props = {
  ai: Ai;
  getPrompt: () => string;
  onStory: (story: Story) => void;
  /** Copies the prompt and opens the AI in a new tab. */
  onOpen: () => void;
  onCopy: () => Promise<boolean>;
  onBack: () => void;
  /** Clears everything and goes back to the first screen, after asking. */
  onReset: () => void;
};

export default function Waiting({ ai, getPrompt, onStory, onOpen, onCopy, onBack, onReset }: Props) {
  // An AI that takes the prompt from its link has already been opened. The
  // others can't, so the visitor copies first and is told to paste before leaving.
  const [sent, setSent] = useState(ai.prefill);
  const [copied, setCopied] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const desktop = useDesktop();
  useGlow(pickColor(AIS.findIndex((a) => a.id === ai.id)));

  const copy = async () => {
    const ok = await onCopy();
    setCopied(ok);
    setBlocked(!ok);
    return ok;
  };

  const read = (raw: string) => {
    const story = parseStory(raw);
    if (story) onStory(story);
    else
      setStatus(
        `That doesn't look like a story yet. Copy the whole code block from ${ai.name} and try again. If ${ai.name} said it can't see your past chats, go back and pick another AI.`,
      );
  };

  const paste = async () => {
    setStatus("");
    try {
      read(await navigator.clipboard.readText());
    } catch {
      setStatus("Your browser didn't allow that. Paste into the box below instead.");
    }
  };

  // On a computer the reply can come in from anywhere on the page: a paste
  // outside the box, or text dragged over from the AI's window.
  const take = useEffectEvent((raw: string) => {
    if (!raw.trim()) return;
    setStatus("");
    read(raw);
  });
  useEffect(() => {
    const typing = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return !!el && (el.isContentEditable || /INPUT|TEXTAREA/.test(el.tagName));
    };
    const onPaste = (e: ClipboardEvent) => {
      if (typing(e.target)) return;
      const text = e.clipboardData?.getData("text") ?? "";
      if (!text) return;
      e.preventDefault();
      take(text);
    };
    const hasText = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("text/plain");
    const over = (e: DragEvent) => {
      if (hasText(e) && !typing(e.target)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!hasText(e) || typing(e.target)) return;
      e.preventDefault();
      take(e.dataTransfer?.getData("text/plain") ?? "");
    };
    document.addEventListener("paste", onPaste);
    document.addEventListener("dragover", over);
    document.addEventListener("drop", drop);
    return () => {
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("dragover", over);
      document.removeEventListener("drop", drop);
    };
  }, []);

  const steps = desktop && <Steps ai={ai} at={sent ? 1 : 0} />;

  if (!sent) {
    return (
      <div className="duo">
        <div className="phone panel">
          <section className="setup">
            <div className="wm">
              Year in Chats
              <StartOver className="pill" onConfirm={onReset} />
            </div>
            <h1 className="h">{`Copy the prompt, then paste it into ${ai.name}.`}</h1>
            <p className="p">{`${ai.name} can't take a prompt from a link, so this one is two taps.`}</p>
            <button type="button" className="pick" onClick={copy}>
              {copied ? `Copied. ${desktop ? "Click" : "Tap"} to copy again` : "1. Copy the prompt"}
            </button>
            <button
              type="button"
              className={copied ? "pick k-sun" : "ghost"}
              onClick={() => {
                onOpen();
                setSent(true);
              }}
            >
              {`2. Open ${ai.name}`}
            </button>
            <p className="p">{`In ${ai.name}, paste it into the message box and send.`}</p>
            {blocked && (
              <label className="field" htmlFor="prompt">
                Copying was blocked. Press and hold this text to copy it.
                <textarea id="prompt" readOnly value={getPrompt()} onFocus={(e) => e.target.select()} />
              </label>
            )}
            <div className="row">
              <button type="button" className="link" onClick={() => setSent(true)}>
                I&apos;ve sent it
              </button>
              <button type="button" className="link" onClick={onBack}>
                Back
              </button>
            </div>
          </section>
        </div>
        {steps}
      </div>
    );
  }

  return (
    <div className="duo">
      <div className="phone panel">
        <section className="setup">
          <div className="wm">
            Year in Chats
            <StartOver className="pill" onConfirm={onReset} />
          </div>
          <h1 className="h">
            {!ai.prefill
              ? `Bring your story back from ${ai.name}.`
              : ai.sends
                ? `${ai.name} should be writing your story.`
                : `Now send it in ${ai.name}.`}
          </h1>
          {ai.prefill && (
            <p className="p">
              {ai.sends
                ? "It starts by itself. If it didn't, paste the prompt and send it. It's on your clipboard."
                : `The prompt should already be there. ${ai.name} may ask you to confirm it first, because it came from a link. If it isn't there, paste it. It's on your clipboard.`}
            </p>
          )}
          <p className="p">{`When ${ai.name} finishes, tap the link it gives you, or copy its code block and come back to this tab.`}</p>
          <button type="button" className="pick" onClick={paste}>
            Paste my story
          </button>
          <label className="field" htmlFor="draft">
            Or paste it here
            <textarea id="draft" value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} />
          </label>
          <button type="button" className="ghost" disabled={!draft.trim()} onClick={() => read(draft)}>
            Build my deck
          </button>
          {desktop && <p className="note hint">{`Or press ${pasteKeys()} anywhere on this page, or drag the reply in.`}</p>}
          <p className="note status" role="status" aria-live="polite">
            {status}
          </p>
          <div className="row">
            <button type="button" className="link" onClick={onOpen}>{`Open ${ai.name} again`}</button>
            <button
              type="button"
              className="link"
              onClick={async () => setStatus((await copy()) ? "Prompt copied." : "Copying was blocked. Tap Open again instead.")}
            >
              Copy the prompt
            </button>
            <button type="button" className="link" onClick={onBack}>
              Back
            </button>
          </div>
        </section>
      </div>
      {steps}
    </div>
  );
}

/** Where the visitor is in the round trip, shown beside the panel on a wide screen. */
function Steps({ ai, at }: { ai: Ai; at: number }) {
  const items = [`Send the prompt in ${ai.name}`, `${ai.name} writes your story`, "Bring it back here"];
  return (
    <ol className="steps" aria-label="Steps">
      {items.map((t, k) => (
        <li key={t} className={cn(k < at && "done", k === at && "now")} aria-current={k === at ? "step" : undefined}>
          <b>{k + 1}</b>
          <span>{t}</span>
          {k === at && k === 1 && (
            <i className="dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </i>
          )}
        </li>
      ))}
    </ol>
  );
}
