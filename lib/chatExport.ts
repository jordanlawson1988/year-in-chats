// Exact counts from a chat export file (ChatGPT or Claude). The file is read in
// the browser and reduced to numbers straight away: per chat we keep only the
// title, the first message (for a topic guess) and the times of the visitor's
// own messages. The result is a counts-only Story the deck can show by itself
// or merge into the story the visitor's AI wrote.

import { itemScanner } from "@/lib/jsonItems";
import type { Story, Topic, Totals } from "@/lib/story";

export type Chat = { title: string; first: string; times: number[] };
export type Export = { chats: Chat[]; source: string };

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);

const DAY = 864e5;
const BREAK_EVERY = 8 * 1024 * 1024; // bytes read between pauses for the page to redraw

function toChat(title: unknown, msgs: { t: number; x: string }[]): Chat | null {
  if (!msgs.length) return null;
  msgs.sort((a, b) => a.t - b.t);
  return {
    title: typeof title === "string" ? title.trim().slice(0, 120) : "",
    first: msgs[0].x.slice(0, 200),
    times: msgs.map((m) => m.t),
  };
}

/** ChatGPT keeps each conversation as a tree of nodes under `mapping`. */
function fromChatGPT(c: Loose): Chat | null {
  if (!isObj(c.mapping)) return null;
  const base = typeof c.create_time === "number" ? c.create_time * 1000 : 0;
  const msgs: { t: number; x: string }[] = [];
  for (const node of Object.values(c.mapping)) {
    const m = isObj(node) ? node.message : null;
    if (!isObj(m) || !isObj(m.author) || m.author.role !== "user") continue;
    const parts = isObj(m.content) && Array.isArray(m.content.parts) ? m.content.parts : [];
    const x = parts
      .filter((p): p is string => typeof p === "string")
      .join(" ")
      .trim();
    if (!x) continue; // hidden context nodes have no text parts
    const t = typeof m.create_time === "number" ? m.create_time * 1000 : base;
    if (t) msgs.push({ t, x });
  }
  return toChat(c.title, msgs);
}

/** Claude keeps a flat list under `chat_messages`. */
function fromClaude(c: Loose): Chat | null {
  if (!Array.isArray(c.chat_messages)) return null;
  const msgs: { t: number; x: string }[] = [];
  for (const m of c.chat_messages) {
    if (!isObj(m) || m.sender !== "human") continue;
    const t = typeof m.created_at === "string" ? Date.parse(m.created_at) : NaN;
    if (Number.isNaN(t)) continue;
    let x = typeof m.text === "string" ? m.text : "";
    if (!x && Array.isArray(m.content))
      x = m.content
        .map((p) => (isObj(p) && p.type === "text" && typeof p.text === "string" ? p.text : ""))
        .join(" ");
    msgs.push({ t, x: x.trim() });
  }
  return toChat(c.name, msgs);
}

/** Pull chats out of one parsed conversations file from either product. */
export function readChats(data: unknown): Export {
  const list = isObj(data) && Array.isArray(data.conversations) ? data.conversations : data;
  const chats: Chat[] = [];
  let source = "";
  if (Array.isArray(list)) {
    for (const c of list) {
      if (!isObj(c)) continue;
      const isClaude = Array.isArray(c.chat_messages);
      const chat = isClaude ? fromClaude(c) : fromChatGPT(c);
      if (isClaude || isObj(c.mapping)) source ||= isClaude ? "Claude" : "ChatGPT";
      if (chat) chats.push(chat);
    }
  }
  return { chats, source };
}

