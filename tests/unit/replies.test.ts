import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BIG_MAX, parseStory } from "../../lib/story";

// Whole replies from real models, saved as they came. See tests/fixtures/replies/README.md.
const dir = new URL("../fixtures/replies/", import.meta.url);
const replies = readdirSync(dir)
  .filter((name) => name.endsWith(".md") && name !== "README.md")
  .map((name) => ({ name, text: readFileSync(new URL(name, dir), "utf8") }));
const withStory = replies.filter((r) => !r.name.includes("nothing"));

describe("replies from real models", () => {
  it("has fixtures to read", () => {
    expect(withStory.length).toBeGreaterThanOrEqual(5);
  });

  for (const { name, text } of withStory) {
    describe(name, () => {
      const whole = parseStory(text);
      const block = text.match(/```(?:json)?\n([\s\S]*?)```/)?.[1] ?? "";
      const link = text.match(/https:\/\/\S+#s=\S+/)?.[0];

      it("gives a story when the whole reply is pasted", () => {
        expect(whole).not.toBeNull();
        expect(whole?.ai).toBe("Claude");
        expect(whole?.stories?.length).toBeGreaterThanOrEqual(3);
      });

      it("gives the same story from the code block alone", () => {
        expect(parseStory(block)).toEqual(whole);
      });

      it.runIf(link)("gives the same story from the link alone", () => {
        expect(parseStory(link ?? "")).toEqual(whole);
      });

      it("has no headline figure too long for its card", () => {
        for (const s of whole?.stories ?? []) expect((s.big ?? "").length).toBeLessThanOrEqual(BIG_MAX);
      });

      it("has counts only when the model said it counted", () => {
        expect(Boolean(whole?.totals?.chats)).toBe(whole?.counted);
      });
    });
  }

  it("finds no story in a reply that says the AI could see no chats", () => {
    const nothing = replies.filter((r) => r.name.includes("nothing"));
    expect(nothing.length).toBeGreaterThan(0);
    for (const { text } of nothing) expect(parseStory(text)).toBeNull();
  });
});
