// A "story" is the only data this app handles. The visitor's AI writes it as JSON,
// and it reaches the page in the link fragment (#s=...) or by paste. It never
// goes to a server. Everything here treats the input as untrusted text.

export type Topic = { label: string; n?: number };
export type Phase = { when: string; what: string };
export type Storyline = { title: string; big?: string; lines: string[] };
export type Totals = {
  chats?: number;
  messages?: number;
  activeDays?: number;
  daysInYear?: number;
  streak?: number;
  streakFrom?: string;
  streakTo?: string;
  busiestDay?: string;
  busiestCount?: number;
};

export type Story = {
  v: 1;
  ai: string;
  year: number;
  name?: string;
  counted: boolean;
  seen?: string;
  totals?: Totals;
  months?: number[];
  weekdays?: number[];
  hours?: number[];
  topics?: Topic[];
  phases?: Phase[];
  stories?: Storyline[];
  curveballs?: string[];
  phrase?: { text: string; note?: string };
  type?: { name: string; why?: string };
};

type Loose = Record<string, unknown>;

/** The longest headline figure a storyline card has room for. */
export const BIG_MAX = 12;

const isObj = (v: unknown): v is Loose =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const text = (v: unknown, max: number): string | undefined => {
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (typeof v !== "string") return undefined;
  const s = v.replace(/\s+/g, " ").trim();
  // The prompt shows the shape with "..." and <hints>. An AI that echoes one back has no value for it.
  if (!s || /^(\.{3}|\u2026|<[^>]*>)$/.test(s)) return undefined;
  return s.slice(0, max);
};

const count = (v: unknown): number | undefined => {
  const n = typeof v === "string" ? Number(v.replace(/[,\s]/g, "")) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 1e7
    ? Math.round(n)
    : undefined;
};

const series = (v: unknown, len: number): number[] | undefined => {
  if (!Array.isArray(v) || v.length !== len) return undefined;
  const out = v.map(count);
  if (out.some((n) => n === undefined)) return undefined;
  const ok = out as number[];
  return ok.some((n) => n > 0) ? ok : undefined;
};

function list<T>(v: unknown, max: number, each: (x: unknown) => T | undefined): T[] {
  if (!Array.isArray(v)) return [];
  return v
    .map(each)
    .filter((x): x is T => x !== undefined)
    .slice(0, max);
}

