import { BlobWriter, TextReader, ZipWriter, configure } from "@zip.js/zip.js";
import { describe, expect, it } from "vitest";
import { countYear, mergeCounts, pickYear, readChats, readExportFile } from "../../lib/chatExport";
import type { Story } from "../../lib/story";

// Local-time stamps at midday, so the counts hold in any time zone.
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h, 0, 0).getTime();

function gptChat(title: string, times: number[]) {
  const mapping: Record<string, unknown> = {
    root: { message: null },
    // ChatGPT stores custom instructions as a "user" node with no text parts.
    ctx: { message: { author: { role: "user" }, create_time: null, content: { content_type: "user_editable_context" } } },
  };
  times.forEach((t, k) => {
    mapping[`u${k}`] = { message: { author: { role: "user" }, create_time: t / 1000, content: { content_type: "text", parts: [`${title} question ${k}`] } } };
    mapping[`a${k}`] = { message: { author: { role: "assistant" }, create_time: t / 1000 + 5, content: { content_type: "text", parts: ["an answer"] } } };
  });
  return { title, create_time: times[0] / 1000, mapping };
}

const gptExport = [
  gptChat("Fix a python bug", [at(2026, 9, 1), at(2026, 9, 1, 13), at(2026, 9, 2)]),
  gptChat("Dinner recipe ideas", [at(2026, 9, 3, 18)]),
  gptChat("Marathon training plan", [at(2026, 9, 3, 7), at(2026, 9, 4, 7)]),
  gptChat("Trip to Lisbon", [at(2026, 11, 20)]),
  gptChat("Old chat", [at(2025, 3, 5)]),
];

describe("readChats", () => {
  it("reads a ChatGPT export and skips hidden context nodes", () => {
    const { chats, source } = readChats(gptExport);
    expect(source).toBe("ChatGPT");
    expect(chats).toHaveLength(5);
    expect(chats[0].times).toHaveLength(3);
    expect(chats[0].title).toBe("Fix a python bug");
  });

  it("reads a Claude export, with text in either field", () => {
    const { chats, source } = readChats([
      {
        name: "Sourdough help",
        chat_messages: [
          { sender: "human", created_at: new Date(at(2026, 5, 2)).toISOString(), text: "why is my loaf flat" },
          { sender: "assistant", created_at: new Date(at(2026, 5, 2)).toISOString(), text: "a few reasons" },
          { sender: "human", created_at: new Date(at(2026, 5, 3)).toISOString(), text: "", content: [{ type: "text", text: "thanks" }] },
        ],
      },
    ]);
    expect(source).toBe("Claude");
    expect(chats).toHaveLength(1);
    expect(chats[0].times).toHaveLength(2);
    expect(chats[0].first).toBe("why is my loaf flat");
  });

  it("returns nothing for a file that isn't an export", () => {
    expect(readChats({ hello: "world" })).toEqual({ chats: [], source: "" });
    expect(readChats([{ title: "no mapping" }])).toEqual({ chats: [], source: "" });
  });
});

describe("countYear", () => {
  const { chats, source } = readChats(gptExport);
  const now = new Date(2026, 11, 4, 12);
  const story = countYear(chats, 2026, source, now) as Story;

  it("counts chats, messages and active days for the year only", () => {
    expect(story.ai).toBe("ChatGPT");
    expect(story.counted).toBe(true);
    expect(story.totals?.chats).toBe(4);
    expect(story.totals?.messages).toBe(7);
    expect(story.totals?.activeDays).toBe(5);
    expect(story.totals?.daysInYear).toBe(338); // December 4 is day 338 of 2026
  });

  it("finds the longest streak and the busiest day", () => {
    expect(story.totals?.streak).toBe(4);
    expect(story.totals?.streakFrom).toBe("Sep 1");
    expect(story.totals?.streakTo).toBe("Sep 4");
    expect(story.totals?.busiestCount).toBe(2); // two chats began on September 3
    expect(story.totals?.busiestDay).toBe("Sep 3");
  });

  it("fills months by chat, and weekdays and hours by message", () => {
    expect(story.months).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 1, 0]);
    expect(story.weekdays?.reduce((a, b) => a + b, 0)).toBe(7);
    expect(story.hours?.[12]).toBe(3);
    expect(story.hours?.[7]).toBe(2);
  });

  it("guesses topics from titles", () => {
    const labels = story.topics?.map((t) => t.label) ?? [];
    expect(labels).toEqual(expect.arrayContaining(["Code and tech", "Food and cooking", "Fitness", "Travel"]));
    expect(story.topics?.reduce((sum, t) => sum + (t.n ?? 0), 0)).toBe(4);
  });

  it("returns null for a year with no chats", () => {
    expect(countYear(chats, 2024, source, now)).toBeNull();
  });
});

