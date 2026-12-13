import { describe, expect, it } from "vitest";
import { JOB_ROLES } from "@/lib/domain";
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
  it("puts every one of the 37 roles in exactly one circle", () => {
    expect(rolesWithoutCircle()).toEqual([]);
    const all = HEALTH_CIRCLES.flatMap((c) => c.roles);
    expect(all.length).toBe(JOB_ROLES.length);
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
