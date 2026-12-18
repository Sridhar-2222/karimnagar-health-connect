import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Bell, Briefcase, Calendar, CheckCircle2, GraduationCap, Lock, MapPin } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { VoiceInput } from "@/components/VoiceInput";
import { ContactButtons } from "@/components/ContactButtons";
import { ChatPanel } from "@/components/ChatPanel";
import { useApp } from "@/lib/app-context";
import { JOB_ROLES, getJobRole, getPlaceDistanceKm, getRoleLabel, isProfileComplete, type ApplicationStatus, type JobListing } from "@/lib/domain";
import { shiftLabel, t, tr } from "@/lib/i18n";
import { BOT_WORDS, waLink } from "@/lib/bot-contact";
import { applyToJob, listOpenJobs, updateApplicationStatus, updateSeekerAvailability } from "@/lib/bharosearch.functions";
import { DEMO_JOBS } from "@/lib/demo-data";
import { circleLabel, getHealthCircle, inCircle } from "@/lib/health-circles";
import { Button } from "@/components/ui/button";
import { WhatsAppProofBadge } from "@/components/WhatsAppProofBadge";
import { RoleOptions } from "@/components/RoleOptions";
import { WhatsAppHelp } from "@/components/WhatsAppHelp";
import { canSubmitSeekerProof } from "@/lib/whatsapp-profile";

