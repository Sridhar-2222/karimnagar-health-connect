import { Link } from "@tanstack/react-router";
import { tr } from "@/lib/i18n";
import type { Lang } from "@/lib/domain";
import { HEALTH_CIRCLES, circleLabel } from "@/lib/health-circles";
import { BRAND } from "@/lib/sectors";

// Owner-finalized Health screen (13 Dec 2026): teal banner, 15 pale-mint emoji circles in three
// columns, then the main actions. Labels never break mid-word.
const LABEL =
  "block text-center font-extrabold leading-tight text-foreground [overflow-wrap:normal] [word-break:normal] hyphens-none text-[clamp(0.78rem,3.7vw,1rem)]";

export function HealthCircles({ lang }: { lang: Lang }) {
  return (
    <section
      className="surface-card space-y-6 rounded-3xl p-4 sm:p-5"
      aria-labelledby="health-circles-title"
    >
      <div className="rounded-2xl bg-gradient-to-b from-[#3f8f85] to-[#08685E] px-4 py-5 text-center text-white">
        <h2 id="health-circles-title" className="font-display text-3xl font-extrabold">
          {lang === "te" ? BRAND.te : lang === "hi" ? BRAND.hi : BRAND.en}
        </h2>
        <p className="mt-1 text-lg font-semibold">
          {tr(lang, "ఆరోగ్య ఉద్యోగాల కనెక్ట్", "Health Job Connect")}
        </p>
      </div>

      <ul className="grid grid-cols-3 gap-x-2 gap-y-6">
        {HEALTH_CIRCLES.map((circle) => (
          <li key={circle.id}>
            <Link
              to="/jobs"
              search={{ group: circle.id }}
              className="flex flex-col items-center gap-2 rounded-2xl p-1 active:scale-[0.97]"
            >
              <span
                className="flex size-[clamp(4.25rem,21vw,5.5rem)] items-center justify-center rounded-full bg-[#DDF0EA] text-[clamp(2rem,10vw,2.75rem)]"
                aria-hidden="true"
              >
                {circle.emoji}
              </span>
              <span className={LABEL}>{circleLabel(circle, lang)}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-2 gap-x-2 border-t border-border pt-5">
        <Link
          to="/jobs"
          className="flex flex-col items-center gap-2 rounded-2xl p-1 active:scale-[0.97]"
        >
          <span className="text-[clamp(2rem,10vw,2.75rem)]" aria-hidden="true">
            🔍
          </span>
          <span className={LABEL}>{tr(lang, "ఉద్యోగాలు వెతకండి", "Find Jobs")}</span>
        </Link>
        <Link
          to="/urgent"
          className="flex flex-col items-center gap-2 rounded-2xl p-1 active:scale-[0.97]"
        >
          <span className="text-[clamp(2rem,10vw,2.75rem)]" aria-hidden="true">
            ⚡
          </span>
          <span className={LABEL}>{tr(lang, "అర్జెంట్ షిఫ్టులు", "Urgent Shifts")}</span>
        </Link>
      </div>
    </section>
  );
}
