import { LANGS, isLang, type Lang } from "./domain";
import { HI } from "./i18n-hi";

const DEVICE_KEY_STORAGE = "bharosearch_device_key_v1";
const LANG_STORAGE = "bharosearch_lang_v1";
const DEMO_STORAGE = "bharosearch_demo_mode_v1";

export function getOrCreateDeviceKey(): string {
  if (typeof window === "undefined") return "";
  const existing = window.localStorage.getItem(DEVICE_KEY_STORAGE);
  if (existing && /^[0-9a-f]{64}$/i.test(existing)) return existing;
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  window.localStorage.setItem(DEVICE_KEY_STORAGE, hex);
  return hex;
}

export function readStoredLang(): Lang {
  if (typeof window === "undefined") return "te";
  const stored = window.localStorage.getItem(LANG_STORAGE);
  return isLang(stored) ? stored : "te";
}

export function saveStoredLang(lang: Lang): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LANG_STORAGE, lang);
}

export function readStoredDemo(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(DEMO_STORAGE) === "1";
}

export function saveStoredDemo(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_STORAGE, enabled ? "1" : "0");
}

export function stopSpeaking(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
}

export function speakAloud(textTe: string, textEn: string, lang: Lang, onEnd: () => void): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const voices = window.speechSynthesis.getVoices();
  const englishVoice =
    voices.find((v) => v.lang.toLowerCase() === "en-in") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en"));
  const own =
    lang === "te" ? textTe : lang === "hi" ? HI[textEn] : undefined;
  const ownVoice = voices.find((v) => v.lang.toLowerCase().startsWith(lang));
  // Speak in the chosen language when the phone has that voice (or has not listed voices yet); otherwise English.
  const useOwn = lang !== "en" && own != null && (ownVoice != null || voices.length === 0);
  const utterance = new SpeechSynthesisUtterance(useOwn ? own : textEn);
  utterance.lang = useOwn ? (LANGS.find((l) => l.code === lang)?.speech ?? "en-IN") : "en-IN";
  if (useOwn && ownVoice) utterance.voice = ownVoice;
  else if (!useOwn && englishVoice) utterance.voice = englishVoice;
  utterance.rate = 0.92;
  utterance.onend = onEnd;
  utterance.onerror = onEnd;
  window.speechSynthesis.speak(utterance);
  return true;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const buf = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buf);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export async function subscribeBrowserPush(vapidPublicKey: string): Promise<{
  endpoint: string;
  p256dh: string;
  auth: string;
}> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Push notifications are not supported on this browser.");
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was not granted.");
  }
  const registration = await navigator.serviceWorker.register("/push-sw.js", { scope: "/push/" });
  await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    }));
  const json = subscription.toJSON();
  const p256dh = json.keys?.["p256dh"];
  const auth = json.keys?.["auth"];
  if (!json.endpoint || !p256dh || !auth) {
    throw new Error("Could not read browser push keys.");
  }
  return { endpoint: json.endpoint, p256dh, auth };
}