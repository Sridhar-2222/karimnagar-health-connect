import { LANGS } from "@/lib/domain";
import * as React from "react";
import { Mic, MicOff } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/app-context";
import { t, tr } from "@/lib/i18n";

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

interface VoiceInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "text" | "tel" | "number";
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  digitsOnly?: boolean;
  maxLength?: number;
  required?: boolean;
  ariaLabel?: string;
}

export function VoiceInput({
  id,
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
  digitsOnly = false,
  maxLength,
  required,
  ariaLabel,
}: VoiceInputProps) {
  const { lang } = useApp();
  const [listening, setListening] = React.useState(false);
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);

  React.useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) {
      toast.info(
        tr(lang, "ఈ బ్రౌజర్‌లో వాయిస్ టైపింగ్ అందుబాటులో లేదు. దయచేసి టైప్ చేయండి.", "Voice input is not supported in this browser. Please type."),
      );
      return;
    }
    const rec = new Ctor();
    rec.lang = LANGS.find((l) => l.code === lang)?.speech ?? "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim() ?? "";
      if (!transcript) return;
      const next = digitsOnly ? transcript.replace(/\D/g, "") : transcript;
      onChange(maxLength ? next.slice(0, maxLength) : next);
    };
    rec.onerror = () => {
      setListening(false);
      toast.error(tr(lang, "మళ్ళీ మైక్ నొక్కి మాట్లాడండి", "Could not hear clearly. Try again."));
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <div className="flex items-stretch gap-2">
      <input
        id={id}
        type={type}
        inputMode={inputMode ?? (digitsOnly ? "numeric" : undefined)}
        value={value}
        maxLength={maxLength}
        required={required}
        aria-label={ariaLabel}
        placeholder={listening ? t("listening", lang) : placeholder}
        onChange={(e) => {
          const raw = digitsOnly ? e.target.value.replace(/\D/g, "") : e.target.value;
          onChange(maxLength ? raw.slice(0, maxLength) : raw);
        }}
        className="tap-target w-full rounded-xl border-2 border-input bg-card px-4 text-lg font-medium text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none"
      />
      <button
        type="button"
        onClick={toggleMic}
        aria-label={t("speakHint", lang)}
        title={t("speakHint", lang)}
        className={`tap-target flex w-14 shrink-0 items-center justify-center rounded-xl border-2 transition-colors ${
          listening
            ? "animate-mic-pulse border-destructive bg-destructive text-destructive-foreground"
            : "border-seeker-border bg-seeker-soft text-seeker hover:bg-primary hover:text-primary-foreground"
        }`}
      >
        {listening ? <MicOff className="size-6" /> : <Mic className="size-6" />}
      </button>
    </div>
  );
}
