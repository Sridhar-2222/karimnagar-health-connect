// One-tap sign-in links from the WhatsApp bot: ?wl=<24-character secret> (see claimWhatsAppLink).
export const ONE_TAP_PARAM = "wl";
const ONE_TAP_RE = /^[A-Z2-9]{24}$/;

/** The secret in a page address, or null. Letters are read in capitals (a phone may change case). */
export function readOneTap(search: string): string | null {
  const raw = new URLSearchParams(search).get(ONE_TAP_PARAM);
  const code = raw ? raw.trim().toUpperCase() : "";
  return ONE_TAP_RE.test(code) ? code : null;
}

/** The same address without the secret, so it is not kept in history, bookmarks or a shared link. */
export function withoutOneTap(href: string): string {
  const url = new URL(href);
  url.searchParams.delete(ONE_TAP_PARAM);
  return url.pathname + (url.search === "?" ? "" : url.search) + url.hash;
}
