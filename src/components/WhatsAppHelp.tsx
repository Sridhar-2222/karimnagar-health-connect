import * as React from "react";
import { Mic, MicOff, Send } from "lucide-react";
import { toast } from "sonner";
import type { Lang } from "@/lib/domain";
import { LANGS } from "@/lib/domain";
import { tr } from "@/lib/i18n";
import { useApp } from "@/lib/app-context";
import { BOT_WORDS, waLink } from "@/lib/bot-contact";

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

/**
 * Floating white "ask" pill at the bottom of the page (locked PharmaTech design, 18 Dec 2026).
 * Type or speak (free browser voice), then send: it opens the WhatsApp bot with the words.
 * Empty send opens the bot with a word it already answers. It never signs anyone in by itself.
 */
export function WhatsAppHelp({
  lang,
  word = "seeker",
}: {
  lang: Lang;
  word?: keyof typeof BOT_WORDS;
}) {
  const { isPreview } = useApp();
  const [text, setText] = React.useState("");
  const [listening, setListening] = React.useState(false);
  const recRef = React.useRef<SpeechRecognitionLike | null>(null);

  React.useEffect(() => () => recRef.current?.stop(), []);

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) {
      toast.info(tr(lang, "ఈ బ్రౌజర్‌లో వాయిస్ లేదు. టైప్ చేయండి.", "Voice is not available in this browser. Please type."));
      return;
    }
    const rec = new Ctor();
    rec.lang = LANGS.find((l) => l.code === lang)?.speech ?? "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const said = event.results[0]?.[0]?.transcript?.trim() ?? "";
      if (said) setText(said);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const href = waLink(text.trim() || BOT_WORDS[word]);

  return (
    <div
      className={`fixed inset-x-0 z-30 px-3 safe-bottom-bar ${isPreview ? "bottom-12" : "bottom-0"}`}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          window.open(href, "_blank", "noopener,noreferrer");
        }}
        className="glass-search-pill mx-auto flex max-w-2xl items-center gap-1.5 py-1.5 pl-4 pr-1.5"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            listening
              ? tr(lang, "వింటున్నాను...", "Listening...")
              : tr(lang, "వాట్సాప్ బాట్‌ను అడగండి...", "Ask the WhatsApp bot...")
          }
          aria-label={tr(lang, "వాట్సాప్ బాట్‌ను అడగండి", "Ask the WhatsApp bot")}
          className="min-w-0 flex-1 bg-transparent text-base font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <button
          type="button"
          onClick={toggleMic}
          aria-label={tr(lang, "మైక్ నొక్కి మాట్లాడండి", "Tap the mic and speak")}
          className={`flex size-11 shrink-0 items-center justify-center rounded-full ${
            listening
              ? "animate-mic-pulse bg-destructive text-destructive-foreground"
              : "bg-seeker-soft text-seeker"
          }`}
        >
          {listening ? <MicOff className="size-5" /> : <Mic className="size-5" />}
        </button>
        <button
          type="submit"
          aria-label={tr(lang, "వాట్సాప్‌లో పంపండి", "Send on WhatsApp")}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-whatsapp text-whatsapp-foreground"
        >
          <Send className="size-5" />
        </button>
      </form>
    </div>
  );
}
