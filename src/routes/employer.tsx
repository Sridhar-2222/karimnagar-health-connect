import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Bell, MapPin, Users } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { ContactButtons } from "@/components/ContactButtons";
import { ChatPanel } from "@/components/ChatPanel";
import { EmployerPostJobForm } from "@/components/EmployerPostJobForm";
import { EmployerCandidatesTab } from "@/components/EmployerCandidatesTab";
import { useApp } from "@/lib/app-context";
import { getJobRole, getRoleLabel, isProfileComplete, type ApplicantRow, type ApplicationStatus, type JobListing, type JobStatus } from "@/lib/domain";
import { shiftLabel, statusLabel, t, tr } from "@/lib/i18n";
import { BOT_WORDS, waLink } from "@/lib/bot-contact";
import { getEmployerDashboard, updateApplicationStatus, updateJobStatus } from "@/lib/bharosearch.functions";
import { WhatsAppHelp } from "@/components/WhatsAppHelp";
import { DEMO_APPLICANTS, DEMO_JOBS } from "@/lib/demo-data";

export const Route = createFileRoute("/employer")({
  head: () => ({
    meta: [
      { title: "Anonymous Hiring Hub — Bharose Health Jobs" },
      { name: "description", content: "Post healthcare jobs and shortlist anonymous applicants." },
      { property: "og:title", content: "Anonymous Hiring Hub — Bharose Health Jobs" },
      { property: "og:description", content: "Shortlist or send Interested; contact details unlock only after a match." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EmployerPage,
});

function EmployerPage() {
  const { lang, deviceKey, member, loadingSession, demoMode, pushEnabled, enablePushAlerts } = useApp();
  const dashFn = useServerFn(getEmployerDashboard);
  const statusFn = useServerFn(updateJobStatus);
  const applicationFn = useServerFn(updateApplicationStatus);
  const [tab, setTab] = React.useState<"jobs" | "post" | "staff">("jobs");
  const [jobs, setJobs] = React.useState<JobListing[]>([]);
  const [applicantsByJob, setApplicantsByJob] = React.useState<Record<string, ApplicantRow[]>>({});
  const [loading, setLoading] = React.useState(true);
  const [demoStatuses, setDemoStatuses] = React.useState<Record<string, JobStatus>>({});
  const [demoApplications, setDemoApplications] = React.useState<Record<string, ApplicationStatus>>({});

  const loadDashboard = React.useCallback(async () => {
    if (demoMode) {
      setJobs(DEMO_JOBS.filter((job) => job.employerId === "demo-employer-1").map((job) => ({ ...job, status: demoStatuses[job.id] ?? job.status })));
      const demoRows: Record<string, ApplicantRow[]> = {};
      for (const [jobId, list] of Object.entries(DEMO_APPLICANTS)) {
        demoRows[jobId] = list.map((applicant) => {
          const status = demoApplications[applicant.applicationId] ?? applicant.status;
          const matched = status === "shortlisted";
          return { ...applicant, status, name: matched ? "Demo Candidate" : null, phone: matched ? "9949012345" : null };
        });
      }
      setApplicantsByJob(demoRows);
      setLoading(false);
      return;
    }
    if (!deviceKey || member?.role !== "employer" || !isProfileComplete(member)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await dashFn({ data: { deviceKey } });
      setJobs(result.jobs);
      setApplicantsByJob(result.applicantsByJob);
    } catch (error) {
      console.error(error);
      toast.error(tr(lang, "వివరాలు లోడ్ కాలేదు", "Could not load employer dashboard."));
    } finally {
      setLoading(false);
    }
  }, [dashFn, demoApplications, demoMode, demoStatuses, deviceKey, lang, member]);

  React.useEffect(() => void loadDashboard(), [loadDashboard]);

  const handleStatusChange = async (jobId: string, nextStatus: JobStatus) => {
    if (demoMode) {
      setDemoStatuses((previous) => ({ ...previous, [jobId]: nextStatus }));
      return;
    }
    try {
      await statusFn({ data: { deviceKey, jobId, status: nextStatus } });
      toast.success(statusLabel(nextStatus, lang));
      await loadDashboard();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update status.");
    }
  };

  const handleApplicationAction = async (applicant: ApplicantRow, action: "shortlist" | "decline") => {
    if (demoMode) {
      setDemoApplications((previous) => ({ ...previous, [applicant.applicationId]: action === "shortlist" ? "shortlisted" : "declined" }));
      return;
    }
    try {
      await applicationFn({ data: { deviceKey, applicationId: applicant.applicationId, action } });
      await loadDashboard();
      toast.success(action === "shortlist" ? (tr(lang, "✓ మ్యాచ్ — ఇరువురికీ కాంటాక్ట్ తెరిచింది", "✓ Matched — contact unlocked for both sides")) : (tr(lang, "తిరస్కరించబడింది", "Declined")));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update applicant.");
    }
  };

  if (loadingSession && !member) {
    return <><AppHeader pageKey="employer" /><main className="mx-auto max-w-2xl px-4 py-12 text-center font-bold text-muted-foreground">{tr(lang, "లోడ్ అవుతోంది...", "Loading...")}</main></>;
  }

  if (!member || member.role !== "employer" || !isProfileComplete(member)) {
    return (
      <><AppHeader pageKey="employer" /><main className="mx-auto max-w-xl space-y-4 px-4 py-12 text-center">
        <p className="text-4xl">🏥</p><h1 className="text-2xl font-extrabold text-foreground">{t("joinTitleEmployer", lang)}</h1>
        <p className="text-sm font-medium text-muted-foreground">{tr(lang, "ఉద్యోగాలు పోస్ట్ చేయడానికి వాట్సాప్ బాట్ ద్వారా లాగిన్ చేయండి. ఫోన్ నంబర్ టైప్ చేయాల్సిన అవసరం లేదు.", "Log in through the WhatsApp bot to post jobs. Never type your phone number.")}</p>
        {member ? <Link to="/join" search={{ role: "employer" }} className="tap-target inline-flex items-center justify-center rounded-2xl bg-employer px-8 text-lg font-extrabold text-employer-foreground">📲 {t("joinSubmit", lang)}</Link>
          : <a href={waLink(BOT_WORDS.seeker)} className="tap-target inline-flex items-center justify-center rounded-2xl bg-employer px-8 text-lg font-extrabold text-employer-foreground">📲 {tr(lang, "వాట్సాప్‌లో తెరవండి", "Open in WhatsApp")}</a>}
        <div className="pt-4 text-left"><WhatsAppHelp lang={lang} word="general" /></div>
      </main></>
    );
  }

  return (
    <>
      <AppHeader pageKey="employer" />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-5">
        <section className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div><p className="text-xs font-extrabold text-employer">🏥 {member.memberCode} · {member.place}</p><h1 className="text-xl font-extrabold text-foreground">{member.name}</h1></div>
          <button type="button" onClick={() => void enablePushAlerts()} className="flex min-h-12 items-center gap-1.5 rounded-xl border-2 border-employer-border bg-employer-soft px-3.5 text-sm font-extrabold text-employer"><Bell className="size-4" /><span>{pushEnabled ? t("alertsOn", lang) : t("enableAlerts", lang)}</span></button>
        </section>

        <nav className="grid grid-cols-3 gap-2" aria-label="Employer tabs">
          {([["jobs", t("myJobsTab", lang)], ["post", `➕ ${t("postJobTab", lang)}`], ["staff", `👩‍⚕️ ${t("staffSearchTab", lang)}`]] as const).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setTab(key)} className={`min-h-14 rounded-2xl border-2 px-2 text-xs font-extrabold sm:text-sm ${tab === key ? "border-employer bg-employer text-employer-foreground" : "border-border bg-card text-foreground"}`}>{label}</button>
          ))}
        </nav>

        {tab === "post" && <EmployerPostJobForm defaultPlace={member.place} onPosted={() => { setTab("jobs"); void loadDashboard(); }} />}
        {tab === "staff" && <EmployerCandidatesTab onGoPostJob={() => setTab("post")} />}

        {tab === "jobs" && (
          <div className="space-y-4">
            {loading ? <p className="py-8 text-center font-bold text-muted-foreground">{tr(lang, "లోడ్ అవుతోంది...", "Loading your jobs...")}</p> : jobs.length === 0 ? (
              <div className="surface-card space-y-3 rounded-3xl p-8 text-center"><p className="text-lg font-extrabold text-foreground">{tr(lang, "మీరు ఇంకా ఏ ఉద్యోగం పోస్ట్ చేయలేదు", "No jobs posted yet")}</p><button type="button" onClick={() => setTab("post")} className="tap-target inline-flex items-center justify-center rounded-2xl bg-employer px-6 text-lg font-extrabold text-employer-foreground">➕ {t("postJobTab", lang)}</button></div>
            ) : jobs.map((job) => {
              const role = getJobRole(job.roleId);
              const applicants = applicantsByJob[job.id] ?? [];
              return (
                <article key={job.id} className="surface-card space-y-4 rounded-3xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-3"><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-employer-soft text-2xl">{role.icon}</span><div><h2 className="text-lg font-extrabold text-foreground">{job.customTitle.trim() || getRoleLabel(job.roleId, lang)}</h2><p className="text-xs font-bold text-muted-foreground">{job.jobCode} · {job.createdAt.slice(0, 10)}</p><p className="text-sm font-bold text-muted-foreground">₹{job.salaryMin.toLocaleString("en-IN")}–₹{job.salaryMax.toLocaleString("en-IN")} · {shiftLabel(job.shift, lang)} · {job.place}</p></div></div>
                    <span className={`rounded-xl px-3 py-1 text-xs font-extrabold ${job.status === "open" ? "bg-seeker-soft text-seeker" : "bg-muted text-muted-foreground"}`}>{statusLabel(job.status, lang)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {job.status === "open" ? <><button type="button" onClick={() => void handleStatusChange(job.id, "filled")} className="min-h-11 rounded-xl border-2 border-border bg-secondary px-4 text-sm font-extrabold text-foreground">✓ {t("markFilled", lang)}</button><button type="button" onClick={() => void handleStatusChange(job.id, "closed")} className="min-h-11 rounded-xl border-2 border-border bg-card px-4 text-sm font-extrabold text-muted-foreground">{t("markClosed", lang)}</button></> : <button type="button" onClick={() => void handleStatusChange(job.id, "open")} className="min-h-11 rounded-xl border-2 border-seeker-border bg-seeker-soft px-4 text-sm font-extrabold text-seeker">{t("reopenJob", lang)}</button>}
                  </div>

                  <div className="space-y-3 border-t border-border pt-4">
                    <p className="flex items-center gap-2 text-sm font-extrabold text-foreground"><Users className="size-4 text-primary" /><span>{applicants.length} {tr(lang, "దరఖాస్తులు / అభ్యర్థులు", "applications / candidates")}</span></p>
                    {applicants.map((applicant) => (
                      <div key={applicant.applicationId} className="space-y-2.5 rounded-2xl border border-border bg-background p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-lg font-extrabold text-foreground">{applicant.name ?? applicant.candidateCode}</p>
                            <p className="text-xs font-bold text-primary">{applicant.titles.map((id) => `${getJobRole(id).icon} ${getRoleLabel(id, lang)}`).join(" · ")}</p>
                            {applicant.name && <p className="mt-1 text-xs font-extrabold text-muted-foreground">{applicant.candidateCode}</p>}
                          </div>
                          <span className={`rounded-lg px-2 py-1 text-xs font-extrabold ${applicant.status === "shortlisted" ? "bg-seeker-soft text-seeker" : "bg-card text-muted-foreground"}`}>
                            {applicant.status === "applied" ? (tr(lang, "కొత్త దరఖాస్తు", "Applied")) : applicant.status === "interested" ? (tr(lang, "Interested పంపారు", "Interested sent")) : applicant.status === "shortlisted" ? (tr(lang, "మ్యాచ్", "Matched")) : (tr(lang, "తిరస్కరించారు", "Declined"))}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-3 text-xs font-bold text-muted-foreground">
                          <span className="flex items-center gap-1"><MapPin className="size-3.5 text-primary" />{applicant.place}</span>
                          <span>{applicant.experienceYears} {tr(lang, "సం॥ అనుభవం", "yrs exp")}</span>
                          {applicant.qualification && <span>🎓 {applicant.qualification}</span>}
                          {applicant.expectedSalary != null && <span>₹{applicant.expectedSalary.toLocaleString("en-IN")}/mo</span>}
                          {applicant.availableFrom && <span>📅 {applicant.availableFrom}</span>}
                          {Boolean(applicant.ratingCount) && <span>⭐ {applicant.ratingAvg} ({applicant.ratingCount})</span>}
                        </div>
                        {applicant.status === "applied" && <button type="button" onClick={() => void handleApplicationAction(applicant, "shortlist")} className="tap-target w-full rounded-2xl bg-seeker px-4 text-lg font-extrabold text-seeker-foreground">✅ {tr(lang, "షార్ట్‌లిస్ట్ / కాల్", "Shortlist / call")}</button>}
                        {applicant.status === "interested" && <p className="rounded-xl bg-employer-soft p-3 text-center text-sm font-bold text-employer">🙋 {tr(lang, "అభ్యర్థి Accept చేసిన తర్వాత కాంటాక్ట్ తెరుచుకుంటుంది", "Contact unlocks when the candidate taps Accept")}</p>}
                        {applicant.phone && applicant.name && <ContactButtons phone={applicant.phone} whatsappText={`Namaste ${applicant.name}, this is ${member.name} regarding ${job.jobCode} on Bharose Health Jobs.`} />}
                        {applicant.status === "shortlisted" && <ChatPanel sourceType="application" sourceId={applicant.applicationId} />}
                        {applicant.status !== "declined" && <button type="button" onClick={() => void handleApplicationAction(applicant, "decline")} className="min-h-10 w-full text-xs font-bold text-muted-foreground underline">{tr(lang, "తిరస్కరించండి", "Decline")}</button>}
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <WhatsAppHelp lang={lang} word="general" />
      </main>
    </>
  );
}
