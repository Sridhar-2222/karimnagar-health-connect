// Bharose hybrid architecture: one small interface that tells a feature what this device can do, and picks the
// engine (native app plugin, phone browser, or cloud) for a task. Everything works in an ordinary browser; native or
// on-device engines are used only when detected at runtime AND preferred for that task. Nothing here asks for a
// permission or loads a plugin: it only looks.

export type Caps = {
  /** Running inside the Bharose Android app (Capacitor), not a browser. */
  androidApp: boolean;
  /** Native plugins the app exposes (Capacitor.isPluginAvailable). Empty in a browser. */
  plugins: readonly string[];
  webShare: boolean;
  notifications: boolean;
  speechOut: boolean;
  speechIn: boolean;
  camera: boolean;
  online: boolean;
};

type CapacitorLike = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  isPluginAvailable?: (name: string) => boolean;
};

/** Plugins a Bharose app may ship; checked by name only. */
export const KNOWN_PLUGINS = [
  "Camera",
  "SpeechRecognition",
  "TextRecognition",
  "BarcodeScanner",
  "Share",
  "LocalNotifications",
  "PushNotifications",
  "Filesystem",
] as const;

export function detectCaps(w: (Window & typeof globalThis) | undefined = typeof window === "undefined" ? undefined : window): Caps {
  if (!w) {
    return { androidApp: false, plugins: [], webShare: false, notifications: false, speechOut: false, speechIn: false, camera: false, online: true };
  }
  const cap = (w as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  const androidApp = !!cap?.isNativePlatform?.() && cap?.getPlatform?.() === "android";
  const plugins = androidApp && cap?.isPluginAvailable ? KNOWN_PLUGINS.filter((p) => cap.isPluginAvailable!(p)) : [];
  const nav = w.navigator as Navigator | undefined;
  const anyW = w as unknown as Record<string, unknown>;
  return {
    androidApp,
    plugins,
    webShare: typeof nav?.share === "function",
    notifications: "Notification" in w,
    speechOut: "speechSynthesis" in w,
    speechIn: "SpeechRecognition" in anyW || "webkitSpeechRecognition" in anyW,
    camera: typeof nav?.mediaDevices?.getUserMedia === "function",
    online: nav?.onLine !== false,
  };
}

export type Engine<Id extends string = string> = {
  id: Id;
  /** Can this engine run here right now? */
  available: (caps: Caps) => boolean;
  /** Needs the network (cloud AI, server). Skipped when offline. */
  needsNetwork?: boolean;
};

/**
 * Pick the first engine, in the order given (the task's measured preference), that is available here. The last engine
 * should be the plain web one that always works; if none is available the last one is returned anyway.
 */
export function pickEngine<Id extends string>(engines: readonly Engine<Id>[], caps: Caps): Id {
  if (engines.length === 0) throw new Error("pickEngine: no engines");
  for (const e of engines) {
    if (e.needsNetwork && !caps.online) continue;
    if (e.available(caps)) return e.id;
  }
  return engines[engines.length - 1]!.id;
}

/** Example in use: sharing a job. Phone share sheet when there is one, else a WhatsApp link (always works). */
export const SHARE_ENGINES: readonly Engine<"native-share" | "web-share" | "whatsapp-link">[] = [
  { id: "native-share", available: (c) => c.androidApp && c.plugins.includes("Share") },
  { id: "web-share", available: (c) => c.webShare },
  { id: "whatsapp-link", available: () => true },
];
