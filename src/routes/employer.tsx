import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Bell, Lock, MapPin, Users } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { ContactButtons } from "@/components/ContactButtons";
import { EmployerPostJobForm } from "@/components/EmployerPostJobForm";
import { EmployerCandidatesTab } from "@/components/EmployerCandidatesTab";
import { useApp } from "@/lib/app-context";
import {
  getJobRole,
  getRoleLabel,
  type ApplicantRow,
  type JobListing,
  type JobStatus,
} from "@/lib/domain";
import { shiftLabel, statusLabel, t } from "@/lib/i18n";
import { getEmployerDashboard, updateJobStatus } from "@/lib/bharosearch.functions";
import { DEMO_APPLICANTS, DEMO_JOBS } from "@/lib/demo-data";

export const Route = createFileRoute("/employer")({
  head: () => ({
    meta: [
      { title: "Employer Hub — BharoSearch Health Jobs" },
      { name: "description", content: "Post healthcare jobs, call applicants, and find available hospital staff in Karimnagar." },
      { property: "og:title", content: "Employer Hub — BharoSearch Health Jobs" },
      { property: "og:description", content: "Hire nurses, pharmacists, technicians, and hospital staff in Karimnagar." },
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

  const [tab, setTab] = React.useState<"jobs" | "post" | "staff">("jobs");
  const [jobs, setJobs] = React.useState<JobListing[]>([]);
  const [applicantsByJob, setApplicantsByJob] = React.useState<Record<string, ApplicantRow[]>>({});
  const [hasOpenJob, setHasOpenJob] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [demoStatuses, setDemoStatuses] = React.useState<Record<string, JobStatus>>({});

  const loadDashboard = React.useCallback(async () => {
    if (demoMode) {
      const myDemoJobs = DEMO_JOBS.filter((j) => j.employerId === "demo-employer-1").map((j) => ({
        ...j,
        status: demoStatuses[j.id] ?? j.status,
      }));
      const openNow = myDemoJobs.some((j) => j.status === "open");
      setJobs(myDemoJobs);
      setHasOpenJob(openNow);
      const gated: Record<string, ApplicantRow[]> = {};
      for (const [jid, list] of Object.entries(DEMO_APPLICANTS)) {
        gated[jid] = list.map((a) => ({ ...a, phone: openNow ? a.phone : null }));
      }
      setApplicantsByJob(gated);
      setLoading(false);
      return;
    }
    if (!deviceKey || member?.role !== "employer") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await dashFn({ data: { deviceKey } });
      setJobs(res.jobs);
      setApplicantsByJob(res.applicantsByJob);
      setHasOpenJob(res.hasOpenJob);
    } catch (err) {
      console.error(err);
      toast.error(lang === "te" ? "వివరాలు లోడ్ కాలేదు" : "Could not load employer dashboard.");
    } finally {
      setLoading(false);
    }
  }, [dashFn, demoMode, demoStatuses, deviceKey, lang, member?.role]);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleStatusChange = async (jobId: string, nextStatus: JobStatus) => {
    if (demoMode) {
      setDemoStatuses((prev) => ({ ...prev, [jobId]: nextStatus }));
      toast.success(statusLabel(nextStatus, lang));
      return;
    }
    try {
      await statusFn({ data: { deviceKey, jobId, status: nextStatus } });
      toast.success(statusLabel(nextStatus, lang));
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update status.");
    }
  };

  if (loadingSession && !member) {
    return (
      <>
        <AppHeader pageKey="employer" />
        <main className="mx-auto max-w-2xl px-4 py-12 text-center font-bold text-muted-foreground">
          {lang === "te" ? "లోడ్ అవుతోంది..." : "Loading..."}
        </main>
      </>
    );
  }

  if (!member || member.role !== "employer") {
    return (
      <>
        <AppHeader pageKey="employer" />
        <main className="mx-auto max-w-xl space-y-4 px-4 py-12 text-center">
          <p className="text-4xl" aria-hidden="true">🏥</p>
          <h1 className="text-2xl font-extrabold text-foreground">{t("joinTitleEmployer", lang)}</h1>
          <p className="text-sm font-medium text-muted-foreground">
            {lang === "te"
              ? "ఉద్యోగాలు పోస్ట్ చేయడానికి మరియు అభ్యర్థులకు ఫోన్ చేయడానికి మీ ఆసుపత్రి పేరు, ఫోన్ నమోదు చేయండి."
              : "Register your hospital, clinic, or pharmacy with your phone number to post jobs and view applicants."}
          </p>
          <Link
            to="/join"
            search={{ role: "employer" }}
            className="tap-target inline-flex items-center justify-center rounded-2xl bg-employer px-8 text-lg font-extrabold text-employer-foreground"
          >
            🏥 {t("joinSubmit", lang)}
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      <AppHeader pageKey="employer" />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-5">
        <section className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div>
            <p className="text-xs font-extrabold text-employer">
              🏥 {member.memberCode} · {member.place}
            </p>
            <h1 className="text-xl font-extrabold text-foreground">{member.name}</h1>
          </div>
          <button
            type="button"
            onClick={() => void enablePushAlerts()}
            className="flex min-h-12 items-center gap-1.5 rounded-xl border-2 border-employer-border bg-employer-soft px-3.5 text-sm font-extrabold text-employer"
          >
            <Bell className="size-4" />
            <span>{pushEnabled ? t("alertsOn", lang) : t("enableAlerts", lang)}</span>
          </button>
        </section>

        <nav className="grid grid-cols-3 gap-2" aria-label="Employer tabs">
          {(
            [
              ["jobs", t("myJobsTab", lang)],
              ["post", `➕ ${t("postJobTab", lang)}`],
              ["staff", `👩‍⚕️ ${t("staffSearchTab", lang)}`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`min-h-14 rounded-2xl border-2 px-2 text-xs font-extrabold sm:text-sm ${
                tab === key
                  ? "border-employer bg-employer text-employer-foreground"
                  : "border-border bg-card text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === "post" && (
          <EmployerPostJobForm
            defaultPlace={member.place}
            onPosted={() => {
              setTab("jobs");
              void loadDashboard();
            }}
          />
        )}

        {tab === "staff" && <EmployerCandidatesTab onGoPostJob={() => setTab("post")} />}

        {tab === "jobs" && (
          <div className="space-y-4">
            {loading ? (
              <p className="py-8 text-center font-bold text-muted-foreground">
                {lang === "te" ? "లోడ్ అవుతోంది..." : "Loading your jobs..."}
              </p>
            ) : jobs.length === 0 ? (
              <div className="surface-card space-y-3 rounded-3xl p-8 text-center">
                <p className="text-lg font-extrabold text-foreground">
                  {lang === "te" ? "మీరు ఇంకా ఏ ఉద్యోగం పోస్ట్ చేయలేదు" : "No jobs posted yet"}
                </p>
                <button
                  type="button"
                  onClick={() => setTab("post")}
                  className="tap-target inline-flex items-center justify-center rounded-2xl bg-employer px-6 text-lg font-extrabold text-employer-foreground"
                >
                  ➕ {t("postJobTab", lang)}
                </button>
              </div>
            ) : (
              jobs.map((job) => {
                const role = getJobRole(job.roleId);
                const applicants = applicantsByJob[job.id] ?? [];
                return (
                  <article key={job.id} className="surface-card space-y-4 rounded-3xl p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-employer-soft text-2xl">
                          {role.icon}
                        </span>
                        <div>
                          <h2 className="text-lg font-extrabold text-foreground">
                            {job.customTitle.trim() || getRoleLabel(job.roleId, lang)}
                          </h2>
                          <p className="text-sm font-bold text-muted-foreground">
                            ₹{job.salaryMin.toLocaleString("en-IN")}–₹{job.salaryMax.toLocaleString("en-IN")} · {shiftLabel(job.shift, lang)} · {job.place}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-xl px-3 py-1 text-xs font-extrabold ${
                          job.status === "open"
                            ? "bg-seeker-soft text-seeker"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {statusLabel(job.status, lang)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {job.status === "open" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(job.id, "filled")}
                            className="min-h-11 rounded-xl border-2 border-border bg-secondary px-4 text-sm font-extrabold text-foreground"
                          >
                            ✓ {t("markFilled", lang)}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(job.id, "closed")}
                            className="min-h-11 rounded-xl border-2 border-border bg-card px-4 text-sm font-extrabold text-muted-foreground"
                          >
                            {t("markClosed", lang)}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(job.id, "open")}
                          className="min-h-11 rounded-xl border-2 border-seeker-border bg-seeker-soft px-4 text-sm font-extrabold text-seeker"
                        >
                          {t("reopenJob", lang)}
                        </button>
                      )}
                    </div>

                    <div className="space-y-3 border-t border-border pt-4">
                      <p className="flex items-center gap-2 text-sm font-extrabold text-foreground">
                        <Users className="size-4 text-primary" />
                        <span>
                          {applicants.length} {lang === "te" ? "దరఖాస్తుదారులు" : applicants.length === 1 ? "applicant" : "applicants"}
                        </span>
                      </p>

                      {!hasOpenJob && applicants.length > 0 && (
                        <p className="flex items-center gap-1.5 rounded-xl bg-muted px-3 py-2 text-xs font-bold text-muted-foreground">
                          <Lock className="size-4 shrink-0" />
                          <span>
                            {lang === "te"
                              ? "ఫోన్ నంబర్లు చూడడానికి ఉద్యోగాన్ని మళ్ళీ తెరవండి"
                              : "Reopen a job to see applicant phone numbers"}
                          </span>
                        </p>
                      )}

                      {applicants.map((a) => (
                        <div key={a.applicationId} className="space-y-2.5 rounded-2xl border border-border bg-background p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-lg font-extrabold text-foreground">{a.name}</p>
                              <p className="text-xs font-bold text-primary">
                                {a.titles.map((id) => `${getJobRole(id).icon} ${getRoleLabel(id, lang)}`).join(" · ")}
                              </p>
                            </div>
                            <span className="rounded-lg bg-card px-2 py-0.5 font-display text-xs font-extrabold text-muted-foreground">
                              {a.memberCode}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-3 text-xs font-bold text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <MapPin className="size-3.5 text-primary" />
                              {a.place}
                            </span>
                            <span>
                              {a.experienceYears} {lang === "te" ? "సం॥ అనుభవం" : "yrs exp"}
                            </span>
                            {a.qualification && <span>🎓 {a.qualification}</span>}
                          </div>
                          {a.phone && (
                            <ContactButtons
                              phone={a.phone}
                              whatsappText={`Namaste ${a.name}, this is ${member.name} regarding your application on BharoSearch Health Jobs.`}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}
      </main>
    </>
  );
}
