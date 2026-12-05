"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Deck from "@/components/Deck";
import Home from "@/components/Home";
import Waiting from "@/components/Waiting";
import { AIS, aiById, buildPrompt, type Ai, type AiId } from "@/lib/prompt";
import { cleanStory, parseStory, sampleStory, type Story } from "@/lib/story";

type Stage = "home" | "waiting" | "deck";
type Boot = { stage: Stage; aiId: AiId; name: string; story: Story | null; sample: boolean };

// Session storage keeps the visitor's place while they are away in their AI's tab.
// It is this browser tab only. Nothing here reaches a server.
const KEY = "yic:v1";

/** Where the visitor starts: a story in the link wins, then whatever this tab had open. */
function readBoot(): Boot {
  const boot: Boot = { stage: "home", aiId: "chatgpt", name: "", story: null, sample: false };
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object") {
      const s = saved as Record<string, unknown>;
      if (typeof s.name === "string") boot.name = s.name.slice(0, 24);
      const known = AIS.find((a) => a.id === s.aiId);
      if (known) boot.aiId = known.id;
      const kept = s.story ? cleanStory(s.story) : null;
      if (kept) {
        boot.story = kept;
        boot.sample = s.sample === true;
        boot.stage = "deck";
      } else if (s.stage === "waiting") {
        boot.stage = "waiting";
      }
    }
  } catch {
    // A blocked or empty store just means a fresh start.
  }
  const linked = parseStory(window.location.hash);
  if (linked) {
    boot.story = linked;
    boot.sample = false;
    boot.stage = "deck";
  }
  return boot;
}

const never = () => () => {};

/**
 * The page is exported as static HTML, which can't know about the link fragment
 * or this tab's storage. So the static shell is an empty stage, and the real
 * flow mounts once the browser has taken over.
 */
export default function App() {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return inBrowser ? <Flow /> : <div className="phone" aria-busy="true" />;
}

function Flow() {
  const [boot] = useState(readBoot);
  const [stage, setStage] = useState<Stage>(boot.stage);
  const [aiId, setAiId] = useState<AiId>(boot.aiId);
  const [name, setName] = useState(boot.name);
  const [story, setStory] = useState<Story | null>(boot.story);
  const [sample, setSample] = useState(boot.sample);
  const [run, setRun] = useState(0);

  // A story link tapped while the page is already open only changes the fragment.
  useEffect(() => {
    const onHash = () => {
      const linked = parseStory(window.location.hash);
      if (!linked) return;
      setStory(linked);
      setSample(false);
      setStage("deck");
      setRun((r) => r + 1);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ stage, aiId, name, story, sample }));
    } catch {
      // Private browsing can refuse storage. The page still works for this visit.
    }
  }, [stage, aiId, name, story, sample]);

  const ai = aiById(aiId);
  const prompt = () => buildPrompt(new Date().getFullYear(), window.location.origin, name);

  const copyPrompt = async (): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(prompt());
      return true;
    } catch {
      return false;
    }
  };

  const openAi = (target: Ai) => {
    void copyPrompt();
    window.open(target.open(prompt()), "_blank", "noopener,noreferrer");
  };

  const pick = (target: Ai) => {
    openAi(target);
    setAiId(target.id);
    setStage("waiting");
  };

  const show = (next: Story, isSample: boolean) => {
    const who = name.trim().slice(0, 24);
    setStory(who && !next.name ? { ...next, name: who } : next);
    setSample(isSample);
    setStage("deck");
    setRun((r) => r + 1);
  };

  const reset = () => {
    setStory(null);
    setSample(false);
    setStage("home");
    if (window.location.hash) history.replaceState(null, "", window.location.pathname);
  };

  if (stage === "deck" && story) return <Deck key={run} story={story} sample={sample} onReset={reset} />;
  if (stage === "waiting")
    return <Waiting ai={ai} onStory={(s) => show(s, false)} onOpen={() => openAi(ai)} onCopy={copyPrompt} onBack={() => setStage("home")} />;
  return (
    <Home
      name={name}
      onName={setName}
      onPick={pick}
      onSample={() => show(sampleStory(new Date().getFullYear()), true)}
      onHave={() => setStage("waiting")}
    />
  );
}