/** Turn any parsed JSON into a Story, dropping whatever doesn't fit. */
export function cleanStory(raw: unknown): Story | null {
  if (!isObj(raw)) return null;
  const now = new Date().getFullYear();
  const year = count(raw.year);
  const story: Story = {
    v: 1,
    ai: text(raw.ai, 24) ?? "your AI",
    year: year && year >= 2020 && year <= now + 1 ? year : now,
    counted: raw.counted === true,
  };
  const name = text(raw.name, 24);
  if (name) story.name = name;
  const seen = text(raw.seen, 200);
  if (seen) story.seen = seen;

  if (isObj(raw.totals)) {
    const t = raw.totals;
    const totals: Totals = {};
    for (const k of ["chats", "messages", "activeDays", "daysInYear", "streak", "busiestCount"] as const) {
      const n = count(t[k]);
      if (n) totals[k] = n;
    }
    for (const k of ["streakFrom", "streakTo", "busiestDay"] as const) {
      const s = text(t[k], 24);
      if (s) totals[k] = s;
    }
    if (Object.keys(totals).length) story.totals = totals;
  }

  const months = series(raw.months, 12);
  if (months) story.months = months;
  const weekdays = series(raw.weekdays, 7);
  if (weekdays) story.weekdays = weekdays;
  const hours = series(raw.hours, 24);
  if (hours) story.hours = hours;

  const topics = list<Topic>(raw.topics, 7, (x) => {
    if (typeof x === "string") {
      const label = text(x, 32);
      return label ? { label } : undefined;
    }
    if (!isObj(x)) return undefined;
    const label = text(x.label, 32);
    if (!label) return undefined;
    const n = count(x.n);
    return n === undefined ? { label } : { label, n };
  });
  if (topics.length) story.topics = topics;

  const phases = list<Phase>(raw.phases, 5, (x) => {
    if (!isObj(x)) return undefined;
    const when = text(x.when, 24);
    const what = text(x.what, 110);
    return when && what ? { when, what } : undefined;
  });
  if (phases.length) story.phases = phases;

  const stories = list<Storyline>(raw.stories, 5, (x) => {
    if (!isObj(x)) return undefined;
    const title = text(x.title, 70);
    if (!title) return undefined;
    const lines = list<string>(x.lines, 5, (l) => text(l, 110));
    // The headline figure is set very large. One that is too long to fit is
    // left out, because cutting it mid-word reads worse than not having it.
    const big = text(x.big, 40);
    return big && big.length <= BIG_MAX ? { title, big, lines } : { title, lines };
  });
  if (stories.length) story.stories = stories;

  const curveballs = list<string>(raw.curveballs, 7, (x) => text(x, 90));
  if (curveballs.length) story.curveballs = curveballs;

  if (isObj(raw.phrase)) {
    const t = text(raw.phrase.text, 60);
    const note = text(raw.phrase.note, 120);
    if (t) story.phrase = note ? { text: t, note } : { text: t };
  } else {
    const t = text(raw.phrase, 60);
    if (t) story.phrase = { text: t };
  }

  if (isObj(raw.type)) {
    const n = text(raw.type.name, 36);
    const why = text(raw.type.why, 160);
    if (n) story.type = why ? { name: n, why } : { name: n };
  }

  const hasContent =
    story.totals || story.months || story.topics || story.stories || story.curveballs || story.type || story.phases;
  return hasContent ? story : null;
}

/** Decode percent-escapes, leaving alone any that are malformed. */
const decode = (s: string): string =>
  s.replace(/(?:%[0-9a-f]{2})+/gi, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      return run;
    }
  });

const fromBase64Url = (s: string): string => {
  try {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return "";
  }
};

/** The text a story link carries after "#s=" or "#b=". */
function fromFragment(kind: string, raw: string): string {
  if (kind === "b") return fromBase64Url(raw);
  // Some encoders write a space as "+". A real plus sign would arrive as %2B.
  let s = raw.includes("%20") ? raw : raw.replace(/\+/g, " ");
  // A link that was encoded twice still starts with an escaped brace after one pass.
  for (let pass = 0; pass < 3; pass++) {
    s = decode(s);
    if (!/^%(25)*7B/i.test(s)) break;
  }
  return s;
}

/** Quotes and spaces as a phone keyboard or a chat app may have rewritten them. */
const straighten = (s: string): string =>
  s
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u00A0\u2007\u202F]/g, " ")
    .replace(/[\u200B\uFEFF]/g, "");

/**
 * Every complete {...} in the text that is not inside another one. Braces in
 * quoted strings don't count. An opening brace that never closes, as loose
 * prose can have, is skipped and the search goes on after it.
 */
function objectsIn(s: string): string[] {
  const out: string[] = [];
  let from = 0;
  for (let tries = 0; tries < 20 && from < s.length; tries++) {
    let depth = 0;
    let start = -1;
    let inString = false;
    let escaped = false;
    for (let i = from; i < s.length; i++) {
      const c = s[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (c === "\\") escaped = true;
        else if (c === '"') inString = false;
      } else if (c === '"') {
        inString = depth > 0;
      } else if (c === "{") {
        if (depth === 0) start = i;
        depth++;
      } else if (c === "}" && depth > 0) {
        depth--;
        if (depth === 0) out.push(s.slice(start, i + 1));
      }
    }
    if (depth === 0) break;
    from = start + 1;
  }
  return out;
}

