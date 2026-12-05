import { useState } from "react";
import { AIS, type Ai } from "@/lib/prompt";

type Props = {
  name: string;
  /** Shown when an export is already loaded and the visitor has come back for the story. */
  note: string;
  onName: (value: string) => void;
  onPick: (ai: Ai) => void;
  onSample: () => void;
  onHave: () => void;
  /** Resolves to an error message, or an empty string when the export loaded. */
  onExport: (file: File, onStep: (message: string) => void) => Promise<string>;
};

export default function Home({ name, note, onName, onPick, onSample, onHave, onExport }: Props) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async (file: File | undefined) => {
    if (!file || busy) return;
    setBusy(true);
    setStatus(`Reading ${file.name}`);
    const problem = await onExport(file, setStatus);
    setBusy(false);
    setStatus(problem);
  };

  return (
    <div className="phone">
      <section className="setup">
        <p className="wm">
          Year in Chats <b>beta</b>
        </p>
        <h1 className="h">Your year with AI, as a story you can post.</h1>
        <p className="p">Pick your AI. It writes the story from its own history of your chats, and this page turns it into cards for Instagram.</p>
        <label className="field" htmlFor="who">
          First name for the cover, if you want one
          <input id="who" type="text" autoComplete="given-name" maxLength={24} value={name} onChange={(e) => onName(e.target.value)} />
        </label>
        <div className="ais" role="group" aria-label="Pick your AI">
          {AIS.map((ai, k) => (
            <button key={ai.id} type="button" className={`pick c${k}`} onClick={() => onPick(ai)}>
              {ai.name}
            </button>
          ))}
        </div>
        <label className="ghost" aria-disabled={busy}>
          {busy ? "Reading your export" : "Load my ChatGPT export"}
          <input
            className="vh"
            type="file"
            accept=".zip,.json,application/zip,application/json"
            disabled={busy}
            onChange={(e) => {
              void load(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {(status || note) && (
          <p className="note status" role="status" aria-live="polite">
            {status || note}
          </p>
        )}
        <div className="row">
          <button type="button" className="link" onClick={onSample}>
            See a sample
          </button>
          <button type="button" className="link" onClick={onHave}>
            I already have my story
          </button>
        </div>
        <details>
          <summary>How it works</summary>
          <ol>
            <li>Your AI opens with a prompt ready to send. If the prompt isn&apos;t there, paste it.</li>
            <li>It reads its own history of your chats and writes the story. The prompt tells it to leave out health, money, names and work details.</li>
            <li>It gives you a link to tap or a block to copy. Either one brings the story back here.</li>
            <li>You edit or remove cards, then save the images.</li>
          </ol>
          <p>
            Want exact counts? In ChatGPT, open Settings, then Data controls, then Export data. The download link arrives by email. Load the ZIP
            here as it is. A Claude export works too.
          </p>
        </details>
      </section>
    </div>
  );
}
