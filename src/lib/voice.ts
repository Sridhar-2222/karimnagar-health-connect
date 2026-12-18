// Free browser voice typing. Owner, 19 Dec 2026: "the mike starting and going off, it should stay
// as long as one uses." So it keeps listening (restarting when the browser stops it) until stop().
interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean } & ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

export function voiceSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
}

/** Starts listening. onText gets everything heard so far (added to startText). Returns stop(). */
export function startListening(opts: {
  lang: string;
  startText?: string;
  onText: (text: string) => void;
  onStop: () => void;
}): () => void {
  const w = window as unknown as {
    SpeechRecognition?: new () => RecognitionLike;
    webkitSpeechRecognition?: new () => RecognitionLike;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) {
    opts.onStop();
    return () => {};
  }
  let wanted = true;
  let heard = opts.startText?.trim() ?? "";
  let rec: RecognitionLike | null = null;

  const begin = () => {
    rec = new Ctor();
    rec.lang = opts.lang;
    rec.continuous = true;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        const said = r?.[0]?.transcript?.trim();
        if (r?.isFinal && said) heard = heard ? `${heard} ${said}` : said;
      }
      opts.onText(heard);
    };
    rec.onerror = (ev) => {
      // Mic permission refused: stop for good. Silence or network blips: onend restarts.
      if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed") wanted = false;
    };
    rec.onend = () => {
      if (wanted) {
        try {
          begin();
          return;
        } catch {
          wanted = false;
        }
      }
      opts.onStop();
    };
    rec.start();
  };

  try {
    begin();
  } catch {
    wanted = false;
    opts.onStop();
  }
  return () => {
    wanted = false;
    rec?.stop();
  };
}
