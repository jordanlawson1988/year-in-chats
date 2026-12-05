import { describe, expect, it } from "vitest";
import { AIS, buildPrompt } from "../../lib/prompt";
import { BIG_MAX } from "../../lib/story";

const origin = "https://year-in-chats.vercel.app";

describe("buildPrompt", () => {
  it("puts the visitor's name in the shape and tells the AI to keep it", () => {
    const prompt = buildPrompt(2026, origin, "Sam");
    expect(prompt).toContain('"name":"Sam"');
    expect(prompt).toContain('Keep "v", "year" and "name" as given.');
  });

  it("doesn't mention a name when the visitor gave none", () => {
    const prompt = buildPrompt(2026, origin, "  ");
    expect(prompt).toContain('"year":2026,"counted"'); // no "name" between them
    expect(prompt).toContain('Keep "v" and "year" as given.');
  });

  it("asks for a headline figure short enough for the card to show", () => {
    const limit = Number(buildPrompt(2026, origin, "").match(/"big" is one headline figure of at most (\d+) characters/)?.[1]);
    expect(limit).toBeGreaterThan(0);
    expect(limit).toBeLessThanOrEqual(BIG_MAX);
  });

  it("asks the AI to write to the visitor as you", () => {
    expect(buildPrompt(2026, origin, "")).toContain('Write to me as "you".');
  });

  it("tells an AI that can see no past chats to say so", () => {
    expect(buildPrompt(2026, origin, "")).toContain("If you can see none of my past chats, say so and stop.");
  });

  it("stays short enough to travel in a link, even with the longest name", () => {
    const prompt = buildPrompt(2026, origin, "x".repeat(40));
    for (const ai of AIS) expect(ai.open(prompt).length).toBeLessThan(4096);
  });
});

describe("AIS", () => {
  const prompt = buildPrompt(2026, origin, "Sam");

  it("carries the prompt in the link for every AI marked as taking one", () => {
    for (const ai of AIS) expect(ai.open(prompt).includes(encodeURIComponent(prompt))).toBe(ai.prefill);
  });

  it("marks Perplexity as sending the prompt by itself, and only AIs that take a link can do that", () => {
    expect(AIS.find((a) => a.id === "perplexity")?.sends).toBe(true);
    for (const ai of AIS) if (ai.sends) expect(ai.prefill).toBe(true);
  });
});
