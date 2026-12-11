import { useEffect, useEffectEvent, useState } from "react";
import { pickColor } from "@/components/cards";
import Preview from "@/components/Preview";
import { useDesktop } from "@/components/useDesktop";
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

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

export default function Home({ name, note, onName, onPick, onSample, onHave, onExport }: Props) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const desktop = useDesktop();

  const load = async (file: File | undefined) => {
    if (!file || busy) return;
    setBusy(true);
    setStatus(`Reading ${file.name}`);
    const problem = await onExport(file, setStatus);
    setBusy(false);
    setStatus(problem);
  };

  // An export dragged onto the page from the desktop loads like one picked with the button.
  const onDrop = useEffectEvent((file: File | undefined) => void load(file));
  useEffect(() => {
    let depth = 0;
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth += 1;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      onDrop(e.dataTransfer?.files[0]);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  return (
    <div className="duo">
      <div className="phone panel">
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
              <button key={ai.id} type="button" className={`pick k-${pickColor(k)}`} onClick={() => onPick(ai)}>
                {ai.name}
              </button>
            ))}
          </div>
          <label className="ghost" aria-disabled={busy}>
            {busy ? "Reading your export" : desktop ? "Load or drop my ChatGPT export" : "Load my ChatGPT export"}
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
              <li>
                It reads its own history of your chats and writes the story. The prompt tells it to leave out health, money, names and work details.
              </li>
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
      {desktop && <Preview name={name} onOpen={onSample} />}
      {dragging && (
        <div className="drop" aria-hidden="true">
          <p>Drop your ChatGPT or Claude export</p>
        </div>
      )}
    </div>
  );
}
