import { describe, expect, it } from "vitest";
import { BRAND, DEFAULT_SECTOR, SECTORS, enabledSectors, getSector } from "@/lib/sectors";

describe("Bharose Health Jobs sectors", () => {
  it("uses the agreed family name", () => {
    expect(BRAND.en).toBe("Bharose Health Jobs");
    expect(BRAND.te).toBe("భరోసే హెల్త్ జాబ్స్");
  });
  it("lists the 9 agreed sectors with unique codes and prefixes", () => {
    expect(SECTORS.map((s) => s.code)).toEqual([
      "health",
      "hotel",
      "office",
      "skilled",
      "drive",
      "daily",
      "arts",
      "crafts",
      "sports",
    ]);
    expect(new Set(SECTORS.map((s) => s.prefix)).size).toBe(SECTORS.length);
  });
  it("shows only Healthcare until other sectors work", () => {
    expect(enabledSectors().map((s) => s.code)).toEqual(["health"]);
    expect(DEFAULT_SECTOR).toBe("health");
  });
  it("names Hotel in Telugu as the owner chose", () => {
    expect(getSector("hotel")?.te).toBe("హోటల్ & ఆహారం");
    expect(getSector("nope")).toBeUndefined();
  });
});
