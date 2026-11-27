import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bell, CheckCircle2, Share2, ShieldCheck } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { WhatsAppProofBadge } from "@/components/WhatsAppProofBadge";
import { useApp } from "@/lib/app-context";
import { getJobRole, getRoleLabel, isProfileComplete } from "@/lib/domain";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/welcome")({
  head: () => ({
    meta: [
      { title: "Your Opening Page — BharoSearch Health Jobs" },
      { name: "description", content: "Your BharoSearch Health Jobs member code and WhatsApp invite link." },
      { property: "og:title", content: "Your Opening Page — BharoSearch Health Jobs" },
      { property: "og:description", content: "Your Karimnagar healthcare jobs member page." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WelcomePage,
});

function WelcomePage() {
  const { lang, member, loadingSession, pushEnabled, enablePushAlerts } = useApp();

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const shareMsg =
    lang === "te"
      ? `🏥 భరోసెర్చ్ హెల్త్ జాబ్స్ (కరీంనగర్ జిల్లా) — ఆసుపత్రి, క్లినిక్, ఫార్మసీ ఉద్యోగాలు మరియు సిబ్బంది కోసం ఉచితంగా చేరండి: ${origin}`
      : `🏥 BharoSearch Health Jobs (Karimnagar District) — Free healthcare jobs for hospitals, clinics, pharmacies & staff: ${origin}`;
  const waShareUrl = `https://wa.me/?text=${encodeURIComponent(shareMsg)}`;

  if (loadingSession && !member) {
    return (
      <>
        <AppHeader pageKey="welcome" />
        <main className="mx-auto max-w-xl px-4 py-12 text-center text-lg font-bold text-muted-foreground">
          {lang === "te" ? "లోడ్ అవుతోంది..." : "Loading..."}
        </main>
      </>
    );
  }

  if (!member || !isProfileComplete(member)) {
    return (
      <>
        <AppHeader pageKey="welcome" />
        <main className="mx-auto max-w-xl space-y-4 px-4 py-12 text-center">
          <p className="text-xl font-extrabold text-foreground">
            {lang === "te" ? "ముందుగా వాట్సాప్‌తో లాగిన్ చేయండి" : "Please log in with WhatsApp first"}
          </p>
          <Link
            to="/join"
            className="tap-target inline-flex items-center justify-center rounded-2xl bg-primary px-8 text-lg font-extrabold text-primary-foreground"
          >
            {t("joinSubmit", lang)}
          </Link>
        </main>
      </>
    );
  }

  const isEmployer = member.role === "employer";
  const titleText = isEmployer
    ? lang === "te"
      ? "🏥 ఆసుపత్రి / క్లినిక్ / ఫార్మసీ"
      : "🏥 Employer (Hospital / Clinic / Pharmacy)"
    : member.titles.map((id) => `${getJobRole(id).icon} ${getRoleLabel(id, lang)}`).join(" · ");

  const neededItems = isEmployer
    ? lang === "te"
      ? [
          "మీ ఖాళీ ఉద్యోగాన్ని పోస్ట్ చేయండి",
          "అజ్ఞాత దరఖాస్తుదారుని షార్ట్‌లిస్ట్ చేసిన తర్వాత ఫోన్ లేదా వాట్సాప్ చేయండి",
          "ఉచిత అలర్ట్‌లు ఆన్ చేయండి (కొత్త దరఖాస్తు వచ్చిన వెంటనే తెలుస్తుంది)",
        ]
      : [
          "Post your open job with salary and shift",
          "Shortlist an anonymous applicant to unlock Call and WhatsApp for both sides",
          "Turn on free alerts for instant new-applicant notifications",
        ]
    : lang === "te"
      ? [
          "కరీంనగర్ ఆసుపత్రి ఉద్యోగాలు చూసి 🙋 దరఖాస్తు నొక్కండి",
          "“నేను ఇప్పుడు సిద్ధంగా ఉన్నాను” ఆన్‌లో ఉంచండి",
          "కొత్త ఉద్యోగం రాగానే తెలియడానికి అలర్ట్‌లు ఆన్ చేయండి",
        ]
      : [
          "Browse Karimnagar jobs and tap 🙋 Apply",
          "Keep “I am available” on so employers can send an anonymous Interested request",
          "Turn on free alerts for matching new jobs near you",
        ];

  return (
    <>
      <AppHeader pageKey="welcome" />
      <main className="mx-auto max-w-xl space-y-5 px-4 py-6">
        <article className="book-page-card relative overflow-hidden rounded-3xl p-6 sm:p-8">
          <div className="mb-5 flex items-center justify-between border-b-2 border-dashed border-book-border pb-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                {t("openingFrom", lang)}
              </p>
              <h1 className="font-display text-xl font-extrabold text-primary">
                BharoSearch Health Jobs
              </h1>
              <p className="text-xs font-semibold text-muted-foreground">{t("districtTag", lang)}</p>
            </div>
            <div className="shrink-0 rounded-2xl border-2 border-primary bg-seeker-soft px-3.5 py-2 text-center">
              <span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                {t("memberCode", lang)}
              </span>
              <span className="whitespace-nowrap font-display text-xl font-extrabold tracking-wide text-primary sm:text-2xl">
                {member.memberCode}
              </span>
            </div>
          </div>

          <dl className="space-y-4">
            <div>
              <dt className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                {t("openingTo", lang)}
              </dt>
              <dd className="text-2xl font-extrabold text-foreground">{member.name}</dd>
              <dd className="mt-1 text-base font-bold text-primary">{titleText}</dd>
              <dd className="text-sm font-semibold text-muted-foreground">📍 {member.place}</dd>
              <dd className="mt-2"><WhatsAppProofBadge member={member} lang={lang} /></dd>
              {member.customTitle && <dd className="text-sm font-bold text-foreground">{member.customTitle}</dd>}
            </div>

            <div className="rounded-2xl border border-book-border bg-card p-4">
              <dd className="flex items-center gap-2 text-lg font-extrabold text-primary">
                <ShieldCheck className="size-6 shrink-0" />
                <span>{lang === "te" ? "WhatsApp ద్వారా లాగిన్ అయింది" : "Logged in with WhatsApp"}</span>
              </dd>
              <p className="mt-1.5 text-sm font-bold text-muted-foreground">{t("noPasswordNote", lang)}</p>
            </div>

            <div className="space-y-2 pt-1">
              <dt className="text-sm font-extrabold text-foreground">{t("whatsNeeded", lang)}</dt>
              <dd>
                <ul className="space-y-2">
                  {neededItems.map((line) => (
                    <li key={line} className="flex items-start gap-2.5 text-sm font-semibold text-foreground">
                      <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          </dl>

          <div className="mt-6 space-y-3 border-t-2 border-dashed border-book-border pt-5">
            <Link
              to={isEmployer ? "/employer" : "/jobs"}
              className={`tap-target flex w-full items-center justify-center gap-2 rounded-2xl px-6 text-xl font-extrabold ${
                isEmployer
                  ? "bg-employer text-employer-foreground"
                  : "bg-seeker text-seeker-foreground"
              }`}
            >
              <span>{t("continueBtn", lang)}</span>
              <ArrowRight className="size-6" />
            </Link>

            <button
              type="button"
              onClick={() => void enablePushAlerts()}
              className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-seeker-border bg-seeker-soft px-4 text-base font-extrabold text-seeker"
            >
              <Bell className="size-5" />
              <span>{pushEnabled ? t("alertsOn", lang) : t("enableAlerts", lang)}</span>
            </button>

            <a
              href={waShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-whatsapp px-4 text-base font-extrabold text-whatsapp-foreground"
            >
              <Share2 className="size-5" />
              <span>{t("shareWhatsapp", lang)}</span>
            </a>
          </div>
        </article>
      </main>
    </>
  );
}