// A rough topic guess from the title and first message. Good enough for a
// counts-only deck. When the visitor's AI supplies topics, those win.
const TOPICS: [string, RegExp][] = [
  ["Code and tech", /\b(code|coding|bug|error|api|python|javascript|typescript|react|sql|git|github|deploy|server|database|script|function|css|html|regex|docker|terminal|app|website|json|spreadsheet)\b/g],
  ["Work", /\b(meeting|resume|interview|presentation|slide|deck|client|manager|report|proposal|strategy|job|linkedin|stakeholder|roadmap|agenda|cover letter)\b/g],
  ["Writing", /\b(write|writing|draft|rewrite|edit|essay|blog|post|caption|poem|story|proofread|summarize|summary|translate|tone|letter|speech|toast|note)\b/g],
  ["Fitness", /\b(workout|running|run|marathon|calories|protein|sleep|training|gym|yoga|stretching|stretch|race|pace)\b/g],
  ["Food and cooking", /\b(recipe|cook|cooking|bake|baking|dinner|dinners|lunch|breakfast|meal|grill|restaurant|ingredients|grocery|sourdough|boil)\b/g],
  ["Home and family", /\b(kid|kids|school|house|home|repair|fix|clean|calendar|birthday|gift|christmas|dog|puppy|cat|pet|car|garden|appliance|party|wedding|chore|faucet)\b/g],
  ["Travel", /\b(trip|flight|hotel|itinerary|vacation|airport|travel|visit|camping|packing)\b/g],
  ["Fun and games", /\b(game|games|movie|song|music|band|book|show|trivia|joke|rules|guitar|drum|podcast|playlist|chess)\b/g],
  ["Learning", /\b(what is|what are|why|how does|how do|how long|explain|history|science|meaning|difference between|who is|define|compare)\b/g],
];

function topicOf(text: string): number {
  const low = text.toLowerCase();
  let best = -1;
  let score = 0;
  TOPICS.forEach(([, re], k) => {
    const n = (low.match(re) ?? []).length;
    if (n > score) {
      score = n;
      best = k;
    }
  });
  return best;
}

const dayKey = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
const dayLabel = (key: number) =>
  new Date(key * DAY).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const bump = (m: Map<number, number>, k: number) => m.set(k, (m.get(k) ?? 0) + 1);

/** The year to show: this one if the export has it, otherwise the latest year it has. */
export function pickYear(chats: Chat[], now = new Date()): number | null {
  const years = new Set<number>();
  for (const c of chats) for (const t of c.times) years.add(new Date(t).getFullYear());
  if (!years.size) return null;
  const current = now.getFullYear();
  return years.has(current) ? current : Math.max(...years);
}

/** Count one calendar year, in the visitor's local time. */
export function countYear(chats: Chat[], year: number, source: string, now = new Date()): Story | null {
  const months = Array<number>(12).fill(0);
  const weekdays = Array<number>(7).fill(0);
  const hours = Array<number>(24).fill(0);
  const msgDays = new Map<number, number>();
  const chatDays = new Map<number, number>();
  const tally = TOPICS.map(() => 0);
  let other = 0;
  let total = 0;
  let messages = 0;

  for (const c of chats) {
    const mine = c.times.filter((t) => new Date(t).getFullYear() === year);
    if (!mine.length) continue;
    total++;
    const start = new Date(mine[0]);
    months[start.getMonth()]++;
    bump(chatDays, dayKey(start));
    for (const t of mine) {
      const d = new Date(t);
      messages++;
      hours[d.getHours()]++;
      weekdays[(d.getDay() + 6) % 7]++; // Monday first
      bump(msgDays, dayKey(d));
    }
    const k = topicOf(`${c.title} ${c.first}`);
    if (k < 0) other++;
    else tally[k]++;
  }
  if (!total) return null;

  const keys = [...msgDays.keys()].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let runStart = 0;
  let from = 0;
  let to = 0;
  keys.forEach((k, i) => {
    if (i && k === keys[i - 1] + 1) run++;
    else {
      run = 1;
      runStart = k;
    }
    if (run > best) {
      best = run;
      from = runStart;
      to = k;
    }
  });

  let busiestKey = 0;
  let busiestCount = 0;
  for (const [k, n] of chatDays) {
    if (n > busiestCount) {
      busiestCount = n;
      busiestKey = k;
    }
  }

  const isThisYear = year === now.getFullYear();
  const leap = new Date(year, 1, 29).getMonth() === 1;
  const daysInYear = isThisYear ? dayKey(now) - dayKey(new Date(year, 0, 1)) + 1 : leap ? 366 : 365;

  const totals: Totals = {
    chats: total,
    messages,
    activeDays: keys.length,
    daysInYear,
    streak: best,
    busiestDay: dayLabel(busiestKey),
    busiestCount,
  };
  if (best > 1) {
    totals.streakFrom = dayLabel(from);
    totals.streakTo = dayLabel(to);
  }

  const named = TOPICS.map(([label], k) => ({ label, n: tally[k] }))
    .filter((t) => t.n > 0)
    .sort((a, b) => b.n - a.n);
  const topics: Topic[] = named.slice(0, 5);
  const rest = other + named.slice(5).reduce((sum, t) => sum + t.n, 0);
  if (rest) topics.push({ label: "Everything else", n: rest });

  return {
    v: 1,
    ai: source || "your AI",
    year,
    counted: true,
    seen: `Counted from your ${source || "chat"} export.`,
    totals,
    months,
    weekdays,
    hours,
    topics,
  };
}

