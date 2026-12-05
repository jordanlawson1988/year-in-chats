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
