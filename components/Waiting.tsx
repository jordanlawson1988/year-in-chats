import { useState } from "react";
import type { Ai } from "@/lib/prompt";
import { parseStory, type Story } from "@/lib/story";

type Props = {
  ai: Ai;
  onStory: (story: Story) => void;
  onOpen: () => void;
  onCopy: () => Promise<boolean>;
  onBack: () => void;
};

export default function Waiting({ ai, onStory, onOpen, onCopy, onBack }: Props) {
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");

  const read = (raw: string) => {
    const story = parseStory(raw);
    if (story) onStory(story);
    else setStatus(`That doesn't look like a story yet. Copy the whole code block from ${ai.name} and try again.`);
  };

  const paste = async () => {
    setStatus("");
    try {
      read(await navigator.clipboard.readText());
    } catch {
      setStatus("Your browser didn't allow that. Paste into the box below instead.");
    }
  };

  const copy = async () => {
    setStatus((await onCopy()) ? "Prompt copied." : "Copying was blocked. Tap Open again instead.");
  };

  return (
    <div className="phone">
      <section className="setup">
        <p className="wm">Year in Chats</p>
        <h1 className="h">{`Now send it in ${ai.name}.`}</h1>
        <p className="p">
          {ai.prefill
            ? "The prompt should already be typed in. If it isn't, paste it. It's on your clipboard."
            : `The prompt is on your clipboard. Paste it into ${ai.name} and send.`}
        </p>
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
        <p className="note status" role="status" aria-live="polite">
          {status}
        </p>
        <div className="row">
          <button type="button" className="link" onClick={onOpen}>{`Open ${ai.name} again`}</button>
          <button type="button" className="link" onClick={copy}>
            Copy the prompt
          </button>
          <button type="button" className="link" onClick={onBack}>
            Back
          </button>
        </div>
      </section>
    </div>
  );
}
