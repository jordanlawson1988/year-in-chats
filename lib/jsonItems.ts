// Reads a JSON file a piece at a time and hands over each entry of its list as
// soon as the entry is complete. A chat export can be hundreds of megabytes,
// which is too much for a phone to hold as one string and one parsed object.
// This way only one conversation is in memory at a time.
//
// The list is the top-level array, or an array held directly by the top-level
// object. Only entries that are objects or arrays are handed over.

const QUOTE = 34; // "
const BACKSLASH = 92;
const OPEN_BRACKET = 91; // [
const CLOSE_BRACKET = 93;
const OPEN_BRACE = 123; // {
const CLOSE_BRACE = 125;

export type ItemScanner = {
  /** Feed the next bytes of the file. */
  push: (chunk: Uint8Array) => void;
  /** Call once after the last bytes. Throws if the file stopped part way through. */
  end: () => void;
};

export function itemScanner(onItem: (item: unknown) => void): ItemScanner {
  const decoder = new TextDecoder();
  let depth = 0;
  let inString = false;
  let escaped = false;
  let rootIsObject = false;
  let listDepth = -1; // how deep the list's entries sit, or -1 outside a list
  let open = false; // an entry has started and not yet ended
  let held: Uint8Array[] = []; // earlier pieces of an entry that spans chunks

  const emit = (last: Uint8Array) => {
    let whole = last;
    if (held.length) {
      const size = held.reduce((sum, p) => sum + p.length, last.length);
      whole = new Uint8Array(size);
      let at = 0;
      for (const p of held) {
        whole.set(p, at);
        at += p.length;
      }
      whole.set(last, at);
      held = [];
    }
    onItem(JSON.parse(decoder.decode(whole)));
  };

  // JSON's structural characters are plain ASCII, and UTF-8 never uses ASCII
  // bytes inside a longer character, so the bytes can be scanned as they are.
  const push = (chunk: Uint8Array) => {
    let start = open ? 0 : -1;
    for (let i = 0; i < chunk.length; i++) {
      const c = chunk[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (c === BACKSLASH) escaped = true;
        else if (c === QUOTE) inString = false;
      } else if (c === QUOTE) {
        inString = true;
      } else if (c === OPEN_BRACE || c === OPEN_BRACKET) {
        if (!open) {
          if (depth === listDepth) {
            open = true;
            start = i;
          } else if (c === OPEN_BRACKET && listDepth < 0 && (depth === 0 || (depth === 1 && rootIsObject))) {
            listDepth = depth + 1;
          } else if (depth === 0) {
            rootIsObject = c === OPEN_BRACE;
          }
        }
        depth++;
      } else if (c === CLOSE_BRACE || c === CLOSE_BRACKET) {
        if (depth > 0) depth--;
        if (open && depth === listDepth) {
          emit(chunk.subarray(start, i + 1));
          open = false;
          start = -1;
        } else if (!open && depth === listDepth - 1) {
          listDepth = -1;
        }
      }
    }
    // Copy what is left of an unfinished entry. The caller may reuse its buffer.
    if (open) held.push(chunk.slice(start));
  };

  const end = () => {
    if (open || inString || depth !== 0) throw new Error("The file stops part way through.");
  };

  return { push, end };
}
