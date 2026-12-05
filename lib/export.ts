import { domToBlob } from "modern-screenshot";

const W = 360;
const H = 640;
const SCALE = 3; // 1080 x 1920, the Instagram Story size

/**
 * Draw one card as a PNG in the browser. The card is cloned into an off-screen
 * 9:16 stage so the picture has no buttons and the same proportions on any phone.
 */
export async function cardToBlob(card: HTMLElement, mark: string): Promise<Blob> {
  const wrap = document.createElement("div");
  wrap.className = "shotwrap";
  const stage = document.createElement("div");
  stage.className = "phone shot";
  stage.setAttribute("data-tone", card.dataset.tone ?? "dark");

  const clone = card.cloneNode(true) as HTMLElement;
  clone.classList.add("on");
  clone.querySelectorAll("[contenteditable]").forEach((n) => n.removeAttribute("contenteditable"));

  const foot = document.createElement("p");
  foot.className = "mark";
  foot.textContent = mark;

  stage.append(clone, foot);
  wrap.append(stage);
  document.body.append(wrap);
  try {
    await document.fonts.ready;
    await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    return await domToBlob(stage, { width: W, height: H, scale: SCALE, type: "image/png" });
  } finally {
    wrap.remove();
  }
}

export type Delivery = "shared" | "downloaded" | "blocked";

/**
 * Hand image files to the visitor. Phones get the share sheet, which is how a
 * picture reaches Instagram or the camera roll. Everything else gets downloads.
 * "blocked" means the browser wants a fresh tap before it will share.
 */
export async function deliver(files: File[]): Promise<Delivery> {
  if (typeof navigator.share === "function" && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return "shared";
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "AbortError") return "shared";
      if (name === "NotAllowedError") return "blocked";
    }
  }
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  return "downloaded";
}
