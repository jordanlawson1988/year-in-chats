import { describe, expect, it } from "vitest";
import { redrawsFor } from "../../lib/export";

const UA = {
  iphoneSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.7339.101 Mobile/15E148 Safari/604.1",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
  macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  android: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:143.0) Gecko/20100101 Firefox/143.0",
};

describe("redrawsFor", () => {
  it("draws the card again in Safari and in every browser on an iPhone", () => {
    expect(redrawsFor(UA.iphoneSafari)).toBeGreaterThan(0);
    expect(redrawsFor(UA.iphoneChrome)).toBeGreaterThan(0);
    expect(redrawsFor(UA.macSafari)).toBeGreaterThan(0);
  });

  it("draws once in Chrome and Firefox", () => {
    expect(redrawsFor(UA.macChrome)).toBe(0);
    expect(redrawsFor(UA.android)).toBe(0);
    expect(redrawsFor(UA.firefox)).toBe(0);
  });
});