export const Route = createFileRoute("/jobs")({
  validateSearch: (search: Record<string, unknown>): { role?: string; group?: string } => {
    const role = typeof search["role"] === "string" && search["role"].trim() ? search["role"].trim() : undefined;
    const group = typeof search["group"] === "string" && getHealthCircle(search["group"]) ? search["group"] : undefined;
    return { ...(role ? { role } : {}), ...(group ? { group } : {}) };
  },
  head: () => ({
    meta: [
      { title: "Anonymous Healthcare Jobs — Bharose Health Jobs" },
      { name: "description", content: "Browse anonymous hospital, clinic, and pharmacy jobs." },
      { property: "og:title", content: "Anonymous Healthcare Jobs — Bharose Health Jobs" },
      { property: "og:description", content: "Apply anonymously and unlock contact details only after an employer shortlists you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JobsPage,
});

function JobsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { lang, deviceKey, member, setRealMember, demoMode, pushEnabled, enablePushAlerts } = useApp();
  const listJobsFn = useServerFn(listOpenJobs);
  const applyFn = useServerFn(applyToJob);
  const availFn = useServerFn(updateSeekerAvailability);
  const applicationFn = useServerFn(updateApplicationStatus);

  const [roleFilter, setRoleFilter] = React.useState(search.role ?? "all");
  const [placeFilter, setPlaceFilter] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"nearest" | "newest">("nearest");
  const [jobs, setJobs] = React.useState<JobListing[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [applyingId, setApplyingId] = React.useState<string | null>(null);
  const [demoApplications, setDemoApplications] = React.useState<Record<string, ApplicationStatus>>({});
  const [demoAvailable, setDemoAvailable] = React.useState(true);
  const [savingAvail, setSavingAvail] = React.useState(false);

  const [groupFilter, setGroupFilter] = React.useState<string | undefined>(search.group);
  const circle = getHealthCircle(groupFilter);

  React.useEffect(() => setRoleFilter(search.role ?? "all"), [search.role]);
  React.useEffect(() => setGroupFilter(search.group), [search.group]);

  const loadJobs = React.useCallback(async () => {
    if (demoMode) {
      const referencePlace = placeFilter.trim() || member?.place || "";
      let list = DEMO_JOBS.map((job) => {
        const status = demoApplications[job.id];
        const shortlisted = status === "shortlisted";
        return {
          ...job,
          applicationId: status ? `demo-application-${job.id}` : undefined,
          applicationStatus: status,
          applicationInitiatedBy: status ? ("seeker" as const) : undefined,
          appliedByMe: status === "applied" || shortlisted,
          employerName: shortlisted ? "Demo Clinic" : null,
          employerPhone: shortlisted ? "9848099887" : null,
        };
      });
      if (roleFilter !== "all") list = list.filter((job) => job.roleId === roleFilter);
      if (circle) list = list.filter((job) => inCircle(circle, job.roleId));
      if (placeFilter.trim()) {
        const query = placeFilter.trim().toLowerCase();
        list = list.filter((job) => job.place.toLowerCase().includes(query));
      }
      list.sort((a, b) =>
        sortBy === "nearest" && referencePlace
          ? getPlaceDistanceKm(a.place, referencePlace) - getPlaceDistanceKm(b.place, referencePlace)
          : b.createdAt.localeCompare(a.createdAt),
      );
      setJobs(list);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const result = await listJobsFn({
        data: { deviceKey: deviceKey || undefined, roleId: roleFilter, place: placeFilter.trim() || undefined, sortBy },
      });
      setJobs(circle ? result.jobs.filter((job) => inCircle(circle, job.roleId)) : result.jobs);
    } catch (error) {
      console.error(error);
      toast.error(tr(lang, "ఉద్యోగాలు లోడ్ కాలేదు", "Could not load jobs."));
    } finally {
      setLoading(false);
    }
  }, [demoApplications, demoMode, deviceKey, lang, listJobsFn, member?.place, placeFilter, roleFilter, sortBy, circle]);

  React.useEffect(() => void loadJobs(), [loadJobs]);

  const handleApply = async (job: JobListing) => {
    if (demoMode) {
      setDemoApplications((previous) => ({ ...previous, [job.id]: "applied" }));
      toast.success(tr(lang, "🙋 డెమో దరఖాస్తు పంపబడింది!", "🙋 Demo application sent!"));
      return;
    }
    if (!member || member.role !== "seeker" || !isProfileComplete(member)) {
      await navigate({ to: "/join", search: { role: "seeker" } });
      return;
    }
    setApplyingId(job.id);
    try {
      await applyFn({ data: { deviceKey, jobId: job.id } });
      await loadJobs();
      toast.success(tr(lang, "🙋 అజ్ఞాత దరఖాస్తు వెళ్ళింది!", "🙋 Anonymous application sent!"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not apply.");
    } finally {
      setApplyingId(null);
    }
  };

  const handleApplicationAction = async (job: JobListing, action: "accept" | "decline") => {
    if (demoMode) {
      setDemoApplications((previous) => ({ ...previous, [job.id]: action === "accept" ? "shortlisted" : "declined" }));
      return;
    }
    if (!job.applicationId) return;
    setApplyingId(job.id);
    try {
      await applicationFn({ data: { deviceKey, applicationId: job.applicationId, action } });
      await loadJobs();
      toast.success(action === "accept" ? (tr(lang, "✓ మ్యాచ్ అయింది — కాంటాక్ట్ తెరిచింది", "✓ Matched — contact unlocked")) : (tr(lang, "తిరస్కరించబడింది", "Declined")));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update request.");
    } finally {
      setApplyingId(null);
    }
  };

  const handleToggleAvailable = async () => {
    if (demoMode) {
      setDemoAvailable((value) => !value);
      return;
    }
    if (!member || member.role !== "seeker" || !isProfileComplete(member)) return;
    setSavingAvail(true);
    try {
      const updated = await availFn({ data: { deviceKey, isAvailable: !member.isAvailable } });
      setRealMember(updated);
      toast.success(updated.isAvailable ? (tr(lang, "✓ మీ అజ్ఞాత ప్రొఫైల్ ఆసుపత్రులకు కనిపిస్తుంది", "✓ Employers can now find your anonymous profile")) : (tr(lang, "సిద్ధత ఆఫ్ చేయబడింది", "Availability turned off")));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update.");
    } finally {
      setSavingAvail(false);
    }
  };

  const completeSeeker = member?.role === "seeker" && isProfileComplete(member);
  const proofPending = !demoMode && member?.role === "seeker" && !canSubmitSeekerProof(member);
  const pendingLabel = tr(lang, "రుజువు పరిశీలన పెండింగ్", "Proof check pending");
  const isAvailableNow = demoMode ? demoAvailable : Boolean(member?.isAvailable);
  const employerTypeLabel = (job: JobListing) =>
    job.employerType === "pharmacy" ? (tr(lang, "💊 ఫార్మసీ", "💊 Pharmacy")) : job.employerType === "clinic" ? (tr(lang, "🩺 క్లినిక్", "🩺 Clinic")) : (tr(lang, "🏥 ఆసుపత్రి", "🏥 Hospital"));

  return (
    <>
      <AppHeader pageKey="jobs" />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-5">
        {member && <WhatsAppProofBadge member={member} lang={lang} />}
        {completeSeeker ? (
          <section className="surface-card space-y-3 rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-base font-extrabold text-foreground">{t("iAmAvailable", lang)}</p>
                <p className="text-xs font-medium text-muted-foreground">{t("iAmAvailableHint", lang)}</p>
              </div>
              <button type="button" disabled={savingAvail} onClick={() => void handleToggleAvailable()} className={`min-h-12 rounded-xl border-2 px-4 text-sm font-extrabold ${isAvailableNow ? "border-seeker bg-seeker text-seeker-foreground" : "border-border bg-secondary text-secondary-foreground"}`}>
                {isAvailableNow ? (tr(lang, "✓ సిద్ధంగా ఉన్నాను", "✓ Available ON")) : (tr(lang, "ఆఫ్‌లో ఉంది", "Available OFF"))}
              </button>
            </div>
            <button type="button" onClick={() => void enablePushAlerts()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-seeker-border bg-seeker-soft px-3 text-sm font-extrabold text-seeker">
              <Bell className="size-4" /><span>{pushEnabled ? t("alertsOn", lang) : t("enableAlerts", lang)}</span>
            </button>
          </section>
        ) : (
          <section className="tile-seeker flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <p className="text-sm font-extrabold text-foreground">{tr(lang, "దరఖాస్తు చేయడానికి వాట్సాప్‌తో లాగిన్ చేయండి", "Log in with WhatsApp to apply anonymously")}</p>
            {member ? <Link to="/join" search={{ role: "seeker" }} className="flex min-h-12 items-center rounded-xl bg-seeker px-4 text-sm font-extrabold text-seeker-foreground">📲 {t("joinSubmit", lang)}</Link>
              : <a href={waLink(BOT_WORDS.seeker)} className="flex min-h-12 items-center rounded-xl bg-seeker px-4 text-sm font-extrabold text-seeker-foreground">📲 {tr(lang, "వాట్సాప్‌లో తెరవండి", "Open in WhatsApp")}</a>}
          </section>
        )}

        <section className="surface-card space-y-3 rounded-2xl p-4">
          <p className="flex items-center gap-2 text-xs font-extrabold text-muted-foreground"><Lock className="size-4 text-primary" />{tr(lang, "మ్యాచ్ అయ్యే వరకు పేరు మరియు ఫోన్ దాగి ఉంటాయి", "Names and phones stay hidden until a match")}</p>
          {circle && (
            <button type="button" onClick={() => { setGroupFilter(undefined); void navigate({ to: "/jobs", search: {} }); }} className="flex min-h-11 items-center gap-2 rounded-full bg-[#DDF0EA] px-4 text-sm font-extrabold text-foreground">
              <span aria-hidden="true">{circle.emoji}</span>
              {circleLabel(circle, lang)}
              <span aria-label={tr(lang, "తీసివేయండి", "Clear")}>✕</span>
            </button>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select aria-label={t("allRoles", lang)} value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value); setGroupFilter(undefined); }} className="tap-target w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground focus:border-primary focus:outline-none">
              <option value="all">{t("allRoles", lang)}</option>
              <RoleOptions lang={lang} />
            </select>
            <VoiceInput value={placeFilter} onChange={setPlaceFilter} ariaLabel={t("allPlaces", lang)} placeholder={tr(lang, "ఊరు వెతకండి...", "Filter by town...")} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setSortBy("nearest")} className={`min-h-12 rounded-xl border-2 text-sm font-extrabold ${sortBy === "nearest" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-secondary-foreground"}`}>📍 {t("nearestFirst", lang)}</button>
            <button type="button" onClick={() => setSortBy("newest")} className={`min-h-12 rounded-xl border-2 text-sm font-extrabold ${sortBy === "newest" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-secondary-foreground"}`}>🆕 {t("newestFirst", lang)}</button>
          </div>
        </section>

        {loading ? (
          <p className="py-10 text-center text-base font-bold text-muted-foreground">{tr(lang, "ఉద్యోగాలు వెతుకుతున్నాము...", "Loading jobs...")}</p>
        ) : jobs.length === 0 ? (
          <div className="surface-card space-y-2 rounded-3xl p-8 text-center"><p className="text-3xl">🏥</p><p className="text-lg font-extrabold text-foreground">{tr(lang, "ప్రస్తుతం ఈ ఫిల్టర్‌లో ఖాళీలు లేవు", "No open jobs match right now")}</p></div>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => {
              const role = getJobRole(job.roleId);
              const title = job.customTitle.trim() || getRoleLabel(job.roleId, lang);
              const status = job.applicationStatus;
              return (
                <article key={job.id} className={`surface-card space-y-4 rounded-3xl p-5 ${status === "interested" ? "border-2 border-employer" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-seeker-soft text-3xl">{role.icon}</span>
                      <div>
                        <h2 className="text-xl font-extrabold leading-tight text-foreground">{title}</h2>
                        <p className="mt-0.5 text-sm font-bold text-primary">{employerTypeLabel(job)}</p>
                        <p className="mt-1 font-display text-xs font-extrabold text-muted-foreground">{job.jobCode} · {job.createdAt.slice(0, 10)}</p>
                        {Boolean(job.employerRatingCount) && <p className="mt-1 text-xs font-extrabold text-employer">⭐ {job.employerRatingAvg} ({job.employerRatingCount})</p>}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-xl bg-accent px-3 py-1 text-xs font-extrabold text-accent-foreground">{job.postsCount} {lang === "te" ? "పోస్టులు" : job.postsCount === 1 ? "post" : "posts"}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-background p-3.5 text-sm font-bold text-foreground">
                    <div>₹{job.salaryMin.toLocaleString("en-IN")} – ₹{job.salaryMax.toLocaleString("en-IN")}<span className="text-xs font-medium text-muted-foreground">/{tr(lang, "నెల", "mo")}</span></div>
                    <div>{shiftLabel(job.shift, lang)}</div>
                    <div className="flex items-center gap-1.5"><MapPin className="size-4 shrink-0 text-primary" /><span className="truncate">{job.place}</span></div>
                    {job.lastDate && <div className="flex items-center gap-1.5"><Calendar className="size-4 shrink-0 text-employer" /><span>{job.lastDate}</span></div>}
                    {job.experience && <div className="flex items-center gap-1.5"><Briefcase className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{job.experience}</span></div>}
                    {job.qualification && <div className="flex items-center gap-1.5"><GraduationCap className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{job.qualification}</span></div>}
                  </div>

                  {status === "interested" ? (
                    <div className="space-y-2 rounded-2xl bg-employer-soft p-3">
                      <p className="text-sm font-extrabold text-employer">🙋 {tr(lang, "ఈ ఆసుపత్రి మీపై ఆసక్తి చూపింది", "This employer is interested in you")}</p>
                      <Button type="button" disabled={proofPending || applyingId === job.id} onClick={() => void handleApplicationAction(job, "accept")} className="tap-target h-auto w-full whitespace-normal rounded-2xl bg-seeker px-5 py-3 text-lg font-extrabold text-seeker-foreground">{proofPending ? pendingLabel : (tr(lang, "✅ అంగీకరించండి — కాంటాక్ట్ చూడండి", "✅ Accept — reveal contact"))}</Button>
                      <button type="button" onClick={() => void handleApplicationAction(job, "decline")} className="min-h-11 w-full rounded-xl border-2 border-border bg-card text-sm font-bold text-muted-foreground">{tr(lang, "వద్దు", "Decline")}</button>
                    </div>
                  ) : status === "shortlisted" && job.employerPhone ? (
                    <div className="space-y-3 rounded-2xl border border-seeker-border bg-seeker-soft p-3">
                      <p className="flex items-center gap-2 text-base font-extrabold text-seeker"><CheckCircle2 className="size-5" />{tr(lang, "మ్యాచ్ అయింది", "Matched")}</p>
                      <p className="text-lg font-extrabold text-foreground">{job.employerName}</p>
                      <ContactButtons phone={job.employerPhone} whatsappText={`Namaste ${job.employerName}, regarding ${job.jobCode} on Bharose Health Jobs.`} />
                      {job.applicationId && <ChatPanel sourceType="application" sourceId={job.applicationId} />}
                      <button type="button" onClick={() => void handleApplicationAction(job, "decline")} className="min-h-10 text-xs font-bold text-muted-foreground underline">{tr(lang, "తిరస్కరించండి", "Decline match")}</button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <Button type="button" disabled={proofPending || status === "applied" || applyingId === job.id} onClick={() => void handleApply(job)} className={`tap-target h-auto whitespace-normal flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-lg font-extrabold ${status === "applied" ? "border-2 border-seeker-border bg-seeker-soft text-seeker" : "bg-seeker text-seeker-foreground"}`}>
                        {proofPending ? pendingLabel : status === "applied" ? <><CheckCircle2 className="size-5" /><span>{tr(lang, "దరఖాస్తు అయింది — షార్ట్‌లిస్ట్ కోసం వేచి ఉండండి", "Applied — waiting for shortlist")}</span></> : <span>{t("applyNow", lang)}</span>}
                      </Button>
                      {status === "applied" && <button type="button" onClick={() => void handleApplicationAction(job, "decline")} className="min-h-10 w-full text-xs font-bold text-muted-foreground underline">{tr(lang, "దరఖాస్తు వెనక్కి తీసుకోండి", "Withdraw application")}</button>}
                      {!status && <p className="flex items-center justify-center gap-1.5 text-center text-xs font-bold text-muted-foreground"><Lock className="size-3.5" />{tr(lang, "ఆసుపత్రి షార్ట్‌లిస్ట్ చేస్తేనే కాంటాక్ట్", "Contact unlocks only after shortlist")}</p>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
        <WhatsAppHelp lang={lang} />
      </main>
    </>
  );
}