/** Put an export's exact counts into the story the visitor's AI wrote. */
export function mergeCounts(story: Story, counts: Story): Story {
  if (story.year !== counts.year) return story;
  const merged: Story = { ...story, counted: true };
  if (counts.totals) merged.totals = counts.totals;
  if (counts.months) merged.months = counts.months;
  if (counts.weekdays) merged.weekdays = counts.weekdays;
  if (counts.hours) merged.hours = counts.hours;
  if (!story.topics?.length && counts.topics) merged.topics = counts.topics;
  merged.seen = `${story.seen ? `${story.seen} ` : ""}Counts come from your ${counts.ai} export.`.slice(0, 200);
  return merged;
}

/**
 * Read an export file in the browser. A ZIP is opened in place and only its
 * conversations files are unpacked. A bare conversations.json works too.
 *
 * The file is read as a stream and each conversation is reduced to a Chat as
 * soon as it has been read, so a large export never sits in memory whole.
 */
export async function readExportFile(file: File, onStep?: (message: string) => void): Promise<Export> {
  const out: Export = { chats: [], source: "" };
  let total = 0;
  let read = 0;
  let shown = -1;
  let sinceBreak = 0;

  // One conversations file: bytes go in, chats come out.
  const part = () => {
    const scanner = itemScanner((item) => {
      const got = readChats([item]);
      if (got.chats.length) out.chats.push(got.chats[0]);
      out.source ||= got.source;
    });
    const write = async (chunk: Uint8Array) => {
      scanner.push(chunk);
      read += chunk.length;
      const pct = total ? Math.min(100, Math.floor((read / total) * 100)) : 0;
      if (pct !== shown) {
        shown = pct;
        onStep?.(`Reading your export, ${pct}%`);
      }
      // Let the page draw the new percentage now and then.
      sinceBreak += chunk.length;
      if (sinceBreak >= BREAK_EVERY) {
        sinceBreak = 0;
        await new Promise((go) => setTimeout(go));
      }
    };
    return { write, end: scanner.end };
  };

  if (/\.json$/i.test(file.name)) {
    total = file.size;
    const { write, end } = part();
    const reader = file.stream().getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      await write(value);
    }
    end();
    return out;
  }

  const { BlobReader, ZipReader, configure } = await import("@zip.js/zip.js");
  configure({ useWebWorkers: false });
  const reader = new ZipReader(new BlobReader(file));
  try {
    const entries = await reader.getEntries();
    const hits = entries.filter((e) => !e.directory && /(^|\/)conversations?([-_]?\d+)?\.json$/i.test(e.filename));
    total = hits.reduce((sum, e) => sum + (e.uncompressedSize ?? 0), 0);
    for (const entry of hits) {
      if (entry.directory) continue;
      const { write, end } = part();
      await entry.getData(new WritableStream<Uint8Array>({ write }));
      end();
    }
  } finally {
    await reader.close();
  }
  return out;
}
