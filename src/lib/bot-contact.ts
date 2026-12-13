// Supervisor #7676091266 (13 Dec 2026): one place for the official WhatsApp bot number.
// Verified the same day: Meta business "Rx Fingertip", phone_number_id 1306304762575933, status linked/registered;
// the live bot inbox receives on that id; the main Rx app's launch-flags.ts WHATSAPP_BOT_NUMBER has the same number.
export const BOT_NUMBER = "917842449808";
export const BOT_NUMBER_DISPLAY = "+91 78424 49808";

/** Only words the live bot (v130) already answers. Do not add a word here before the bot handles it. */
export const BOT_WORDS = {
  /** Seeker help: job card in chat (bot hjres.ts START). */
  seeker: "HEALTH JOBS",
  /** Resume in chat (same bot handler). */
  resume: "RESUME",
  /** Employer / general help: the bot's main menu. No health-specific employer word exists yet. */
  general: "Hi",
} as const;

export const waLink = (text: string) =>
  `https://wa.me/${BOT_NUMBER}?text=${encodeURIComponent(text)}`;
/** The one-time login message; the code comes from the server (10 letters/digits, 15 minutes, single use). */
export const loginLink = (code: string) => waLink(`JOBS LOGIN ${code}`);
