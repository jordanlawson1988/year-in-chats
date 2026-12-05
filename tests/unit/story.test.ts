import { describe, expect, it } from "vitest";
import { cleanStory, parseStory, sampleStory, toHash } from "../../lib/story";

const story = sampleStory(new Date().getFullYear());
const json = JSON.stringify(story);

describe("parseStory", () => {
  it("round-trips through a link fragment", () => {
    expect(parseStory("https://example.com/" + toHash(story))).toEqual(story);
  });

  it("reads a fenced code block inside a longer reply", () => {
    const reply = "I could see all of your chats.\n\n```json\n" + json + "\n```\n\nCopy that block.";
    expect(parseStory(reply)).toEqual(story);
  });

  it("accepts base64url after #b=", () => {
    const b64 = Buffer.from(json, "utf8").toString("base64url");
    expect(parseStory("https://example.com/#b=" + b64)).toEqual(story);
  });

  it("forgives curly quotes and a trailing comma", () => {
    const messy = "{\u201Cai\u201D:\u201CGemini\u201D,\u201Ctopics\u201D:[{\u201Clabel\u201D:\u201CCooking\u201D,\u201Cn\u201D:4},],}";
    const got = parseStory(messy);
    expect(got?.ai).toBe("Gemini");
    expect(got?.topics).toEqual([{ label: "Cooking", n: 4 }]);
  });

  it("falls back to the code block when the link in the same paste is broken", () => {
    const cut = ("https://example.com/" + toHash(story)).slice(0, 200);
    const reply = "Here you go.\n\n```json\n" + json + "\n```\n\nTap to open: " + cut;
    expect(parseStory(reply)).toEqual(story);
  });

  it("finds the story when the text around it has braces of its own", () => {
    const reply = "Your {year} recap is ready.\n\n```json\n" + json + "\n```\n\nPaste it at the site {the link above}.";
    expect(parseStory(reply)).toEqual(story);
  });

  it("skips the prompt's own example when the whole chat is pasted", () => {
    const shape = '{"v":1,"ai":"<your product name>","year":2026,"months":[12 numbers, Jan to Dec],"topics":[{"label":"...","n":0}]}';
    const chat = "Reply with JSON in this shape.\n\n" + shape + "\n\nSure. Here it is:\n\n" + json + "\n";
    expect(parseStory(chat)).toEqual(story);
  });

  it("takes the later story when a paste holds two", () => {
    const first = JSON.stringify({ ...story, name: "Draft" });
    expect(parseStory(first + "\n\nCorrected:\n\n" + json)).toEqual(story);
  });

  it("reads a link whose spaces were written as plus signs", () => {
    const link = "https://example.com/#s=" + encodeURIComponent(json).replace(/%20/g, "+");
    expect(parseStory(link)).toEqual(story);
  });

  it("reads a link that was encoded twice", () => {
    expect(parseStory("https://example.com/#s=" + encodeURIComponent(encodeURIComponent(json)))).toEqual(story);
  });

  it("reads a story inside a markdown link", () => {
    expect(parseStory("[Open my deck](https://example.com/" + toHash(story) + ")")).toEqual(story);
  });

  it("forgives non-breaking spaces between the JSON's parts", () => {
    const got = parseStory('{\u00a0"ai":\u00a0"Kimi",\u00a0"topics":\u00a0["Cooking",\u00a0"Running"]\u00a0}');
    expect(got?.ai).toBe("Kimi");
    expect(got?.topics).toEqual([{ label: "Cooking" }, { label: "Running" }]);
  });

  it("returns null when there is no story in the text", () => {
    expect(parseStory("")).toBeNull();
    expect(parseStory("no braces here")).toBeNull();
    expect(parseStory('{"hello":"world"}')).toBeNull();
    expect(parseStory("{not json}")).toBeNull();
  });
});

describe("cleanStory", () => {
  it("drops fields of the wrong shape and keeps the rest", () => {
    const got = cleanStory({
      ai: "Claude",
      year: 2026,
      months: [1, 2, 3], // wrong length
      hours: "lots",
      totals: { chats: "1,204", streak: -3, busiestDay: 42 },
      topics: [{ label: "Running", n: 12 }, { nope: true }, "Cooking"],
      stories: [{ title: "A race", big: "3:04", lines: ["one", 2, null] }, { lines: ["no title"] }],
      type: { name: "Night Owl" },
    });
    expect(got).not.toBeNull();
    expect(got?.months).toBeUndefined();
    expect(got?.hours).toBeUndefined();
    expect(got?.totals).toEqual({ chats: 1204, busiestDay: "42" });
    expect(got?.topics).toEqual([{ label: "Running", n: 12 }, { label: "Cooking" }]);
    expect(got?.stories).toEqual([{ title: "A race", big: "3:04", lines: ["one", "2"] }]);
    expect(got?.counted).toBe(false);
  });

  it("ignores placeholders echoed back from the prompt", () => {
    const got = cleanStory({ ai: "<your product name>", seen: "...", topics: [{ label: "...", n: 0 }, { label: "Running", n: 2 }], type: { name: "Planner", why: "..." } });
    expect(got?.ai).toBe("your AI");
    expect(got?.seen).toBeUndefined();
    expect(got?.topics).toEqual([{ label: "Running", n: 2 }]);
    expect(got?.type).toEqual({ name: "Planner" });
  });

  it("drops a headline figure that is too long to show, instead of cutting it mid-word", () => {
    const got = cleanStory({
      stories: [
        { title: "A race", big: "1:58:12", lines: ["Ran it in September"] },
        { title: "An app", big: "12 friends use it", lines: ["Built over the summer"] },
      ],
    });
    expect(got?.stories).toEqual([
      { title: "A race", big: "1:58:12", lines: ["Ran it in September"] },
      { title: "An app", lines: ["Built over the summer"] },
    ]);
  });

  it("clips long strings and long lists", () => {
    const got = cleanStory({
      type: { name: "x".repeat(200) },
      curveballs: Array.from({ length: 30 }, (_, k) => `question ${k} ` + "y".repeat(300)),
    });
    expect(got?.type?.name.length).toBe(36);
    expect(got?.curveballs?.length).toBe(7);
    expect(got?.curveballs?.every((c) => c.length <= 90)).toBe(true);
  });
});
