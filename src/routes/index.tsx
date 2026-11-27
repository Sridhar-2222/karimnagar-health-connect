import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { WhatsAppProofBadge } from "@/components/WhatsAppProofBadge";
import { useApp } from "@/lib/app-context";
import { JOB_ROLES, isProfileComplete } from "@/lib/domain";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BharoSearch Health Jobs — Karimnagar Healthcare Jobs" },
      {
        name: "description",
        content: "Karimnagar district healthcare job board for nurses, pharmacists, OT assistants, doctors, clinics and pharmacies.",
      },
      { property: "og:title", content: "BharoSearch Health Jobs — Karimnagar" },
      {
        property: "og:description",
        content: "Karimnagar district healthcare job board for hospitals, clinics, pharmacies and staff.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { lang, member } = useApp();
  const [showAllRoles, setShowAllRoles] = React.useState(false);

  const featuredRoles = JOB_ROLES.filter((r) => r.featured);
  const displayedRoles = showAllRoles ? JOB_ROLES : featuredRoles;

  const seekerTarget = member?.role === "seeker" && isProfileComplete(member) ? "/jobs" : "/join";
  const employerTarget = member?.role === "employer" && isProfileComplete(member) ? "/employer" : "/join";

  return (
    <>
      <AppHeader pageKey="home" />
      <main className="mx-auto max-w-2xl space-y-7 px-4 py-6">
        <section className="space-y-1.5 text-center">
          <p className="text-sm font-bold text-primary">{t("districtTag", lang)}</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            {t("homeHeadline", lang)}
          </h1>
        </section>

        <Button asChild className="tap-target h-auto min-h-16 w-full whitespace-normal rounded-2xl bg-whatsapp px-5 py-4 text-center text-lg font-extrabold text-whatsapp-foreground hover:bg-whatsapp/90">
          <a href="https://wa.me/917842449808?text=HEALTH%20JOBS" target="_blank" rel="noopener noreferrer">📲 వాట్సాప్‌లో అప్లై చేయండి / Apply on WhatsApp</a>
        </Button>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-label="Main actions">
          <Link
            to={seekerTarget}
            search={seekerTarget === "/join" ? { role: "seeker" } : {}}
            className="tile-seeker group flex min-h-40 flex-col justify-between rounded-3xl p-6 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between">
              <span className="text-5xl" aria-hidden="true">👩‍⚕️</span>
              <span className="flex size-11 items-center justify-center rounded-full bg-seeker text-seeker-foreground">
                <ArrowRight className="size-6" />
              </span>
            </div>
            <div className="mt-4 space-y-1">
              <h2 className="text-2xl font-extrabold leading-snug text-foreground">
                {lang === "te" ? "ఉద్యోగం కావాలి" : "I want a job"}
              </h2>
              <p className="text-sm font-bold text-seeker">
                {lang === "te" ? "I want a job" : "ఉద్యోగం కావాలి"}
              </p>
              <p className="text-xs font-medium text-muted-foreground">{t("wantJobSub", lang)}</p>
            </div>
          </Link>

          <Link
            to={employerTarget}
            search={employerTarget === "/join" ? { role: "employer" } : {}}
            className="tile-employer group flex min-h-40 flex-col justify-between rounded-3xl p-6 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between">
              <span className="text-5xl" aria-hidden="true">🏥</span>
              <span className="flex size-11 items-center justify-center rounded-full bg-employer text-employer-foreground">
                <ArrowRight className="size-6" />
              </span>
            </div>
            <div className="mt-4 space-y-1">
              <h2 className="text-2xl font-extrabold leading-snug text-foreground">
                {lang === "te" ? "సిబ్బంది కావాలి" : "I need staff"}
              </h2>
              <p className="text-sm font-bold text-employer">
                {lang === "te" ? "I need staff" : "సిబ్బంది కావాలి"}
              </p>
              <p className="text-xs font-medium text-muted-foreground">{t("needStaffSub", lang)}</p>
            </div>
          </Link>

          <Link
            to="/urgent"
            className="tile-employer group flex min-h-28 items-center justify-between rounded-3xl p-5 transition-transform active:scale-[0.98] sm:col-span-2"
          >
            <div className="flex items-center gap-4">
              <span className="text-5xl" aria-hidden="true">⚡</span>
              <div>
                <h2 className="text-2xl font-extrabold text-foreground">{lang === "te" ? "ఈరోజు / అర్జెంట్ షిఫ్టులు" : "Today / Urgent shifts"}</h2>
                <p className="text-sm font-bold text-employer">{lang === "te" ? "🚨 Urgent need · 🟢 Available today" : "🚨 అర్జెంట్ సిబ్బంది · 🟢 ఈరోజు అందుబాటులో"}</p>
              </div>
            </div>
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-employer text-employer-foreground"><ArrowRight className="size-6" /></span>
          </Link>
        </section>

        {member && (
          <section className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div className="min-w-0">
              <p className="text-xs font-bold text-primary">
                {member.memberCode} · {member.place}
              </p>
              <p className="truncate text-lg font-extrabold text-foreground">{member.name}</p>
              <WhatsAppProofBadge member={member} lang={lang} />
            </div>
            <div className="flex gap-2">
              <Link
                to={member.role === "employer" ? "/employer" : "/jobs"}
                className="flex min-h-12 items-center rounded-xl bg-primary px-4 text-sm font-extrabold text-primary-foreground"
              >
                {member.role === "employer" ? t("employerHub", lang) : t("jobs", lang)}
              </Link>
              <Link
                to="/welcome"
                className="flex min-h-12 items-center rounded-xl border-2 border-book-border bg-book-paper px-3.5 text-sm font-bold text-foreground"
              >
                {t("myCard", lang)}
              </Link>
            </div>
          </section>
        )}

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-foreground">{t("browseByRole", lang)}</h2>
            <button
              type="button"
              onClick={() => setShowAllRoles((v) => !v)}
              className="flex min-h-11 items-center gap-1 rounded-xl border border-border bg-card px-3 text-sm font-bold text-primary"
            >
              <span>{showAllRoles ? t("lessRoles", lang) : t("seeAllRoles", lang)}</span>
              {showAllRoles ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {displayedRoles.map((role) => (
              <Link
                key={role.id}
                to="/jobs"
                search={{ role: role.id }}
                className="surface-card flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl p-3.5 text-center transition-colors hover:border-primary active:scale-[0.98]"
              >
                <span className="text-3xl" aria-hidden="true">{role.icon}</span>
                <span className="text-sm font-extrabold leading-tight text-foreground">
                  {lang === "te" ? role.nameTe : role.nameEn}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}

