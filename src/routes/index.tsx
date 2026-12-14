import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { WhatsAppProofBadge } from "@/components/WhatsAppProofBadge";
import { useApp } from "@/lib/app-context";
import { isProfileComplete } from "@/lib/domain";
import { HealthCircles } from "@/components/HealthCircles";
import { MarketingBox, ServicesBox } from "@/components/MoreJobsBoxes";
import { BOT_WORDS, waLink } from "@/lib/bot-contact";
import { t, tr } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bharose Health Jobs — Healthcare Jobs" },
      {
        name: "description",
        content: "Healthcare job board for nurses, pharmacists, OT assistants, doctors, clinics and pharmacies.",
      },
      { property: "og:title", content: "Bharose Health Jobs" },
      {
        property: "og:description",
        content: "Healthcare job board for hospitals, clinics, pharmacies and staff.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { lang, member } = useApp();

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
          <a href={waLink(BOT_WORDS.seeker)} target="_blank" rel="noopener noreferrer">📲 వాట్సాప్‌లో అప్లై చేయండి / Apply on WhatsApp</a>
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
                {tr(lang, "ఉద్యోగం కావాలి", "I want a job")}
              </h2>
              <p className="text-sm font-bold text-seeker">
                {lang === "en" ? "ఉద్యోగం కావాలి" : "I want a job"}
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
                {tr(lang, "సిబ్బంది కావాలి", "I need staff")}
              </h2>
              <p className="text-sm font-bold text-employer">
                {lang === "en" ? "సిబ్బంది కావాలి" : "I need staff"}
              </p>
              <p className="text-xs font-medium text-muted-foreground">{t("needStaffSub", lang)}</p>
            </div>
          </Link>

          {/* D1 (feature register): the Urgent tile was a second entry to /urgent; the circles block keeps it. */}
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
            {/* D2, D3: the Jobs / Employer hub and My card buttons were second entries (tiles above, header code button). */}
          </section>
        )}

        <HealthCircles lang={lang} />
        <ServicesBox lang={lang} />
        <MarketingBox lang={lang} />
      </main>
    </>
  );
}
