import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Feature register D1–D3 (owner MASTER INSTRUCTION, 14 Dec 2026): one function, one entry on the home screen.
const home = readFileSync("src/routes/index.tsx", "utf8") + readFileSync("src/components/HealthCircles.tsx", "utf8");
const count = (re: RegExp) => (home.match(re) ?? []).length;

describe("home screen: one entry per function", () => {
  it("one way to Urgent shifts (the circles block)", () => {
    expect(count(/to="\/urgent"/g)).toBe(1);
  });
  it("My card only from the header code button", () => {
    expect(count(/to="\/welcome"/g)).toBe(0);
  });
  it("no second Jobs / Employer hub button on the member card", () => {
    expect(count(/to=\{member\.role === "employer" \? "\/employer" : "\/jobs"\}/g)).toBe(0);
  });
});
