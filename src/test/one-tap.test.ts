import { describe, expect, it } from "vitest";
import { readOneTap, withoutOneTap } from "@/lib/one-tap";

const CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ";

describe("one-tap sign-in link", () => {
  it("reads a 24-character secret, in any case", () => {
    expect(readOneTap(`?wl=${CODE}`)).toBe(CODE);
    expect(readOneTap(`?circle=nursing&wl=${CODE.toLowerCase()}`)).toBe(CODE);
  });
  it("ignores missing, short or odd values", () => {
    expect(readOneTap("")).toBeNull();
    expect(readOneTap("?wl=ABC")).toBeNull();
    expect(readOneTap(`?wl=${CODE.slice(0, 23)}0`)).toBeNull();
    expect(readOneTap(`?wl=${CODE}X`)).toBeNull();
  });
  it("removes only the secret from the address", () => {
    expect(withoutOneTap(`https://x.app/jobs?circle=nursing&wl=${CODE}#top`)).toBe("/jobs?circle=nursing#top");
    expect(withoutOneTap(`https://x.app/jobs?wl=${CODE}`)).toBe("/jobs");
  });
});
