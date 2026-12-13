import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { JOB_ROLES, LANGS, getRoleLabel, isLang } from "@/lib/domain";
import { COPY, t, tr } from "@/lib/i18n";
import { HI, ROLE_HI } from "@/lib/i18n-hi";
import { HEALTH_CIRCLES, circleLabel } from "@/lib/health-circles";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "ui" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("Languages (owner: Telugu, English, Hindi)", () => {
  it("offers exactly Telugu, English and Hindi", () => {
    expect(LANGS.map((l) => l.code)).toEqual(["te", "en", "hi"]);
    expect(isLang("ur")).toBe(false);
  });
  it("picks Telugu, English or Hindi, and falls back to English", () => {
    expect(tr("te", "ఉద్యోగం కావాలి", "I want a job")).toBe("ఉద్యోగం కావాలి");
    expect(tr("en", "ఉద్యోగం కావాలి", "I want a job")).toBe("I want a job");
    expect(tr("hi", "ఉద్యోగం కావాలి", "I want a job")).toBe("मुझे नौकरी चाहिए");
    expect(tr("hi", "x", "Not in the dictionary")).toBe("Not in the dictionary");
  });
  it("has Hindi for every COPY text", () => {
    for (const key of Object.keys(COPY) as (keyof typeof COPY)[])
      expect(HI[COPY[key].en], key).toBeTruthy();
    expect(t("jobs", "hi")).toBe("नौकरियाँ");
  });
  it("has Hindi for every tr() text in the app", () => {
    const missing: string[] = [];
    const re = /tr\(lang, ("(?:[^"\\]|\\.)*"), ("(?:[^"\\]|\\.)*")\)/g;
    for (const file of sourceFiles("src")) {
      for (const m of readFileSync(file, "utf8").matchAll(re)) {
        const en = JSON.parse(m[2]!) as string;
        if (!HI[en]) missing.push(en);
      }
    }
    expect(missing).toEqual([]);
  });
  it("names every job role and circle in Hindi", () => {
    for (const r of JOB_ROLES) expect(ROLE_HI[r.id], r.id).toBeTruthy();
    expect(getRoleLabel("pharmacist", "hi")).toBe("फ़ार्मासिस्ट");
    for (const c of HEALTH_CIRCLES) expect(circleLabel(c, "hi")).toMatch(/[ऀ-ॿ]/);
  });
});
