import { describe, expect, it } from "vitest";
import { JOB_ROLES, MAIN_ROLES, MARKETING_ROLES, SERVICE_ROLES } from "@/lib/domain";
import {
  HEALTH_CIRCLES,
  getHealthCircle,
  inCircle,
  rolesWithoutCircle,
} from "@/lib/health-circles";

describe("Health circles", () => {
  it("has the owner's 15 circles in order", () => {
    expect(HEALTH_CIRCLES.map((c) => c.en)).toEqual([
      "Doctors",
      "Nursing",
      "Pharmacists",
      "Pharmacy Staff",
      "Lab Staff",
      "Radiology",
      "Dental",
      "Physio",
      "Hospital Staff",
      "Medical Reps",
      "Distributors",
      "Students",
      "Ambulance",
      "Admin Staff",
      "Home Nursing",
    ]);
  });
  it("puts every health role in exactly one circle", () => {
    expect(rolesWithoutCircle()).toEqual([]);
    const all = HEALTH_CIRCLES.flatMap((c) => c.roles);
    expect(all.length).toBe(MAIN_ROLES.length);
    expect(new Set(all).size).toBe(all.length);
    const known = new Set(JOB_ROLES.map((r) => r.id));
    for (const id of all) expect(known.has(id)).toBe(true);
  });
  it("filters a pharmacy assistant into Pharmacy Staff, not Nursing", () => {
    expect(inCircle(getHealthCircle("pharmacy_staff")!, "pharmacy_assistant")).toBe(true);
    expect(inCircle(getHealthCircle("nursing")!, "pharmacy_assistant")).toBe(false);
  });
  it("gives every circle at least one role (owner, 13 Dec)", () => {
    for (const c of HEALTH_CIRCLES) expect(c.roles.length).toBeGreaterThan(0);
  });
  it("uses unique job code prefixes", () => {
    const prefixes = JOB_ROLES.map((r) => r.codePrefix);
    expect(new Set(prefixes).size).toBe(prefixes.length);
    expect(prefixes).not.toContain("EM");
  });
  it("has Telugu labels for every circle", () => {
    for (const c of HEALTH_CIRCLES) expect(c.te.length).toBeGreaterThan(0);
  });
});

describe("Jobs hospitals need that are not health work (owner, 13 Dec)", () => {
  it("keeps services and marketing/referral out of the circles, in their own closed groups", () => {
    expect(SERVICE_ROLES.map((r) => r.id)).toEqual([
      "ac_technician",
      "electrician",
      "plumber",
      "carpenter",
      "generator_lift_operator",
      "babysitter_doctor_family",
    ]);
    expect(MARKETING_ROLES.map((r) => r.id)).toEqual([
      "hospital_marketing",
      "hospital_referral",
      "pharmacy_referral",
    ]);
    const circled = new Set(HEALTH_CIRCLES.flatMap((c) => c.roles));
    for (const r of [...SERVICE_ROLES, ...MARKETING_ROLES]) expect(circled.has(r.id)).toBe(false);
    expect(MAIN_ROLES.length + SERVICE_ROLES.length + MARKETING_ROLES.length).toBe(
      JOB_ROLES.length,
    );
  });
  it("still has security and system / computer operator as health-side roles", () => {
    expect(MAIN_ROLES.some((r) => r.id === "security")).toBe(true);
    expect(MAIN_ROLES.some((r) => r.id === "computer_operator")).toBe(true);
  });
  it("keeps 'other' last so unknown ids still resolve", () => {
    expect(JOB_ROLES.at(-1)?.id).toBe("other");
  });
});
