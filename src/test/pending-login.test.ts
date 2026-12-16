import { describe, expect, it } from "vitest";
import { clearPendingLogin, readPendingLogin, savePendingLogin } from "@/lib/pending-login";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const NOW = Date.parse("2026-12-16T17:31:00Z");
const IN_14_MIN = new Date(NOW + 14 * 60_000).toISOString();

describe("pending WhatsApp login code", () => {
  it("gives back the same code after a reload", () => {
    const s = memoryStorage();
    savePendingLogin("employer", { code: "ABCDE12345", expiresAt: IN_14_MIN }, s);
    expect(readPendingLogin("employer", NOW, s)).toEqual({
      code: "ABCDE12345",
      expiresAt: IN_14_MIN,
    });
  });

  it("does not reuse a code made for the other role", () => {
    const s = memoryStorage();
    savePendingLogin("employer", { code: "ABCDE12345", expiresAt: IN_14_MIN }, s);
    expect(readPendingLogin("seeker", NOW, s)).toBeNull();
  });

  it("drops a code that has expired or is about to", () => {
    const s = memoryStorage();
    savePendingLogin(
      "seeker",
      { code: "ABCDE12345", expiresAt: new Date(NOW + 5_000).toISOString() },
      s,
    );
    expect(readPendingLogin("seeker", NOW, s)).toBeNull();
    savePendingLogin(
      "seeker",
      { code: "ABCDE12345", expiresAt: new Date(NOW - 1).toISOString() },
      s,
    );
    expect(readPendingLogin("seeker", NOW, s)).toBeNull();
  });

  it("ignores broken or foreign stored values", () => {
    const s = memoryStorage();
    s.setItem("hj.pendingLogin.v1", "not json");
    expect(readPendingLogin("seeker", NOW, s)).toBeNull();
    s.setItem(
      "hj.pendingLogin.v1",
      JSON.stringify({ role: "seeker", code: "bad code!", expiresAt: IN_14_MIN }),
    );
    expect(readPendingLogin("seeker", NOW, s)).toBeNull();
    s.setItem(
      "hj.pendingLogin.v1",
      JSON.stringify({ role: "seeker", code: "ABCDE12345", expiresAt: "never" }),
    );
    expect(readPendingLogin("seeker", NOW, s)).toBeNull();
  });

  it("forgets the code once cleared, and works with no storage at all", () => {
    const s = memoryStorage();
    savePendingLogin("seeker", { code: "ABCDE12345", expiresAt: IN_14_MIN }, s);
    clearPendingLogin(s);
    expect(readPendingLogin("seeker", NOW, s)).toBeNull();
    expect(readPendingLogin("seeker", NOW, null)).toBeNull();
    expect(() =>
      savePendingLogin("seeker", { code: "ABCDE12345", expiresAt: IN_14_MIN }, null),
    ).not.toThrow();
  });
});
