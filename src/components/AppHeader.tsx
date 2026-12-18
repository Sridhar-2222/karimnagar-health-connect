import { Link } from "@tanstack/react-router";
import { Volume2, VolumeX, IdCard } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { LANGS, type Lang } from "@/lib/domain";
import { t, tr } from "@/lib/i18n";
import { BRAND } from "@/lib/sectors";

export function AppHeader({ pageKey }: { pageKey: string }) {
  const { lang, setLang, speaking, toggleSpeakPage, member } = useApp();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-1.5 px-2.5 py-2">
        <Link to="/" className="flex min-w-0 flex-1 items-center gap-2">
          <img
            src="/icon-192.png"
            alt={tr(lang, BRAND.te, BRAND.en)}
            className="size-9 shrink-0 rounded-lg border border-border object-cover"
          />
          <div className="min-w-0 leading-tight">
            <span className="block truncate font-display text-sm font-extrabold text-foreground sm:text-lg">
              {lang === "hi" ? BRAND.hi : BRAND.en}
            </span>
            <span className="hidden truncate text-xs font-semibold text-primary sm:block">
              {tr(lang, "ఆసుపత్రి · క్లినిక్ · ఫార్మసీ", "Hospital · Clinic · Pharmacy")}
            </span>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleSpeakPage(pageKey)}
            aria-label={speaking ? t("stopHelp", lang) : t("listenHelp", lang)}
            className={`flex h-10 items-center gap-1.5 rounded-xl border-2 px-2 text-sm font-bold transition-colors ${
              speaking
                ? "border-destructive bg-destructive text-destructive-foreground"
                : "border-seeker-border bg-seeker-soft text-seeker"
            }`}
          >
            {speaking ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
            <span className="hidden sm:inline">
              {speaking ? t("stopHelp", lang) : t("listenHelp", lang)}
            </span>
          </button>

          <label className="relative flex h-10 items-center rounded-xl border-2 border-border bg-background px-1 text-sm font-extrabold text-foreground focus-within:border-primary">
            <span className="sr-only">Language / భాష / भाषा</span>
            <select
              value={lang}
              onChange={(event) => setLang(event.target.value as Lang)}
              aria-label="Language / భాష / भाषा"
              className="h-full appearance-none bg-transparent px-1 text-sm font-extrabold text-foreground focus:outline-none"
            >
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>

          {member && (
            <Link
              to="/welcome"
              aria-label={t("myCard", lang)}
              className="flex h-10 items-center gap-1 rounded-xl border-2 border-book-border bg-book-paper px-2 text-xs font-extrabold text-foreground"
            >
              <IdCard className="size-4 text-primary" />
              <span className="hidden sm:inline">{member.memberCode}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
