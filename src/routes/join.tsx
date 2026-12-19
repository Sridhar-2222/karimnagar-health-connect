import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, Minus, Plus, ShieldCheck } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { VoiceInput } from "@/components/VoiceInput";
import { PlacePicker } from "@/components/PlacePicker";
import { useApp } from "@/lib/app-context";
import { MAIN_ROLES, MARKETING_ROLES, SERVICE_ROLES, getRoleLabel, type EmployerType, type JobRoleOption, type MemberRole } from "@/lib/domain";
import { t, tr } from "@/lib/i18n";
import { registerMember } from "@/lib/bharosearch.functions";
import { ChevronDown } from "lucide-react";
import { BOT_WORDS, waLink } from "@/lib/bot-contact";
import { WhatsAppHelp } from "@/components/WhatsAppHelp";
import { HEALTH_CIRCLES, circleLabel } from "@/lib/health-circles";

export const Route = createFileRoute("/join")({
  validateSearch: (search: Record<string, unknown>): { role?: MemberRole } => {
    const role = search["role"];
    return role === "employer" || role === "seeker" ? { role } : {};
  },
  head: () => ({
    meta: [
      { title: "WhatsApp Login — Bharose Health Jobs" },
      { name: "description", content: "Verify through the Bharose WhatsApp bot — no password or typed phone number." },
      { property: "og:title", content: "WhatsApp Login — Bharose Health Jobs" },
      { property: "og:description", content: "One-tap WhatsApp verification for healthcare staff and employers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JoinPage,
});

function JoinPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { lang, deviceKey, realMember, setRealMember, demoMode } = useApp();
  const registerFn = useServerFn(registerMember);

  const [role, setRole] = React.useState<MemberRole>(search.role ?? realMember?.role ?? "seeker");
  const [name, setName] = React.useState(realMember?.name ?? "");
  const [employerType, setEmployerType] = React.useState<EmployerType>(realMember?.employerType ?? "hospital");
  const [place, setPlace] = React.useState(realMember?.place ?? "");
  const [titles, setTitles] = React.useState<string[]>(realMember?.titles ?? []);
  const [openGroup, setOpenGroup] = React.useState<string | null>(null);
  const [qualification, setQualification] = React.useState(realMember?.qualification ?? "");
  const [experienceYears, setExperienceYears] = React.useState<number>(realMember?.experienceYears ?? 0);
  const [expectedSalary, setExpectedSalary] = React.useState(realMember?.expectedSalary != null ? String(realMember.expectedSalary) : "");
  const [availableFrom, setAvailableFrom] = React.useState(realMember?.availableFrom ?? "");
  const [isAvailable, setIsAvailable] = React.useState(realMember?.isAvailable ?? true);
  const [submitting, setSubmitting] = React.useState(false);

  const verified = Boolean(realMember?.whatsappVerified);

  React.useEffect(() => {
    if (search.role && !verified) setRole(search.role);
  }, [search.role, verified]);

  React.useEffect(() => {
    if (!realMember) return;
    setRole(realMember.role);
    setName(realMember.name === "WhatsApp Member" ? "" : realMember.name);
    setEmployerType(realMember.employerType);
    setPlace(realMember.place);
    setTitles(realMember.titles);
    setQualification(realMember.qualification);
    setExperienceYears(realMember.experienceYears);
    setExpectedSalary(realMember.expectedSalary != null ? String(realMember.expectedSalary) : "");
    setAvailableFrom(realMember.availableFrom ?? "");
    setIsAvailable(realMember.isAvailable);
  }, [realMember]);

  const toggleTitle = (id: string) => {
    setTitles((previous) => (previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (demoMode) {
      toast.info(tr(lang, "నిజంగా చేరడానికి DEMO ఆఫ్ చేయండి", "Turn DEMO off to save your real profile."));
      return;
    }
    if (!verified) {
      toast.error(tr(lang, "ముందుగా వాట్సాప్ లాగిన్ పూర్తి చేయండి", "Complete WhatsApp login first."));
      return;
    }
    if (!name.trim()) {
      toast.error(tr(lang, "దయచేసి పేరు నమోదు చేయండి", "Please enter a name."));
      return;
    }
    if (!place.trim()) {
      toast.error(tr(lang, "దయచేసి ఊరు / పట్టణం ఎంచుకోండి", "Please enter your town or village."));
      return;
    }
    if (role === "seeker" && titles.length === 0) {
      toast.error(tr(lang, "కనీసం ఒక ఉద్యోగం రకం ఎంచుకోండి", "Please pick at least one job title."));
      return;
    }
    const parsedSalary = expectedSalary.trim() ? Number(expectedSalary) : null;
    if (parsedSalary !== null && (Number.isNaN(parsedSalary) || parsedSalary < 0)) {
      toast.error(tr(lang, "సరైన జీతం నమోదు చేయండి", "Enter a valid expected salary."));
      return;
    }

    setSubmitting(true);
    try {
      const saved = await registerFn({
        data: {
          deviceKey,
          role,
          name: name.trim(),
          employerType: role === "employer" ? employerType : undefined,
          place: place.trim(),
          titles: role === "seeker" ? titles : [],
          qualification: role === "seeker" ? qualification.trim() : "",
          experienceYears: role === "seeker" ? experienceYears : 0,
          expectedSalary: role === "seeker" ? parsedSalary : null,
          availableFrom: role === "seeker" && availableFrom ? availableFrom : null,
          isAvailable: role === "seeker" ? isAvailable : false,
        },
      });
      setRealMember(saved);
      // Owner, 17 Dec 2026: after the details, open the work page itself. The welcome page's share button sent people back to WhatsApp.
      await navigate({ to: saved.role === "employer" ? "/employer" : "/jobs" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save profile.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <AppHeader pageKey="join" />
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-foreground">
            {verified
              ? tr(lang, "మీ వివరాలు పూర్తి చేయండి", "Complete your profile")
              : role === "employer"
                ? t("joinTitleEmployer", lang)
                : t("joinTitleSeeker", lang)}
          </h1>
        </div>

        {!verified ? (
          // Owner, 18 Dec 2026: sign in only from the bot's link. The app has no sign-in screen of its own.
          <section className="surface-card space-y-5 rounded-3xl p-5 text-center">
            <a
              href={waLink(BOT_WORDS.seeker)}
              className="flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-3xl bg-whatsapp px-5 text-center text-2xl font-extrabold leading-tight text-whatsapp-foreground shadow-lg"
            >
              📲 వాట్సాప్‌లో తెరవండి
              <span className="ml-2 text-base">/ Open in WhatsApp</span>
            </a>
          </section>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="surface-card space-y-5 rounded-3xl p-5">
              <div className="space-y-2">
                <label htmlFor="join-name" className="block text-base font-extrabold text-foreground">
                  {role === "employer" ? t("nameLabelEmployer", lang) : t("nameLabelSeeker", lang)} *
                </label>
                <VoiceInput id="join-name" value={name} onChange={setName} required placeholder={role === "employer" ? "Sri Sai Hospital" : "Raju Goud"} />
              </div>

              {role === "employer" && (
                <div className="space-y-2">
                  <span className="block text-base font-extrabold text-foreground">{tr(lang, "సంస్థ రకం", "Organisation type")} *</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(["hospital", "clinic", "pharmacy"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setEmployerType(type)}
                        className={`min-h-14 rounded-xl border-2 px-2 text-sm font-extrabold ${
                          employerType === type ? "border-employer bg-employer text-employer-foreground" : "border-border bg-card text-foreground"
                        }`}
                      >
                        {type === "hospital" ? "🏥 ఆసుపత్రి" : type === "clinic" ? "🩺 క్లినిక్" : "💊 ఫార్మసీ"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="join-place" className="block text-base font-extrabold text-foreground">{t("placeLabel", lang)} *</label>
                <PlacePicker id="join-place" value={place} onChange={setPlace} required />
              </div>

              {role === "seeker" && (
                <>
                  <div className="space-y-2">
                    <span className="block text-base font-extrabold text-foreground">{t("titlesWantedLabel", lang)} *</span>
                    {(() => {
                      // Owner, 13 Dec: picture circles here too, like the home screen. Tap to pick, tap again to remove.
                      const chips = (roles: readonly JobRoleOption[]) => (
                        <div className="grid grid-cols-3 gap-x-2 gap-y-5">
                          {roles.map((item) => {
                            const picked = titles.includes(item.id);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                aria-pressed={picked}
                                onClick={() => toggleTitle(item.id)}
                                className="flex flex-col items-center gap-1.5 rounded-2xl p-1 active:scale-[0.97]"
                              >
                                <span
                                  className={`relative flex size-[clamp(4rem,19vw,5rem)] items-center justify-center rounded-full text-[clamp(1.9rem,9vw,2.5rem)] ${
                                    picked ? "bg-seeker-soft ring-4 ring-seeker" : "bg-[#DDF0EA]"
                                  }`}
                                  aria-hidden="true"
                                >
                                  {item.icon}
                                  {picked && (
                                    <CheckCircle2 className="absolute -right-1 -top-1 size-6 rounded-full bg-card text-seeker" />
                                  )}
                                </span>
                                <span
                                  className={`block text-center font-extrabold leading-tight [overflow-wrap:normal] [word-break:normal] hyphens-none text-[clamp(0.74rem,3.5vw,0.95rem)] ${
                                    picked ? "text-seeker" : "text-foreground"
                                  }`}
                                >
                                  {getRoleLabel(item.id, lang)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      );
                      // Owner, 13 Dec: the 15 home groups first; tap a group to open its jobs right under its row.
                      const byId = new Map(MAIN_ROLES.map((r) => [r.id, r] as const));
                      const rows = Array.from({ length: Math.ceil(HEALTH_CIRCLES.length / 3) }, (_, i) =>
                        HEALTH_CIRCLES.slice(i * 3, i * 3 + 3),
                      );
                      const groupGrid = (
                        <div className="space-y-5">
                          {rows.map((row) => {
                            const open = row.find((g) => g.id === openGroup);
                            return (
                              <React.Fragment key={row.map((g) => g.id).join("-")}>
                                <div className="grid grid-cols-3 gap-x-2">
                                  {row.map((g) => {
                                    const count = g.roles.filter((id) => titles.includes(id)).length;
                                    const isOpen = g.id === openGroup;
                                    return (
                                      <button
                                        key={g.id}
                                        type="button"
                                        aria-expanded={isOpen}
                                        onClick={() => setOpenGroup(isOpen ? null : g.id)}
                                        className="flex flex-col items-center gap-1.5 rounded-2xl p-1 active:scale-[0.97]"
                                      >
                                        <span
                                          className={`relative flex size-[clamp(4rem,19vw,5rem)] items-center justify-center rounded-full text-[clamp(1.9rem,9vw,2.5rem)] ${
                                            isOpen ? "bg-[#08685E]/15 ring-4 ring-[#08685E]" : count ? "bg-seeker-soft ring-4 ring-seeker" : "bg-[#DDF0EA]"
                                          }`}
                                          aria-hidden="true"
                                        >
                                          {g.emoji}
                                          {count > 0 && (
                                            <span className="absolute -right-1 -top-1 flex size-6 items-center justify-center rounded-full bg-seeker text-xs font-black text-seeker-foreground">
                                              {count}
                                            </span>
                                          )}
                                        </span>
                                        <span className="block text-center font-extrabold leading-tight text-foreground [overflow-wrap:normal] [word-break:normal] hyphens-none text-[clamp(0.74rem,3.5vw,0.95rem)]">
                                          {circleLabel(g, lang)}
                                        </span>
                                        <ChevronDown
                                          className={`size-4 text-primary transition-transform ${isOpen ? "rotate-180" : ""}`}
                                          aria-hidden="true"
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                                {open && (
                                  <div className="rounded-2xl border-2 border-[#08685E]/40 bg-[#F3FAF7] px-2 pb-4 pt-3">
                                    <span className="mb-3 block px-1 text-sm font-black text-primary">
                                      {circleLabel(open, lang)}
                                    </span>
                                    {chips(open.roles.map((id) => byId.get(id)).filter((r): r is JobRoleOption => Boolean(r)))}
                                  </div>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                      );
                      const extra = (title: string, roles: readonly JobRoleOption[], highlight = false) => (
                        <details className="group rounded-2xl border-2 border-border bg-card" open={roles.some((r) => titles.includes(r.id))}>
                          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-extrabold text-foreground [&::-webkit-details-marker]:hidden">
                            <span className={highlight ? "text-xl font-black uppercase tracking-wide text-primary" : undefined}>{title}</span>
                            <ChevronDown className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true" />
                          </summary>
                          <div className="px-2 pb-4 pt-1">{chips(roles)}</div>
                        </details>
                      );
                      return (
                        <>
                          {groupGrid}
                          {extra(tr(lang, "ఆసుపత్రులకు కావాల్సిన ఇతర సేవలు (ఏసీ, ఎలక్ట్రీషియన్, ప్లంబర్…)", "Other services hospitals need (AC, electrician, plumber…)"), SERVICE_ROLES)}
                          {extra(tr(lang, "మార్కెటింగ్ & రిఫరల్స్", "Marketing & Referrals"), MARKETING_ROLES, true)}
                        </>
                      );
                    })()}
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="join-qual" className="block text-base font-extrabold text-foreground">{t("qualificationLabel", lang)}</label>
                    <Chips options={["SSC", "Inter", "Degree", "ANM / GNM", "B.Sc Nursing", "D.Pharm / B.Pharm", "DMLT", "MBBS", "Other"].map((q) => [q, q])} value={qualification} onChange={setQualification} />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <span className="block text-base font-extrabold text-foreground">{t("experienceLabel", lang)}</span>
                      <div className="flex items-center gap-3">
                        <button type="button" onClick={() => setExperienceYears((value) => Math.max(0, value - 1))} aria-label="Decrease experience" className="tap-target flex w-14 items-center justify-center rounded-xl border-2 border-border bg-secondary text-foreground"><Minus className="size-6" /></button>
                        <span className="min-w-14 text-center text-2xl font-extrabold text-foreground">{experienceYears}</span>
                        <button type="button" onClick={() => setExperienceYears((value) => Math.min(45, value + 1))} aria-label="Increase experience" className="tap-target flex w-14 items-center justify-center rounded-xl border-2 border-border bg-secondary text-foreground"><Plus className="size-6" /></button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="join-salary" className="block text-base font-extrabold text-foreground">{t("expectedSalaryLabel", lang)}</label>
                      <Chips options={["10000", "15000", "20000", "25000", "30000", "40000"].map((v) => [v, `₹${Number(v).toLocaleString("en-IN")}`])} value={expectedSalary} onChange={setExpectedSalary} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="join-avail-date" className="block text-base font-extrabold text-foreground">{t("availableFromLabel", lang)}</label>
                    <Chips options={[[daysFromToday(0), tr(lang, "ఇప్పుడే", "Now")], [daysFromToday(7), tr(lang, "1 వారంలో", "In 1 week")], [daysFromToday(30), tr(lang, "1 నెలలో", "In 1 month")]]} value={availableFrom} onChange={setAvailableFrom} />
                  </div>
                  <label className="flex min-h-16 cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-seeker-border bg-seeker-soft p-4">
                    <div>
                      <span className="block text-base font-extrabold text-foreground">{t("iAmAvailable", lang)}</span>
                    </div>
                    <input type="checkbox" checked={isAvailable} onChange={(event) => setIsAvailable(event.target.checked)} className="size-7 accent-primary" />
                  </label>
                </>
              )}
              <button type="submit" disabled={submitting} className={`tap-target w-full rounded-2xl px-6 text-xl font-extrabold disabled:opacity-60 ${role === "employer" ? "bg-employer text-employer-foreground" : "bg-seeker text-seeker-foreground"}`}>
                {submitting ? (tr(lang, "సేవ్ అవుతోంది...", "Saving...")) : t("joinSubmit", lang)}
              </button>
            </form>
          </>
        )}
        <WhatsAppHelp lang={lang} />
      </main>
    </>
  );
}

// Owner, 19 Dec 2026: "Keep only buttons" — choices are tap buttons, not typing boxes.
function Chips({ options, value, onChange }: { options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(value === v ? "" : v)}
          className={`min-h-11 rounded-xl border px-3 text-sm font-bold ${value === v ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-secondary-foreground"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function daysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
