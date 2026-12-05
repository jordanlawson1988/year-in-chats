// What the visitor changed in the deck: the cards they removed and the words
// they rewrote. It is kept in session storage beside the story, so a reload
// doesn't undo it. It comes back out of storage as untrusted text, like the story.

/** New wording for one spot on a card, and what that spot said before. */
export type Edit = { was: string; now: string };

export type Edits = {
  /** Ids of removed cards. */
  hidden: string[];
  /** Keyed by "<card id>/<position of the editable text on that card>". */
  text: Record<string, Edit>;
};

const KEY = /^[\w-]{1,40}\/\d{1,3}$/;
const MAX_TEXT = 400;
const MAX_ENTRIES = 300;

export const noEdits = (): Edits => ({ hidden: [], text: {} });

/** Note new wording for a spot. Typing the original back forgets the edit. */
export function withEdit(edits: Edits, key: string, was: string, now: string): Edits {
  const text = { ...edits.text };
  if (now === was) delete text[key];
  else text[key] = { was, now: now.slice(0, MAX_TEXT) };
  return { hidden: edits.hidden, text };
}

/** Note a removed card. */
export function withHidden(edits: Edits, id: string): Edits {
  return edits.hidden.includes(id) ? edits : { hidden: [...edits.hidden, id], text: edits.text };
}

/**
 * The saved wording for a spot, as long as the spot still says what it said
 * when it was edited. If the story under it has changed, the edit is stale.
 */
export function editFor(edits: Edits, key: string, original: string): string | undefined {
  const edit = edits.text[key];
  return edit && edit.was === original ? edit.now : undefined;
}

/** Turn whatever was in storage into Edits, dropping anything that doesn't fit. */
export function cleanEdits(raw: unknown): Edits {
  const out = noEdits();
  if (typeof raw !== "object" || raw === null) return out;
  const { hidden, text } = raw as Record<string, unknown>;
  if (Array.isArray(hidden)) {
    for (const id of hidden) {
      if (typeof id === "string" && id.length <= 40 && !out.hidden.includes(id) && out.hidden.length < MAX_ENTRIES) out.hidden.push(id);
    }
  }
  if (typeof text === "object" && text !== null && !Array.isArray(text)) {
    for (const [key, value] of Object.entries(text).slice(0, MAX_ENTRIES)) {
      if (!KEY.test(key) || typeof value !== "object" || value === null) continue;
      const { was, now } = value as Record<string, unknown>;
      if (typeof was === "string" && typeof now === "string") out.text[key] = { was: was.slice(0, MAX_TEXT), now: now.slice(0, MAX_TEXT) };
    }
  }
  return out;
}
