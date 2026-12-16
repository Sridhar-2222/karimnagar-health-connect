// Keeps the WhatsApp login code across a page reload.
// On a phone, coming back from WhatsApp often reloads the page. Without this,
// the page would make a new code and the code already sent would never match.

export type PendingLogin = { code: string; expiresAt: string };

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const KEY = "hj.pendingLogin.v1";
const CODE_PATTERN = /^[A-Z0-9]{10}$/;
const MIN_TIME_LEFT_MS = 10_000;

function browserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readPendingLogin(
  role: string,
  now: number = Date.now(),
  storage: StorageLike | null = browserStorage(),
): PendingLogin | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<PendingLogin & { role: string }>;
    if (saved.role !== role) return null;
    if (typeof saved.code !== "string" || !CODE_PATTERN.test(saved.code)) return null;
    if (typeof saved.expiresAt !== "string") return null;
    const expires = new Date(saved.expiresAt).getTime();
    if (!Number.isFinite(expires) || expires - now < MIN_TIME_LEFT_MS) return null;
    return { code: saved.code, expiresAt: saved.expiresAt };
  } catch {
    return null;
  }
}

export function savePendingLogin(
  role: string,
  login: PendingLogin,
  storage: StorageLike | null = browserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(KEY, JSON.stringify({ role, code: login.code, expiresAt: login.expiresAt }));
  } catch {
    // Storage full or blocked: the login still works without a reload.
  }
}

export function clearPendingLogin(storage: StorageLike | null = browserStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
