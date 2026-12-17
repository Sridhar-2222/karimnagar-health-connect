import { describe, expect, it } from "vitest";
import {
  JOB_ROLES,
  buildCandidateCode,
  buildMemberCodeBase,
  buildUrgentCode,
  canRateUrgentShift,
  canRevealContact,
  chatWorkStatus,
  isChatReadOnly,
  isProfileComplete,
  indiaDateKey,
  getPlaceDistanceKm,
  isPreviewHostname,
  isValidIndianPhone,
  normalizePhone,
} from "@/lib/domain";

describe("Bharose Health Jobs domain rules", () => {
  it("seeds all 45 roles with Telugu, English, and icon", () => {
    expect(JOB_ROLES).toHaveLength(45);
    for (const role of JOB_ROLES) {
      expect(role.nameEn.length).toBeGreaterThan(0);
      expect(role.nameTe.length).toBeGreaterThan(0);
      expect(role.icon.length).toBeGreaterThan(0);
    }
  });

  it("generates expected member codes like NU-RAJ for nurse Raju and EM-SAI for employer Sai", () => {
    expect(buildMemberCodeBase("seeker", "Raju", ["staff_nurse_female"])).toBe("NU-RAJ");
    expect(buildMemberCodeBase("employer", "Sai Hospital", [])).toBe("EM-SAI");
    expect(buildMemberCodeBase("seeker", "Praveen", ["pharmacist"])).toBe("PH-PRA");
  });

  it("validates and normalizes 10-digit Indian mobile phone numbers", () => {
    expect(normalizePhone("+91 98480 12345")).toBe("9848012345");
    expect(isValidIndianPhone("9848012345")).toBe(true);
    expect(isValidIndianPhone("1234567890")).toBe(false);
    expect(isValidIndianPhone("98480")).toBe(false);
  });

  it("computes nearest distance accurately between Karimnagar district places", () => {
    expect(getPlaceDistanceKm("Karimnagar Town", "Karimnagar Town")).toBe(0);
    const dManakondur = getPlaceDistanceKm("Karimnagar Town", "Manakondur");
    const dHuzurabad = getPlaceDistanceKm("Karimnagar Town", "Huzurabad");
    expect(dManakondur).toBeLessThan(dHuzurabad);
  });

  it("uses anonymous numeric candidate codes such as NU-0456", () => {
    expect(buildCandidateCode(["staff_nurse_female"], 456)).toBe("NU-0456");
    expect(buildCandidateCode(["pharmacist"], 27)).toBe("PH-0027");
  });

  it("reveals names and phones only for a shortlisted match", () => {
    expect(canRevealContact("applied")).toBe(false);
    expect(canRevealContact("interested")).toBe(false);
    expect(canRevealContact("declined")).toBe(false);
    expect(canRevealContact("shortlisted")).toBe(true);
  });

  it("requires WhatsApp verification and a seeker title before a profile is complete", () => {
    const base = {
      id: "member-1",
      role: "seeker" as const,
      memberCode: "NU-RAJ",
      publicSeq: 456,
      name: "Raju Goud",
      phone: "9848012345",
      employerType: "hospital" as const,
      place: "Karimnagar Town",
      titles: ["staff_nurse_male"],
      qualification: "GNM",
      experienceYears: 2,
      expectedSalary: 18000,
      availableFrom: null,
      isAvailable: true,
      createdAt: "2026-11-27T00:00:00Z",
    };
    expect(isProfileComplete({ ...base, whatsappVerified: false })).toBe(false);
    expect(isProfileComplete({ ...base, whatsappVerified: true, titles: [] })).toBe(false);
    expect(isProfileComplete({ ...base, whatsappVerified: true })).toBe(true);
  });

  it("includes all six urgent-shift roles", () => {
    for (const id of ["home_nursing", "patient_attendant", "hospital_catering", "health_camp_staff", "scrub_nurse", "pharmacist_shift_cover"]) {
      expect(JOB_ROLES.some((role) => role.id === id)).toBe(true);
    }
  });

  it("uses anonymous urgent codes such as URG-0123", () => {
    expect(buildUrgentCode(123)).toBe("URG-0123");
    expect(buildUrgentCode(7)).toBe("URG-0007");
  });

  it("expires Available today at Karimnagar midnight rather than UTC midnight", () => {
    expect(indiaDateKey(new Date("2026-11-28T18:29:59Z"))).toBe("2026-11-28");
    expect(indiaDateKey(new Date("2026-11-28T18:30:00Z"))).toBe("2026-11-29");
  });

  it("opens ratings only after an overnight urgent shift ends", () => {
    expect(canRateUrgentShift("2026-11-28", "20:00", "08:00", Date.parse("2026-11-29T02:29:59Z"))).toBe(false);
    expect(canRateUrgentShift("2026-11-28", "20:00", "08:00", Date.parse("2026-11-29T02:30:00Z"))).toBe(true);
  });

  it("makes matched chat read-only for filled, closed, or blocked work", () => {
    expect(isChatReadOnly("open", false)).toBe(false);
    expect(isChatReadOnly("filled", false)).toBe(true);
    expect(isChatReadOnly("closed", false)).toBe(true);
    expect(isChatReadOnly("open", true)).toBe(true);
  });

  it("keeps an urgent shift chat open once the shift is filled by acceptance", () => {
    expect(isChatReadOnly(chatWorkStatus("urgent", "filled"), false)).toBe(false);
    expect(isChatReadOnly(chatWorkStatus("urgent", "closed"), false)).toBe(true);
    expect(isChatReadOnly(chatWorkStatus("urgent", "filled"), true)).toBe(true);
    expect(isChatReadOnly(chatWorkStatus("application", "filled"), false)).toBe(true);
  });

  it("shows DEMO toggle only on preview/local hosts and never in production", () => {
    expect(isPreviewHostname("localhost")).toBe(true);
    expect(isPreviewHostname("id-preview--abc123.lovable.app")).toBe(true);
    expect(isPreviewHostname("bharosearch.lovable.app")).toBe(false);
    expect(isPreviewHostname("bharosearchhealthjobs.in")).toBe(false);
  });
});