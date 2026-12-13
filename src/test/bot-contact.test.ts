import { describe, expect, it } from "vitest";
import { BOT_NUMBER, BOT_WORDS, loginLink, waLink } from "@/lib/bot-contact";

describe("WhatsApp bot contact (supervisor #7676091266)", () => {
  it("uses the verified official bot number only", () => {
    expect(BOT_NUMBER).toBe("917842449808");
    expect(waLink("Hi")).toBe("https://wa.me/917842449808?text=Hi");
  });
  it("offers only words the live bot already answers", () => {
    expect(Object.values(BOT_WORDS)).toEqual(["HEALTH JOBS", "RESUME", "Hi"]);
    expect(waLink(BOT_WORDS.seeker)).toBe("https://wa.me/917842449808?text=HEALTH%20JOBS");
  });
  it("builds the one-time login message the bot and hj_claim_login expect", () => {
    expect(loginLink("AB12CD34EF")).toBe(
      "https://wa.me/917842449808?text=JOBS%20LOGIN%20AB12CD34EF",
    );
  });
});
