import { describe, expect, it } from "vitest";
import { cleanEdits, editFor, noEdits, withEdit, withHidden } from "../../lib/edits";

describe("withEdit", () => {
  it("records new wording for a spot on a card", () => {
    const edits = withEdit(noEdits(), "cover/0", "Here's your year with Claude.", "My year with Claude.");
    expect(edits.text).toEqual({ "cover/0": { was: "Here's your year with Claude.", now: "My year with Claude." } });
  });

  it("keeps the first original when the same spot is edited again", () => {
    const once = withEdit(noEdits(), "cover/0", "Original", "First try");
    const twice = withEdit(once, "cover/0", "Original", "Second try");
    expect(twice.text["cover/0"]).toEqual({ was: "Original", now: "Second try" });
  });

  it("forgets an edit when the original wording is typed back", () => {
    const edited = withEdit(noEdits(), "cover/0", "Original", "Changed");
    expect(withEdit(edited, "cover/0", "Original", "Original").text).toEqual({});
  });

  it("leaves the edits it was given untouched", () => {
    const before = noEdits();
    withEdit(before, "cover/0", "Original", "Changed");
    expect(before).toEqual(noEdits());
  });
});

describe("withHidden", () => {
  it("adds a removed card once", () => {
    const edits = withHidden(withHidden(noEdits(), "topics"), "topics");
    expect(edits.hidden).toEqual(["topics"]);
  });
});

describe("editFor", () => {
  const edits = withEdit(noEdits(), "story-0/1", "First half marathon", "My first half");

  it("gives back the saved wording while the original is unchanged", () => {
    expect(editFor(edits, "story-0/1", "First half marathon")).toBe("My first half");
  });

  it("gives nothing when the card now says something else, or was never edited", () => {
    expect(editFor(edits, "story-0/1", "A different storyline")).toBeUndefined();
    expect(editFor(edits, "story-0/2", "First half marathon")).toBeUndefined();
  });
});

describe("cleanEdits", () => {
  it("keeps well-formed edits", () => {
    const edits = withHidden(withEdit(noEdits(), "end/0", "That's 2026.", "That was 2026."), "phrase");
    expect(cleanEdits(JSON.parse(JSON.stringify(edits)))).toEqual(edits);
  });

  it("drops anything that isn't the right shape", () => {
    expect(cleanEdits(null)).toEqual(noEdits());
    expect(cleanEdits("nope")).toEqual(noEdits());
    expect(
      cleanEdits({
        hidden: ["topics", 7, "x".repeat(200), "topics"],
        text: {
          "cover/0": { was: "a", now: "b" },
          "no index": { was: "a", now: "b" },
          "cover/1": { was: "a" },
          "cover/2": "just a string",
          "cover/3": { was: 1, now: 2 },
        },
      }),
    ).toEqual({ hidden: ["topics"], text: { "cover/0": { was: "a", now: "b" } } });
  });

  it("clips wording that is far too long", () => {
    const got = cleanEdits({ text: { "cover/0": { was: "a", now: "z".repeat(5000) } } });
    expect(got.text["cover/0"].now.length).toBe(400);
  });
});
