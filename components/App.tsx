"use client";

import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore } from "react";
import Backdrop from "@/components/Backdrop";
import Deck from "@/components/Deck";
import Home from "@/components/Home";
import Waiting from "@/components/Waiting";
import { countYear, mergeCounts, pickYear, readExportFile } from "@/lib/chatExport";
import { cleanEdits, noEdits, type Edits } from "@/lib/edits";
import { AIS, aiById, buildPrompt, type Ai, type AiId } from "@/lib/prompt";
import { cleanStory, parseStory, sampleStory, type Story } from "@/lib/story";

type Stage = "home" | "waiting" | "deck";
type Boot = { stage: Stage; aiId: AiId; name: string; story: Story | null; counts: Story | null; sample: boolean; edits: Edits };

// Session storage keeps this tab's place while the visitor is away in their AI.
const KEY = "yic:v1";
// Counts from an export are numbers only. They sit in local storage so a story
// link that opens in a new tab can still pick them up.
const COUNTS_KEY = "yic:counts:v1";
// The first name for the cover sits there too, for the same reason: an AI often
// leaves it out of the story, and its link opens in a tab that never saw it typed.
const NAME_KEY = "yic:name:v1";

const same = (a: Story | null, b: Story | null) => JSON.stringify(a) === JSON.stringify(b);

/** Where the visitor starts: a story in the link wins, then whatever this tab had open. */
function readBoot(): Boot {
  const boot: Boot = { stage: "home", aiId: "chatgpt", name: "", story: null, counts: null, sample: false, edits: noEdits() };
  try {
    const kept = localStorage.getItem(COUNTS_KEY);
    if (kept) boot.counts = cleanStory(JSON.parse(kept));
  } catch {
    // No stored counts.
  }
  try {
    boot.name = (localStorage.getItem(NAME_KEY) ?? "").slice(0, 24);
  } catch {
    // No stored name.
  }
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object") {
      const s = saved as Record<string, unknown>;
      if (typeof s.name === "string") boot.name = s.name.slice(0, 24);
      const known = AIS.find((a) => a.id === s.aiId);
      if (known) boot.aiId = known.id;
      const story = s.story ? cleanStory(s.story) : null;
      if (story) {
        boot.story = story;
        boot.sample = s.sample === true;
      }
      boot.edits = cleanEdits(s.edits);
      if (s.stage === "waiting") boot.stage = "waiting";
      else if (s.stage === "deck" && (story || boot.counts)) boot.stage = "deck";
    }
  } catch {
    // A blocked or empty store just means a fresh start.
  }
  const linked = parseStory(window.location.hash);
  if (linked) {
    // A reload still has the story in its link. Only a different story is a fresh start.
    if (!same(linked, boot.story)) boot.edits = noEdits();
    boot.story = linked;
    boot.sample = false;
    boot.stage = "deck";
  }
  return boot;
}

const never = () => () => {};

/**
 * The page is exported as static HTML, which can't know about the link fragment
 * or the browser's storage. So the static shell is an empty stage, and the real
 * flow mounts once the browser has taken over.
 */
export default function App() {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return inBrowser ? (
    <>
      <Backdrop />
      <Flow />
    </>
  ) : (
    <div className="phone" aria-busy="true" />
  );
}

function Flow() {
  const [boot] = useState(readBoot);
  const [stage, setStage] = useState<Stage>(boot.stage);
  const [aiId, setAiId] = useState<AiId>(boot.aiId);
  const [name, setName] = useState(boot.name);
  const [story, setStory] = useState<Story | null>(boot.story);
  const [counts, setCounts] = useState<Story | null>(boot.counts);
  const [sample, setSample] = useState(boot.sample);
  const [edits, setEdits] = useState(boot.edits);
  const [run, setRun] = useState(0);

  // A story link tapped while the page is already open only changes the fragment.
  const onHash = useEffectEvent(() => {
    const linked = parseStory(window.location.hash);
    if (!linked) return;
    if (!same(linked, story)) setEdits(noEdits());
    setStory(linked);
    setSample(false);
    setStage("deck");
    setRun((r) => r + 1);
  });
  useEffect(() => {
    const handler = () => onHash();
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ stage, aiId, name, story, sample, edits }));
      if (counts) localStorage.setItem(COUNTS_KEY, JSON.stringify(counts));
      else localStorage.removeItem(COUNTS_KEY);
      const who = name.trim().slice(0, 24);
      if (who) localStorage.setItem(NAME_KEY, who);
      else localStorage.removeItem(NAME_KEY);
    } catch {
      // Private browsing can refuse storage. The page still works for this visit.
    }
  }, [stage, aiId, name, story, counts, sample, edits]);

  // What the deck shows: the AI's story with the export's counts laid over it,
  // or either one alone.
  const shown = useMemo(() => {
    if (sample) return story;
    const base = story ? (counts ? mergeCounts(story, counts) : story) : counts;
    const who = name.trim().slice(0, 24);
    return base && who && !base.name ? { ...base, name: who } : base;
  }, [story, counts, sample, name]);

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

  // An AI that can't take the prompt from a link isn't opened yet: the next
  // screen has the visitor copy first, so they know to paste when they arrive.
  const pick = (target: Ai) => {
    if (target.prefill) openAi(target);
    setAiId(target.id);
    setStage("waiting");
  };

  const show = (next: Story, isSample: boolean) => {
    setStory(next);
    setEdits(noEdits());
    setSample(isSample);
    setStage("deck");
    setRun((r) => r + 1);
  };

  const loadExport = async (file: File, onStep: (message: string) => void): Promise<string> => {
    try {
      const data = await readExportFile(file, onStep);
      if (!data.source) return "That file doesn't look like a ChatGPT or Claude export.";
      const year = pickYear(data.chats);
      const counted = year ? countYear(data.chats, year, data.source) : null;
      if (!counted) return "No dated chats were found in that export.";
      if (sample) {
        setStory(null);
        setSample(false);
        setEdits(noEdits());
      }
      setCounts(counted);
      setStage("deck");
      setRun((r) => r + 1);
      return "";
    } catch {
      return "That file couldn't be read. Load the export ZIP as it came, or the conversations.json inside it.";
    }
  };

  const reset = () => {
    setStory(null);
    setCounts(null);
    setEdits(noEdits());
    setSample(false);
    setStage("home");
    if (window.location.hash) history.replaceState(null, "", window.location.pathname);
  };

  if (stage === "deck" && shown) {
    const fromExportOnly = !sample && !story && !!counts;
    const needsCounts = !sample && !!story && !counts && !story.totals?.chats;
    return (
      <Deck
        key={run}
        story={shown}
        sample={sample}
        edits={edits}
        onEdits={setEdits}
        onReset={reset}
        onExport={needsCounts ? loadExport : undefined}
        onAddStory={fromExportOnly ? () => setStage("home") : undefined}
      />
    );
  }
  if (stage === "waiting")
    return (
      <Waiting
        key={aiId}
        ai={ai}
        getPrompt={prompt}
        onStory={(s) => show(s, false)}
        onOpen={() => openAi(ai)}
        onCopy={copyPrompt}
        onBack={() => setStage("home")}
        onReset={reset}
      />
    );
  return (
    <Home
      name={name}
      note={
        counts && !story
          ? `Export loaded: ${(counts.totals?.chats ?? 0).toLocaleString("en-US")} chats in ${counts.year}. Pick your AI to add the story.`
          : ""
      }
      onName={setName}
      onPick={pick}
      onSample={() => show(sampleStory(new Date().getFullYear()), true)}
      onHave={() => setStage("waiting")}
      onExport={loadExport}
    />
  );
}