describe("pickYear", () => {
  const { chats } = readChats(gptExport);
  it("prefers the current year when the export has it", () => {
    expect(pickYear(chats, new Date(2026, 11, 4))).toBe(2026);
  });
  it("falls back to the latest year in the export", () => {
    expect(pickYear(chats, new Date(2027, 0, 2))).toBe(2026);
    expect(pickYear([], new Date(2026, 11, 4))).toBeNull();
  });
});

describe("mergeCounts", () => {
  const { chats, source } = readChats(gptExport);
  const counts = countYear(chats, 2026, source, new Date(2026, 11, 4, 12)) as Story;
  const fromAi: Story = {
    v: 1,
    ai: "ChatGPT",
    year: 2026,
    counted: false,
    seen: "I used what I remember.",
    topics: [{ label: "Cooking" }, { label: "Running" }],
    stories: [{ title: "Ran a marathon", lines: ["Trained all fall"] }],
  };

  it("adds the export's numbers and keeps the AI's words", () => {
    const merged = mergeCounts(fromAi, counts);
    expect(merged.counted).toBe(true);
    expect(merged.totals?.chats).toBe(4);
    expect(merged.months).toEqual(counts.months);
    expect(merged.topics).toEqual(fromAi.topics);
    expect(merged.stories).toEqual(fromAi.stories);
    expect(merged.seen).toBe("I used what I remember. Counts come from your ChatGPT export.");
  });

  it("leaves the story alone when the years differ", () => {
    expect(mergeCounts({ ...fromAi, year: 2025 }, counts)).toEqual({ ...fromAi, year: 2025 });
  });
});

describe("readExportFile", () => {
  configure({ useWebWorkers: false });
  const body = JSON.stringify(gptExport);

  async function zipOf(files: Record<string, string>): Promise<File> {
    const writer = new ZipWriter(new BlobWriter("application/zip"));
    for (const [name, text] of Object.entries(files)) await writer.add(name, new TextReader(text));
    return new File([await writer.close()], "export.zip");
  }

  it("reads a bare conversations.json without loading it as one string", async () => {
    const file = new File([body], "conversations.json");
    file.text = () => Promise.reject(new Error("the whole file was read at once"));
    const got = await readExportFile(file);
    expect(got.source).toBe("ChatGPT");
    expect(got.chats).toHaveLength(5);
    expect(got.chats[0].times).toHaveLength(3);
  });

  it("reads the conversations out of a ZIP and leaves the other files alone", async () => {
    const file = await zipOf({ "user.json": '{"id":"someone"}', "conversations.json": body, "chat.html": "<html>{[</html>" });
    const got = await readExportFile(file);
    expect(got.source).toBe("ChatGPT");
    expect(got.chats).toHaveLength(5);
  });

  it("reads an export that is split over numbered files", async () => {
    const file = await zipOf({
      "conversations-000.json": JSON.stringify(gptExport.slice(0, 2)),
      "conversations-001.json": JSON.stringify(gptExport.slice(2)),
    });
    expect((await readExportFile(file)).chats).toHaveLength(5);
  });

  it("says how far along it is", async () => {
    const steps: string[] = [];
    await readExportFile(await zipOf({ "conversations.json": body }), (m) => steps.push(m));
    expect(steps.at(-1)).toBe("Reading your export, 100%");
    await readExportFile(new File([body], "conversations.json"), (m) => steps.push(m));
    expect(steps.at(-1)).toBe("Reading your export, 100%");
  });

  it("refuses a file that was cut short", async () => {
    await expect(readExportFile(new File([body.slice(0, -40)], "conversations.json"))).rejects.toThrow();
    await expect(readExportFile(await zipOf({ "conversations.json": body.slice(0, -40) }))).rejects.toThrow();
  });
});
