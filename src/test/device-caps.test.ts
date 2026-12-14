import { describe, expect, it } from "vitest";
import { detectCaps, pickEngine, SHARE_ENGINES, type Caps } from "@/lib/device-caps";

const base: Caps = { androidApp: false, plugins: [], webShare: false, notifications: false, speechOut: false, speechIn: false, camera: false, online: true };

function fakeWindow(extra: Record<string, unknown>, nav: Record<string, unknown> = {}) {
  return { navigator: { onLine: true, ...nav }, ...extra } as unknown as Window & typeof globalThis;
}

describe("detectCaps", () => {
  it("is all-off and online without a window (server render)", () => {
    expect(detectCaps(undefined)).toEqual(base);
  });

  it("plain phone browser: not the app, no plugins", () => {
    const c = detectCaps(fakeWindow({ speechSynthesis: {} }, { share: () => Promise.resolve() }));
    expect(c.androidApp).toBe(false);
    expect(c.plugins).toEqual([]);
    expect(c.webShare).toBe(true);
    expect(c.speechOut).toBe(true);
  });

  it("Android app: lists only the plugins that are there", () => {
    const Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", isPluginAvailable: (n: string) => n === "Share" };
    const c = detectCaps(fakeWindow({ Capacitor }));
    expect(c.androidApp).toBe(true);
    expect(c.plugins).toEqual(["Share"]);
  });

  it("Capacitor web build is not the Android app", () => {
    const Capacitor = { isNativePlatform: () => false, getPlatform: () => "web", isPluginAvailable: () => true };
    expect(detectCaps(fakeWindow({ Capacitor })).androidApp).toBe(false);
  });

  it("offline is seen", () => {
    expect(detectCaps(fakeWindow({}, { onLine: false })).online).toBe(false);
  });
});

describe("pickEngine", () => {
  it("share: WhatsApp link in a browser with no share sheet", () => {
    expect(pickEngine(SHARE_ENGINES, base)).toBe("whatsapp-link");
  });
  it("share: browser share sheet when present", () => {
    expect(pickEngine(SHARE_ENGINES, { ...base, webShare: true })).toBe("web-share");
  });
  it("share: native only inside the app with the plugin", () => {
    expect(pickEngine(SHARE_ENGINES, { ...base, androidApp: true, plugins: ["Share"], webShare: true })).toBe("native-share");
    expect(pickEngine(SHARE_ENGINES, { ...base, androidApp: true, webShare: true })).toBe("web-share");
  });
  it("skips network engines when offline and falls back to the last", () => {
    const engines = [
      { id: "cloud", available: () => true, needsNetwork: true },
      { id: "device", available: (c: Caps) => c.plugins.includes("TextRecognition") },
      { id: "web", available: () => false },
    ] as const;
    expect(pickEngine(engines, { ...base, online: false })).toBe("web");
    expect(pickEngine(engines, base)).toBe("cloud");
  });
  it("refuses an empty list", () => {
    expect(() => pickEngine([], base)).toThrow();
  });
});
