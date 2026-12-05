import { describe, expect, it } from "vitest";
import { itemScanner } from "../../lib/jsonItems";

const bytes = (s: string) => new TextEncoder().encode(s);

/** Feed `json` to a scanner in pieces of `size` bytes and collect what comes out. */
function scan(json: string, size = Infinity): unknown[] {
  const got: unknown[] = [];
  const scanner = itemScanner((item) => got.push(item));
  const all = bytes(json);
  for (let at = 0; at < all.length; at += size) scanner.push(all.subarray(at, Math.min(all.length, at + size)));
  scanner.end();
  return got;
}

describe("itemScanner", () => {
  it("hands over each item of a top-level list", () => {
    expect(scan('[{"a":1},{"b":[2,3]},{"c":{"d":null}}]')).toEqual([{ a: 1 }, { b: [2, 3] }, { c: { d: null } }]);
  });

  it("gives the same items however the bytes are split", () => {
    const json = '[ {"title":"Café \u{1F600} plans","n":[1,{"x":"y"}]} ,\n {"title":"a \\"quoted\\" } ] { [ one","back":"\\\\"} ]';
    const whole = scan(json);
    expect(whole).toEqual([
      { title: "Café \u{1F600} plans", n: [1, { x: "y" }] },
      { title: 'a "quoted" } ] { [ one', back: "\\" },
    ]);
    for (const size of [1, 2, 3, 5, 7, 16]) expect(scan(json, size)).toEqual(whole);
  });

  it("reads lists held by a top-level object", () => {
    expect(scan('{"version":2,"conversations":[{"a":1},{"a":2}],"other":{"deep":[{"no":1}]}}')).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it("skips list entries that are not objects or lists", () => {
    expect(scan('[1,"two {",null,true,{"a":1}]')).toEqual([{ a: 1 }]);
  });

  it("finds nothing in a file that is not a list", () => {
    expect(scan('{"hello":"world"}')).toEqual([]);
    expect(scan("<html><body>not json</body></html>")).toEqual([]);
    expect(scan("")).toEqual([]);
  });

  it("refuses a file that stops part way through", () => {
    expect(() => scan('[{"a":1},{"b":')).toThrow();
    expect(() => scan('[{"a":1},')).toThrow();
  });

  it("refuses an item that is not valid JSON", () => {
    expect(() => scan('[{"a":1},{b:2}]')).toThrow();
  });
});
