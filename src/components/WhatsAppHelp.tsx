import type { Lang } from "@/lib/domain";
import { tr } from "@/lib/i18n";
import { BOT_NUMBER_DISPLAY, BOT_WORDS, waLink } from "@/lib/bot-contact";

/** A small "Help on WhatsApp" chip with the official bot number. Opens a chat with a word the bot already answers. */
export function WhatsAppHelp({
  lang,
  word = "seeker",
}: {
  lang: Lang;
  word?: keyof typeof BOT_WORDS;
}) {
  return (
    <a
      href={waLink(BOT_WORDS[word])}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-h-14 items-center gap-3 rounded-2xl border-2 border-whatsapp/40 bg-card px-4 py-2 active:scale-[0.99]"
    >
      <span className="text-2xl" aria-hidden="true">
        💬
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold text-foreground">
          {tr(lang, "సహాయం కావాలా? వాట్సాప్‌లో అడగండి", "Need help? Ask on WhatsApp")}
        </span>
        <span className="block text-xs font-bold text-muted-foreground">
          Bharose AI · {BOT_NUMBER_DISPLAY}
        </span>
      </span>
    </a>
  );
}
