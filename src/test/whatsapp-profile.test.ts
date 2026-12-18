import { describe, expect, it } from "vitest";
import { canSubmitSeekerProof, mapWhatsAppSeekerProfile, parseWhatsAppProfile, requireSeekerProof } from "../lib/whatsapp-profile";

const sample = { code: "HJ-1001", status: "pending", has_proof: true, profile: { name: "Test Seeker", title: "Pharmacist", qualification: "B.Pharm", experience_years: 3, past_work: "Clinic", skills: ["Dispensing"], town: "Huzurabad", expected_salary: 20000, shift: "night", languages: ["Telugu"] } };
describe("WhatsApp seeker profiles", () => {
  it("handles absent or null wa_profile without changing legacy eligibility", () => {
    expect(parseWhatsAppProfile(undefined)).toBeNull();
    expect(parseWhatsAppProfile(null)).toBeNull();
    expect(canSubmitSeekerProof({ waProofStatus: null })).toBe(true);
  });
  it("imports HJ-1001 professional details and matches a listed title", () => {
    const wa = parseWhatsAppProfile(sample);
    if (!wa) throw new Error("Sample must parse");
    expect(wa.code).toBe("HJ-1001");
    expect(mapWhatsAppSeekerProfile(wa)).toEqual({ name: "Test Seeker", titles: ["pharmacist"], custom_title: "", qualification: "B.Pharm", experience_years: 3, place: "Huzurabad", expected_salary: 20000, past_work: "Clinic", skills: "Dispensing", preferred_shift: "night", languages: "Telugu" });
  });
  it("retains an unmatched title under Other", () => {
    const wa = parseWhatsAppProfile({ ...sample, profile: { ...sample.profile, title: "Special equipment aide" } });
    if (!wa) throw new Error("Sample must parse");
    expect(mapWhatsAppSeekerProfile(wa).titles).toEqual(["other"]);
    expect(mapWhatsAppSeekerProfile(wa).custom_title).toBe("Special equipment aide");
  });
  it("blocks Apply and Accept for rejected proof", () => {
    expect(canSubmitSeekerProof({ waProofStatus: "rejected" })).toBe(false);
    expect(() => requireSeekerProof({ waProofStatus: "rejected" })).toThrow("Proof check pending");
  });
  it("allows pending proof (owner, 18 Dec 2026: bot sign-in is enough)", () => {
    expect(canSubmitSeekerProof({ waProofStatus: "pending" })).toBe(true);
  });
  it("allows verified proof", () => {
    expect(canSubmitSeekerProof({ waProofStatus: "verified" })).toBe(true);
  });
  it("allows PIN-approved override without rewriting the bot status", () => {
    expect(canSubmitSeekerProof({ waProofStatus: "rejected", waProofOverride: true })).toBe(true);
    expect(canSubmitSeekerProof({ waProofStatus: "rejected", waProofOverride: false })).toBe(false);
  });
});