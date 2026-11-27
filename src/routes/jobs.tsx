import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Bell, CheckCircle2, MapPin, Calendar, Briefcase, GraduationCap } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { VoiceInput } from "@/components/VoiceInput";
import { ContactButtons } from "@/components/ContactButtons";
import { useApp } from "@/lib/app-context";
import {
  JOB_ROLES,
  getJobRole,
  getPlaceDistanceKm,
  getRoleLabel,
  type JobListing,
} from "@/lib/domain";
import { shiftLabel, t } from "@/lib/i18n";
import { applyToJob, listOpenJobs, updateSeekerAvailability } from "@/lib/bharosearch.functions";
import { DEMO_JOBS } from "@/lib/demo-data";

export const Route = createFileRoute("/jobs")({
  validateSearch: (search: Record<string, unknown>): { role?: string } => {
    const r = typeof search["role"] === "string" && search["role"].trim() ? search["role"].trim() : undefined;
    return r ? { role: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Healthcare Jobs in Karimnagar — BharoSearch" },
      { name: "description", content: "Browse open hospital, clinic, and pharmacy jobs across Karimnagar district." },
      { property: "og:title", content: "Healthcare Jobs in Karimnagar — BharoSearch" },
      { property: "og:description", content: "Browse open healthcare jobs in Karimnagar district and apply in one tap." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JobsPage,
});

function JobsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const {
    lang,
    deviceKey,
    member,
    setRealMember,
    demoMode,
    pushEnabled,
    enablePushAlerts,
  } = useApp();

  const listJobsFn = useServerFn(listOpenJobs);
  const applyFn = useServerFn(applyToJob);
  const availFn = useServerFn(updateSeekerAvailability);

  const [roleFilter, setRoleFilter] = React.useState(search.role ?? "all");
  const [placeFilter, setPlaceFilter] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"nearest" | "newest">("nearest");
  const [jobs, setJobs] = React.useState<JobListing[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [applyingId, setApplyingId] = React.useState<string | null>(null);
  const [demoAppliedIds, setDemoAppliedIds] = React.useState<string[]>([]);
  const [demoAvailable, setDemoAvailable] = React.useState(true);
  const [savingAvail, setSavingAvail] = React.useState(false);

  React.useEffect(() => {
    setRoleFilter(search.role ?? "all");
  }, [search.role]);

  const loadJobs = React.useCallback(async () => {
    if (demoMode) {
      const refPlace = placeFilter.trim() || member?.place || "Karimnagar Town";
      let list = DEMO_JOBS.map((j) => ({
        ...j,
        appliedByMe: demoAppliedIds.includes(j.id),
      }));
      if (roleFilter !== "all") list = list.filter((j) => j.roleId === roleFilter);
      if (placeFilter.trim()) {
        const q = placeFilter.trim().toLowerCase();
        list = list.filter((j) => j.place.toLowerCase().includes(q));
      }
      if (sortBy === "nearest") {
        list.sort((a, b) => getPlaceDistanceKm(a.place, refPlace) - getPlaceDistanceKm(b.place, refPlace));
      } else {
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      }
      setJobs(list);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await listJobsFn({
        data: {
          deviceKey: deviceKey || undefined,
          roleId: roleFilter,
          place: placeFilter.trim() || undefined,
          sortBy,
        },
      });
      setJobs(res.jobs);
    } catch (err) {
      console.error(err);
      toast.error(lang === "te" ? "ఉద్యోగాలు లోడ్ కాలేదు" : "Could not load jobs.");
    } finally {
      setLoading(false);
    }
  }, [demoAppliedIds, demoMode, deviceKey, lang, listJobsFn, member?.place, placeFilter, roleFilter, sortBy]);

  React.useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const handleApply = async (job: JobListing) => {
    if (demoMode) {
      setDemoAppliedIds((prev) => (prev.includes(job.id) ? prev : [...prev, job.id]));
      toast.success(lang === "te" ? "🙋 డెమో దరఖాస్తు పంపబడింది!" : "🙋 Demo application sent!");
      return;
    }
    if (!member || member.role !== "seeker") {
      await navigate({ to: "/join", search: { role: "seeker" } });
      return;
    }
    setApplyingId(job.id);
    try {
      await applyFn({ data: { deviceKey, jobId: job.id } });
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, appliedByMe: true } : j)));
      toast.success(lang === "te" ? "🙋 దరఖాస్తు ఆసుపత్రికి వెళ్ళింది!" : "🙋 Application sent to employer!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not apply.");
    } finally {
      setApplyingId(null);
    }
  };

  const handleToggleAvailable = async () => {
    if (demoMode) {
      setDemoAvailable((v) => !v);
      toast.success(lang === "te" ? "సిద్ధత అప్‌డేట్ అయింది" : "Availability updated");
      return;
    }
    if (!member || member.role !== "seeker") return;
    setSavingAvail(true);
    try {
      const updated = await availFn({
        data: { deviceKey, isAvailable: !member.isAvailable },
      });
      setRealMember(updated);
      toast.success(
        updated.isAvailable
          ? lang === "te"
            ? "✓ ఇప్పుడు ఆసుపత్రులు మిమ్మల్ని చూడగలరు"
            : "✓ Hospitals can now find and call you"
          : lang === "te"
            ? "సిద్ధత ఆఫ్ చేయబడింది"
            : "Availability turned off",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update.");
    } finally {
      setSavingAvail(false);
    }
  };

  const isAvailableNow = demoMode ? demoAvailable : Boolean(member?.isAvailable);

  return (
    <>
      <AppHeader pageKey="jobs" />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-5">
        {member?.role === "seeker" ? (
          <section className="surface-card space-y-3 rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-base font-extrabold text-foreground">{t("iAmAvailable", lang)}</p>
                <p className="text-xs font-medium text-muted-foreground">{t("iAmAvailableHint", lang)}</p>
              </div>
              <button
                type="button"
                disabled={savingAvail}
                onClick={() => void handleToggleAvailable()}
                className={`min-h-12 rounded-xl border-2 px-4 text-sm font-extrabold transition-colors ${
                  isAvailableNow
                    ? "border-seeker bg-seeker text-seeker-foreground"
                    : "border-border bg-secondary text-secondary-foreground"
                }`}
              >
                {isAvailableNow
                  ? lang === "te"
                    ? "✓ సిద్ధంగా ఉన్నాను"
                    : "✓ Available ON"
                  : lang === "te"
                    ? "ఆఫ్‌లో ఉంది"
                    : "Available OFF"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => void enablePushAlerts()}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-seeker-border bg-seeker-soft px-3 text-sm font-extrabold text-seeker"
            >
              <Bell className="size-4" />
              <span>{pushEnabled ? t("alertsOn", lang) : t("enableAlerts", lang)}</span>
            </button>
          </section>
        ) : (
          <section className="tile-seeker flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <p className="text-sm font-extrabold text-foreground">
              {lang === "te"
                ? "దరఖాస్తు చేయడానికి మరియు ఫోన్ నంబర్లు చూడడానికి చేరండి"
                : "Join as a job seeker to apply & see hospital phone numbers"}
            </p>
            <Link
              to="/join"
              search={{ role: "seeker" }}
              className="flex min-h-12 items-center rounded-xl bg-seeker px-4 text-sm font-extrabold text-seeker-foreground"
            >
              👩‍⚕️ {t("joinSubmit", lang)}
            </Link>
          </section>
        )}

        <section className="surface-card space-y-3 rounded-2xl p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              aria-label={t("allRoles", lang)}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="tap-target w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground focus:border-primary focus:outline-none"
            >
              <option value="all">{t("allRoles", lang)}</option>
              {JOB_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.icon} {lang === "te" ? r.nameTe : r.nameEn}
                </option>
              ))}
            </select>

            <VoiceInput
              value={placeFilter}
              onChange={setPlaceFilter}
              ariaLabel={t("allPlaces", lang)}
              placeholder={lang === "te" ? "ఊరు వెతకండి (కరీంనగర్...)" : "Filter by town (Karimnagar...)"}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSortBy("nearest")}
              className={`min-h-12 rounded-xl border-2 text-sm font-extrabold ${
                sortBy === "nearest"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-secondary text-secondary-foreground"
              }`}
            >
              📍 {t("nearestFirst", lang)}
            </button>
            <button
              type="button"
              onClick={() => setSortBy("newest")}
              className={`min-h-12 rounded-xl border-2 text-sm font-extrabold ${
                sortBy === "newest"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-secondary text-secondary-foreground"
              }`}
            >
              🆕 {t("newestFirst", lang)}
            </button>
          </div>
        </section>

        {loading ? (
          <p className="py-10 text-center text-base font-bold text-muted-foreground">
            {lang === "te" ? "ఉద్యోగాలు వెతుకుతున్నాము..." : "Loading jobs..."}
          </p>
        ) : jobs.length === 0 ? (
          <div className="surface-card space-y-2 rounded-3xl p-8 text-center">
            <p className="text-3xl" aria-hidden="true">🏥</p>
            <p className="text-lg font-extrabold text-foreground">
              {lang === "te" ? "ప్రస్తుతం ఈ ఫిల్టర్‌లో ఖాళీలు లేవు" : "No open jobs match right now"}
            </p>
            <p className="text-sm font-medium text-muted-foreground">
              {lang === "te"
                ? "అన్ని ఉద్యోగాలు చూడడానికి ఫిల్టర్ మార్చండి లేదా అలర్ట్ ఆన్ చేయండి."
                : "Try selecting All roles, or turn on alerts to hear as soon as a hospital posts."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => {
              const role = getJobRole(job.roleId);
              const title = job.customTitle.trim() || getRoleLabel(job.roleId, lang);
              return (
                <article key={job.id} className="surface-card space-y-4 rounded-3xl p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-seeker-soft text-3xl" aria-hidden="true">
                        {role.icon}
                      </span>
                      <div>
                        <h2 className="text-xl font-extrabold leading-tight text-foreground">{title}</h2>
                        <p className="mt-0.5 text-base font-bold text-primary">{job.employerName}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-xl bg-accent px-3 py-1 text-xs font-extrabold text-accent-foreground">
                      {job.postsCount} {lang === "te" ? "పోస్టులు" : job.postsCount === 1 ? "post" : "posts"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-background p-3.5 text-sm font-bold text-foreground">
                    <div>
                      ₹{job.salaryMin.toLocaleString("en-IN")} – ₹{job.salaryMax.toLocaleString("en-IN")}
                      <span className="text-xs font-medium text-muted-foreground">/{lang === "te" ? "నెల" : "mo"}</span>
                    </div>
                    <div>{shiftLabel(job.shift, lang)}</div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="size-4 shrink-0 text-primary" />
                      <span className="truncate">{job.place}</span>
                    </div>
                    {job.lastDate && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="size-4 shrink-0 text-employer" />
                        <span>{job.lastDate}</span>
                      </div>
                    )}
                    {job.experience && (
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{job.experience}</span>
                      </div>
                    )}
                    {job.qualification && (
                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{job.qualification}</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={job.appliedByMe || applyingId === job.id}
                      onClick={() => void handleApply(job)}
                      className={`tap-target flex w-full items-center justify-center gap-2 rounded-2xl px-5 text-lg font-extrabold transition-colors ${
                        job.appliedByMe
                          ? "border-2 border-seeker-border bg-seeker-soft text-seeker"
                          : "bg-seeker text-seeker-foreground hover:opacity-95"
                      }`}
                    >
                      {job.appliedByMe ? (
                        <>
                          <CheckCircle2 className="size-5" />
                          <span>{t("applied", lang)}</span>
                        </>
                      ) : (
                        <span>{t("applyNow", lang)}</span>
                      )}
                    </button>

                    {job.employerPhone && (
                      <ContactButtons
                        phone={job.employerPhone}
                        whatsappText={`Namaste ${job.employerName}, I saw the ${role.nameEn} job on BharoSearch Health Jobs (Karimnagar).`}
                      />
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
