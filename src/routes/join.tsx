import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, Minus, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { VoiceInput } from "@/components/VoiceInput";
import { PlacePicker } from "@/components/PlacePicker";
import { useApp } from "@/lib/app-context";
import { MAIN_ROLES, MARKETING_ROLES, SERVICE_ROLES, getRoleLabel, type EmployerType, type JobRoleOption, type MemberRole } from "@/lib/domain";
import { t, tr } from "@/lib/i18n";
import { registerMember } from "@/lib/bharosearch.functions";
import { checkWhatsAppLogin, createWhatsAppLogin } from "@/lib/whatsapp-login.functions";
import { clearPendingLogin, readPendingLogin, savePendingLogin } from "@/lib/pending-login";
import { ChevronDown } from "lucide-react";
import { isProfileComplete } from "@/lib/domain";
import { loginLink } from "@/lib/bot-contact";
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
  const createLoginFn = useServerFn(createWhatsAppLogin);
  const checkLoginFn = useServerFn(checkWhatsAppLogin);

  const [role, setRole] = React.useState<MemberRole>(search.role ?? realMember?.role ?? "seeker");
  const [challenge, setChallenge] = React.useState<{ code: string; expiresAt: string } | null>(null);
  const [creatingLogin, setCreatingLogin] = React.useState(false);
  const [waitingForWhatsApp, setWaitingForWhatsApp] = React.useState(false);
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

  const startLogin = React.useCallback(async () => {
    if (!deviceKey || demoMode) return;
    // After a reload (common when coming back from WhatsApp) keep the code already shown.
    const pending = readPendingLogin(role);
    if (pending) {
      setChallenge(pending);
      setWaitingForWhatsApp(true);
      return;
    }
    setCreatingLogin(true);
    setWaitingForWhatsApp(false);
    try {
      const created = await createLoginFn({ data: { deviceKey, role } });
      savePendingLogin(role, created);
      setChallenge(created);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start WhatsApp login.");
    } finally {
      setCreatingLogin(false);
    }
  }, [createLoginFn, demoMode, deviceKey, role]);

  React.useEffect(() => {
    if (deviceKey && !verified && !demoMode) void startLogin();
  }, [deviceKey, verified, demoMode, startLogin]);

  React.useEffect(() => {
    if (!challenge || verified) return;
    let stopped = false;
    let checking = false;

    const poll = async () => {
      if (stopped || checking || document.visibilityState !== "visible") return;
      if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
        clearPendingLogin();
        setChallenge(null);
        setWaitingForWhatsApp(false);
        toast.info(tr(lang, "కోడ్ గడువు ముగిసింది. కొత్త కోడ్ తీసుకోండి.", "Code expired. Get a new code."));
        return;
      }
      checking = true;
      try {
        const result = await checkLoginFn({ data: { deviceKey, code: challenge.code } });
        if (stopped) return;
        if (result.ok) {
          stopped = true;
          clearPendingLogin();
          setRealMember(result.member);
          setChallenge(null);
          setWaitingForWhatsApp(false);
          toast.success(tr(lang, "✓ వాట్సాప్ ద్వారా లాగిన్ అయింది", "✓ Logged in with WhatsApp"));
          if (result.member.waCode && isProfileComplete(result.member)) await navigate({ to: result.member.role === "employer" ? "/employer" : "/jobs" });
          return;
        }
        if (result.reason === "not_yet") {
          setWaitingForWhatsApp(true);
        } else {
          stopped = true;
          clearPendingLogin();
          setChallenge(null);
          setWaitingForWhatsApp(false);
          toast.error(tr(lang, "ఈ కోడ్ పనిచేయలేదు. కొత్త కోడ్ తీసుకోండి.", "This code did not work. Get a new code."));
        }
      } catch (error) {
        if (!stopped) console.error("WhatsApp login polling failed", error);
      } finally {
        checking = false;
      }
    };

    void poll();
    const interval = window.setInterval(() => void poll(), 3000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [challenge, checkLoginFn, deviceKey, lang, setRealMember, verified, navigate]);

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

  const whatsappUrl = challenge
    ? loginLink(challenge.code)
    : null;

  return (
    <>
      <AppHeader pageKey="join" />
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        {!verified && (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setRole("seeker");
                setChallenge(null);
                // Keep the choice in the address, so a reload after WhatsApp comes back to the same role and code.
                void navigate({ to: "/join", search: { role: "seeker" }, replace: true });
              }}
              className={`tap-target flex items-center justify-center gap-2 rounded-2xl border-2 px-3 text-base font-extrabold ${
                role === "seeker" ? "border-seeker bg-seeker text-seeker-foreground" : "border-border bg-card text-foreground"
              }`}
            >
              <span aria-hidden="true">👩‍⚕️</span>
              <span>{t("wantJobTitle", lang)}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRole("employer");
                setChallenge(null);
                // Keep the choice in the address, so a reload after WhatsApp comes back to the same role and code.
                void navigate({ to: "/join", search: { role: "employer" }, replace: true });
              }}
              className={`tap-target flex items-center justify-center gap-2 rounded-2xl border-2 px-3 text-base font-extrabold ${
                role === "employer" ? "border-employer bg-employer text-employer-foreground" : "border-border bg-card text-foreground"
              }`}
            >
              <span aria-hidden="true">🏥</span>
              <span>{t("needStaffTitle", lang)}</span>
            </button>
          </div>
        )}

        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-foreground">
            {verified
              ? tr(lang, "మీ వివరాలు పూర్తి చేయండి", "Complete your profile")
              : role === "employer"
                ? t("joinTitleEmployer", lang)
                : t("joinTitleSeeker", lang)}
          </h1>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
            <ShieldCheck className="size-5" />
            {tr(lang, "పాస్‌వర్డ్ లేదు · ఫోన్ నంబర్ టైప్ చేయాల్సిన అవసరం లేదు", "No password · never type your phone number")}
          </p>
        </div>

        {!verified ? (
          <section className="surface-card space-y-5 rounded-3xl p-5 text-center">
            <p className="text-base font-bold text-foreground">
              {realMember && !realMember.whatsappVerified
                ? tr(lang, "ఖాతా కొనసాగించడానికి మళ్ళీ వాట్సాప్‌తో ధృవీకరించండి", "Re-verify with WhatsApp to keep using your existing account")
                : tr(lang, "వాట్సాప్‌లో ఇదిగో బాట్‌కు ఈ సందేశం పంపండి", "Send this ready-made message to our WhatsApp bot")}
            </p>
            {challenge && (
              <div className="rounded-2xl border-2 border-dashed border-whatsapp bg-seeker-soft p-4">
                <span className="block text-xs font-bold text-muted-foreground">JOBS LOGIN</span>
                <strong className="mt-1 block break-all font-display text-3xl tracking-[0.18em] text-foreground">{challenge.code}</strong>
                <span className="mt-1 block text-xs font-semibold text-muted-foreground">
                  {tr(lang, "15 నిమిషాలు మాత్రమే చెల్లుతుంది", "Valid for 15 minutes")}
                </span>
              </div>
            )}
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setWaitingForWhatsApp(true)}
                className="flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-3xl bg-whatsapp px-5 text-center text-2xl font-extrabold leading-tight text-whatsapp-foreground shadow-lg"
              >
                📲 వాట్సాప్‌తో లాగిన్
                <span className="ml-2 text-base">/ Login with WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled={creatingLogin}
                onClick={() => void startLogin()}
                className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-whatsapp px-5 text-xl font-extrabold text-whatsapp-foreground disabled:opacity-60"
              >
                <RefreshCw className={creatingLogin ? "size-6 animate-spin" : "size-6"} />
                {creatingLogin ? "..." : tr(lang, "కొత్త లాగిన్ కోడ్ పొందండి", "Get a new login code")}
              </button>
            )}
            {waitingForWhatsApp ? (
              <p className="text-sm font-bold text-muted-foreground">
                {tr(lang, "Send నొక్కి ఇక్కడికి తిరిగి రండి — మేము ప్రతి 3 సెకన్లకు చూస్తాము…", "Tap Send, then come back — checking every 3 seconds…")}
              </p>
            ) : (
              // Owner phone test, 13 Dec 2026: the button alone looked like "the app sends me back to the bot".
              <ol className="space-y-2 text-left text-base font-bold text-foreground">
                {[
                  tr(lang, "పచ్చ బటన్ నొక్కండి", "Tap the green button"),
                  tr(lang, "వాట్సాప్‌లో Send ➤ నొక్కండి", "In WhatsApp, press Send ➤"),
                  tr(lang, "ఇక్కడికి తిరిగి రండి — లాగిన్ దానంతటదే అవుతుంది", "Come back here — you are signed in automatically"),
                ].map((step, i) => (
                  <li key={step} className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-whatsapp text-sm font-extrabold text-whatsapp-foreground">{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            )}
          </section>
        ) : (
          <>
            <div className="flex items-center gap-2 rounded-2xl border border-seeker-border bg-seeker-soft p-3 font-extrabold text-seeker">
              <CheckCircle2 className="size-6" />
              {tr(lang, "WhatsApp ద్వారా లాగిన్ అయింది", "Logged in with WhatsApp")}
            </div>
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
                    <VoiceInput id="join-qual" value={qualification} onChange={setQualification} placeholder="GNM, B.Sc, D.Pharm, DMLT" />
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
                      <VoiceInput id="join-salary" type="number" digitsOnly value={expectedSalary} onChange={setExpectedSalary} placeholder="15000" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="join-avail-date" className="block text-base font-extrabold text-foreground">{t("availableFromLabel", lang)}</label>
                    <input id="join-avail-date" type="date" value={availableFrom} onChange={(event) => setAvailableFrom(event.target.value)} className="tap-target w-full rounded-xl border-2 border-input bg-card px-4 text-lg font-medium text-foreground focus:border-primary focus:outline-none" />
                  </div>
                  <label className="flex min-h-16 cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-seeker-border bg-seeker-soft p-4">
                    <div>
                      <span className="block text-base font-extrabold text-foreground">{t("iAmAvailable", lang)}</span>
                      <span className="block text-xs font-medium text-muted-foreground">{t("iAmAvailableHint", lang)}</span>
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