/** The last story in a piece of text, so a corrected reply wins over a first draft. */
function lastStoryIn(text: string): Story | null {
  const straight = straighten(text);
  // The text as written comes first: straightening would break a story that
  // has curly quotes inside its own strings.
  for (const variant of straight === text ? [text] : [text, straight]) {
    let found: Story | null = null;
    for (const body of objectsIn(variant)) {
      for (const candidate of [body, body.replace(/,\s*([}\]])/g, "$1")]) {
        try {
          found = cleanStory(JSON.parse(candidate)) ?? found;
          break;
        } catch {
          // try the next, more forgiving form
        }
      }
    }
    if (found) return found;
  }
  return null;
}

const MAX_INPUT = 400_000;

/**
 * Read a story from whatever the visitor has: a link fragment, a whole link,
 * a fenced code block, or the AI's full reply with JSON somewhere inside it.
 * JSON written out in the text is tried before a link, because a link built
 * by hand is the likelier of the two to be damaged.
 */
export function parseStory(input: string): Story | null {
  const s = input.trim().slice(0, MAX_INPUT);
  if (!s) return null;
  const texts = [s];
  for (const mark of s.matchAll(/#([sb])=(\S+)/g)) texts.push(fromFragment(mark[1], mark[2]));
  if (/^%7B/i.test(s)) texts.push(fromFragment("s", s));
  for (const text of texts) {
    const story = lastStoryIn(text);
    if (story) return story;
  }
  return null;
}

export const toHash = (story: Story): string => "#s=" + encodeURIComponent(JSON.stringify(story));

/** Invented data for the "see a sample" button. Not a real person. */
export function sampleStory(year: number): Story {
  return {
    v: 1,
    ai: "ChatGPT",
    year,
    name: "Sam",
    counted: true,
    seen: "Sample data. A real story says here how much of your history your AI could see.",
    totals: {
      chats: 412,
      activeDays: 201,
      daysInYear: 339,
      streak: 23,
      streakFrom: "Sep 2",
      streakTo: "Sep 24",
      busiestDay: "Oct 14",
      busiestCount: 9,
    },
    months: [14, 22, 31, 28, 25, 30, 36, 41, 58, 62, 51, 14],
    weekdays: [71, 78, 64, 60, 52, 44, 43],
    hours: [2, 1, 0, 0, 1, 6, 14, 22, 19, 21, 24, 20, 26, 23, 25, 31, 38, 29, 21, 24, 27, 19, 11, 4],
    topics: [
      { label: "Cooking", n: 96 },
      { label: "Side projects", n: 88 },
      { label: "Running", n: 71 },
      { label: "The day job", n: 64 },
      { label: "Home repairs", n: 52 },
      { label: "Everything else", n: 41 },
    ],
    phases: [
      { when: "Jan to Mar", what: "Mostly dinner plans and a stubborn sourdough starter" },
      { when: "Apr to Jun", what: "A first half marathon took over the chat list" },
      { when: "Jul to Sep", what: "Built and shipped a small recipe app" },
      { when: "Oct to Dec", what: "Fixed everything in the house that leaks" },
    ],
    stories: [
      {
        title: "First half marathon",
        big: "1:58",
        lines: ["Started with a couch-to-10K plan in April", "Long runs moved to Saturday mornings", "Finished under two hours in September"],
      },
      {
        title: "The recipe app",
        lines: ["Began as a spreadsheet of 40 dinners", "Learned enough React to make it tappable", "Twelve friends use it now"],
      },
      {
        title: "The sourdough saga",
        big: "14",
        lines: ["Loaves baked before one finally rose", "The fix turned out to be a warmer shelf"],
      },
    ],
    curveballs: [
      "Is a hot dog a sandwich",
      "Why do cats knock things off tables",
      "Can you compost a pizza box",
      "What is a group of owls called",
      "How long would it take to walk to the moon",
    ],
    phrase: { text: "ok one more thing", note: "It was never one more thing." },
    type: { name: "Weeknight Tinkerer", why: "Most of your chats happened after dinner, and most of them ended with something built or fixed." },
  };
}
