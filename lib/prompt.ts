import { BIG_MAX } from "@/lib/story";

export type AiId = "chatgpt" | "claude" | "gemini" | "grok" | "perplexity" | "muse" | "kimi";

export type Ai = {
  id: AiId;
  name: string;
  /** True when a link can open this AI with the prompt already in place. */
  prefill: boolean;
  /** True when opening that link also sends the prompt, so there is nothing to tap. */
  sends?: boolean;
  open: (prompt: string) => string;
};

const q = encodeURIComponent;

// ChatGPT, Claude, Grok and Perplexity accept a prompt in the link (?q=). The
// others have no such link that we could confirm, so the prompt goes on the
// clipboard and the link opens the AI's home page.
//
// Checked December 2026 against each company's help pages and recent reports
// from people using the links, not on real devices:
// - Perplexity runs the prompt as soon as the link opens.
// - Grok and Claude show the prompt and ask the visitor to confirm it first.
// - Reports differ on whether ChatGPT waits for a tap or sends by itself.
// - Muse is reported to read ?prompt= and Kimi once had a prefill link. Neither
//   could be confirmed, so both stay on copy and paste, which works either way.
export const AIS: Ai[] = [
  { id: "chatgpt", name: "ChatGPT", prefill: true, open: (p) => `https://chatgpt.com/?q=${q(p)}` },
  { id: "claude", name: "Claude", prefill: true, open: (p) => `https://claude.ai/new?q=${q(p)}` },
  { id: "gemini", name: "Gemini", prefill: false, open: () => "https://gemini.google.com/app" },
  { id: "grok", name: "Grok", prefill: true, open: (p) => `https://grok.com/?q=${q(p)}` },
  { id: "perplexity", name: "Perplexity", prefill: true, sends: true, open: (p) => `https://www.perplexity.ai/search?q=${q(p)}` },
  { id: "muse", name: "Muse", prefill: false, open: () => "https://muse.ai/" },
  { id: "kimi", name: "Kimi", prefill: false, open: () => "https://www.kimi.com/" },
];

export const aiById = (id: AiId): Ai => AIS.find((a) => a.id === id) ?? AIS[0];

/**
 * The prompt the visitor's AI runs. The AI only gathers the story as data.
 * The site does the design, so every AI produces the same deck.
 */
export function buildPrompt(year: number, origin: string, name: string): string {
  const who = name.trim().replace(/["\\]/g, "").slice(0, 24);
  const shape =
    `{"v":1,"ai":"<your product name>","year":${year},` +
    (who ? `"name":"${who}",` : "") +
    `"counted":true,"seen":"<how much of my history you could see>",` +
    `"totals":{"chats":0,"activeDays":0,"streak":0,"streakFrom":"...","streakTo":"...","busiestDay":"...","busiestCount":0},` +
    `"months":[12 numbers, Jan to Dec],"weekdays":[7 numbers, Mon to Sun],"hours":[24 numbers, midnight to 11 PM],` +
    `"topics":[{"label":"...","n":0}],` +
    `"phases":[{"when":"...","what":"..."}],` +
    `"stories":[{"title":"...","big":"...","lines":["...","..."]}],` +
    `"curveballs":["..."],` +
    `"phrase":{"text":"...","note":"..."},` +
    `"type":{"name":"...","why":"..."}}`;

  return [
    `Make my "year in chats" story for ${year}: a recap of my chats with you from January 1 to today. A site will turn it into cards I can post.`,
    ``,
    `1. See what you can reach. If you have a tool that lists or searches my past chats with dates, go through the whole year, not a sample, and count with code where you can. If you only have memory of past chats, use that and leave out every number you can't count. Never estimate. If you can see none of my past chats, say so and stop.`,
    ``,
    `2. Collect:`,
    `- totals: chats, days with at least one chat, longest streak with its dates, busiest day. Write dates like "Oct 3".`,
    `- chats per month, per weekday and per hour of the day in my local time`,
    `- 5 to 7 plain topic buckets with counts`,
    `- 3 or 4 phases of the year, each with a span like "Jan to Mar"`,
    `- 3 to 5 storylines with real details: something I trained for, built, planned, learned or fixed, and how it went. "big" is one headline figure of at most ${BIG_MAX - 2} characters, like "1:58" or "14 loaves". Skip it if there isn't one.`,
    `- 5 to 7 curveballs, my funniest or most out-of-nowhere questions`,
    `- a phrase I type a lot`,
    `- a 2 or 3 word "type" for me and one sentence on why`,
    ``,
    `3. Privacy. This goes on social media. Leave out health, mental health, money, pay, job hunting, legal or relationship trouble, religion, politics, other people's names and children's names. Don't name my employer or any work project, and call work "the day job". If unsure, leave it out. Don't invent anything.`,
    ``,
    `4. Reply with one line on how much of my history you could see, then one code block holding JSON in this shape. Keep ${who ? `"v", "year" and "name"` : `"v" and "year"`} as given. Drop any other field you can't fill honestly, set "counted" to false if you counted nothing, and keep every string under 90 characters. Write to me as "you".`,
    ``,
    shape,
    ``,
    `5. If you can run code, also build this link with the same JSON URL-encoded after "#s=" and give it to me to tap: ${origin}/#s=`,
    `If you can't, tell me to copy the code block and paste it at ${origin}`,
  ].join("\n");
}
