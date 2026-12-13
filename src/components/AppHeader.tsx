import { Link } from "@tanstack/react-router";
import { Volume2, VolumeX, IdCard } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { t } from "@/lib/i18n";

export function AppHeader({ pageKey }: { pageKey: string }) {
  const { lang, toggleLang, speaking, toggleSpeakPage, member } = useApp();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 py-2.5">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <img
            src="/icon-192.png"
            alt="Bharose Jobs"
            className="size-11 shrink-0 rounded-xl border border-border object-cover"
          />
          <div className="min-w-0 leading-tight">
            <span className="block truncate font-display text-base font-extrabold text-foreground sm:text-lg">
              Bharose Jobs
            </span>
            <span className="block truncate text-xs font-semibold text-primary">
              {lang === "te" ? "ఆరోగ్యం · కరీంనగర్" : "Health · Karimnagar"}
            </span>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleSpeakPage(pageKey)}
            aria-label={speaking ? t("stopHelp", lang) : t("listenHelp", lang)}
            className={`flex h-12 items-center gap-1.5 rounded-xl border-2 px-3 text-sm font-bold transition-colors ${
              speaking
                ? "border-destructive bg-destructive text-destructive-foreground"
                : "border-seeker-border bg-seeker-soft text-seeker"
            }`}
          >
            {speaking ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
            <span className="hidden xs:inline sm:inline">
              {speaking ? t("stopHelp", lang) : t("listenHelp", lang)}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label="Toggle Telugu and English"
            className="flex h-12 items-center rounded-xl border-2 border-border bg-background px-3 text-sm font-extrabold text-foreground hover:border-primary"
          >
            {lang === "te" ? "EN" : "తెలుగు"}
          </button>

          {member && (
            <Link
              to="/welcome"
              aria-label={t("myCard", lang)}
              className="flex h-12 items-center gap-1 rounded-xl border-2 border-book-border bg-book-paper px-2.5 text-xs font-extrabold text-foreground"
            >
              <IdCard className="size-4 text-primary" />
              <span>{member.memberCode}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
