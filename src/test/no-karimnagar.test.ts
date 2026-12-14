// Owner, 13 Dec 2026: "Everywhere only Bharose Health Jobs. No Karimnagar … across page, across features, across app."
// The town itself stays in the place list (people who live there can still type it); no text, title or message says it.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const BANNED = /karimnagar|కరీంనగర్|करीमनगर/i;
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

describe("no Karimnagar in the app", () => {
  it("no page, component, text, message or install file says it", () => {
    const allowed = new Set(["src/lib/domain.ts", "src/components/PlacePicker.tsx"]); // the town list entry and its filter
    const hits = [...files("src/routes"), ...files("src/components"), ...files("src/lib"), ...files("public")]
      .filter((p) => /\.(tsx?|js|json|webmanifest|html)$/.test(p) && !allowed.has(p.replace(/\\/g, "/")))
      .filter((p) => BANNED.test(readFileSync(p, "utf8")));
    expect(hits).toEqual([]);
  });
  it("the town list keeps the town but the quick choices do not show it", () => {
    const picker = readFileSync("src/components/PlacePicker.tsx", "utf8");
    expect(picker).toContain('p.id !== "karimnagar"');
  });
});

import { isProfileComplete, type MemberProfile } from "@/lib/domain";

describe("blank town for new members", () => {
  const base = { whatsappVerified: true, name: "Ravi", role: "seeker", titles: ["staff_nurse_female"], place: "" } as unknown as MemberProfile;
  it("a member without a town is not complete, so onboarding asks for it", () => {
    expect(isProfileComplete(base)).toBe(false);
    expect(isProfileComplete({ ...base, place: "Huzurabad" })).toBe(true);
    expect(isProfileComplete({ ...base, place: "Karimnagar Town" })).toBe(true); // a typed town is kept
    expect(isProfileComplete({ ...base, role: "employer", titles: [] } as MemberProfile)).toBe(false);
  });
});
