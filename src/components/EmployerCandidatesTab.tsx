import * as React from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Lock, MapPin } from "lucide-react";
import { VoiceInput } from "./VoiceInput";
import { ContactButtons } from "./ContactButtons";
import { useApp } from "@/lib/app-context";
import { JOB_ROLES, getJobRole, getRoleLabel, type ApplicationStatus, type AvailableCandidate } from "@/lib/domain";
import { t } from "@/lib/i18n";
import { searchAvailableSeekers, sendCandidateInterest, updateApplicationStatus } from "@/lib/bharosearch.functions";
import { DEMO_CANDIDATES, DEMO_JOBS } from "@/lib/demo-data";

export function EmployerCandidatesTab({ onGoPostJob }: { onGoPostJob: () => void }) {
  const { lang, deviceKey, demoMode } = useApp();
  const searchFn = useServerFn(searchAvailableSeekers);
  const interestFn = useServerFn(sendCandidateInterest);
  const applicationFn = useServerFn(updateApplicationStatus);
  const [roleId, setRoleId] = React.useState("all");
  const [place, setPlace] = React.useState("");
  const [candidates, setCandidates] = React.useState<AvailableCandidate[]>([]);
  const [openJobs, setOpenJobs] = React.useState<Array<{ id: string; jobCode: string; label: string }>>([]);
  const [selectedJobId, setSelectedJobId] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [sendingId, setSendingId] = React.useState<string | null>(null);

  const loadCandidates = React.useCallback(async () => {
    if (demoMode) {
      let list = [...DEMO_CANDIDATES];
      if (roleId !== "all") list = list.filter((candidate) => candidate.titles.includes(roleId));
      if (place.trim()) {
        const query = place.trim().toLowerCase();
        list = list.filter((candidate) => candidate.place.toLowerCase().includes(query));
      }
      const jobs = DEMO_JOBS.filter((job) => job.employerId === "demo-employer-1").map((job) => ({ id: job.id, jobCode: job.jobCode, label: `${job.jobCode} · ${getJobRole(job.roleId).nameEn}` }));
      setOpenJobs(jobs);
      setSelectedJobId((current) => current || jobs[0]?.id || "");
      setCandidates(list);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await searchFn({ data: { deviceKey, roleId, place: place.trim() || undefined } });
      setOpenJobs(result.openJobs);
      setSelectedJobId((current) => result.openJobs.some((job) => job.id === current) ? current : (result.openJobs[0]?.id ?? ""));
      setCandidates(result.candidates);
    } catch (error) {
      console.error(error);
      toast.error(lang === "te" ? "అభ్యర్థులు లోడ్ కాలేదు" : "Could not load candidates.");
    } finally {
      setLoading(false);
    }
  }, [demoMode, deviceKey, lang, place, roleId, searchFn]);

  React.useEffect(() => void loadCandidates(), [loadCandidates]);

  const patchCandidate = (id: string, status: ApplicationStatus) => {
    setCandidates((previous) => previous.map((candidate) => candidate.id === id ? {
      ...candidate,
      applicationId: candidate.applicationId ?? `demo-interest-${id}`,
      applicationStatus: status,
      applicationInitiatedBy: status === "interested" ? "employer" : candidate.applicationInitiatedBy,
      name: status === "shortlisted" ? "Demo Candidate" : null,
      phone: status === "shortlisted" ? "9949012345" : null,
    } : candidate));
  };

  const handleInterested = async (candidate: AvailableCandidate) => {
    if (!selectedJobId) {
      onGoPostJob();
      return;
    }
    if (demoMode) {
      patchCandidate(candidate.id, "interested");
      toast.success(lang === "te" ? "🙋 డెమో Interested పంపబడింది" : "🙋 Demo Interested sent");
      return;
    }
    setSendingId(candidate.id);
    try {
      const result = await interestFn({ data: { deviceKey, jobId: selectedJobId, seekerId: candidate.id } });
      patchCandidate(candidate.id, result.status);
      toast.success(result.status === "applied" ? (lang === "te" ? "ఇప్పటికే దరఖాస్తు ఉంది — My Jobsలో షార్ట్‌లిస్ట్ చేయండి" : "Already applied — shortlist from My Jobs") : (lang === "te" ? "🙋 Interested పంపబడింది" : "🙋 Interested sent"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send Interested.");
    } finally {
      setSendingId(null);
    }
  };

  const handleDecline = async (candidate: AvailableCandidate) => {
    if (demoMode) {
      patchCandidate(candidate.id, "declined");
      return;
    }
    if (!candidate.applicationId) return;
    setSendingId(candidate.id);
    try {
      await applicationFn({ data: { deviceKey, applicationId: candidate.applicationId, action: "decline" } });
      patchCandidate(candidate.id, "declined");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not decline.");
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {openJobs.length === 0 && !loading && (
        <div className="tile-employer flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div className="flex items-start gap-2.5"><Lock className="mt-0.5 size-5 shrink-0 text-employer" /><p className="text-sm font-extrabold text-foreground">{lang === "te" ? "అభ్యర్థికి Interested పంపడానికి ఒక ఓపెన్ ఉద్యోగం పోస్ట్ చేయండి." : "Post an open job before sending Interested to a candidate."}</p></div>
          <button type="button" onClick={onGoPostJob} className="min-h-11 rounded-xl bg-employer px-4 text-sm font-extrabold text-employer-foreground">{t("postJobTab", lang)}</button>
        </div>
      )}

      <div className="surface-card grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2">
        <select aria-label={t("allRoles", lang)} value={roleId} onChange={(event) => setRoleId(event.target.value)} className="tap-target w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground">
          <option value="all">{t("allRoles", lang)}</option>
          {JOB_ROLES.map((role) => <option key={role.id} value={role.id}>{role.icon} {lang === "te" ? role.nameTe : role.nameEn}</option>)}
        </select>
        <VoiceInput value={place} onChange={setPlace} placeholder={lang === "te" ? "ఊరు వెతకండి..." : "Filter by place..."} />
        {openJobs.length > 0 && (
          <select aria-label={lang === "te" ? "ఏ ఉద్యోగం కోసం Interested" : "Job for Interested request"} value={selectedJobId} onChange={(event) => setSelectedJobId(event.target.value)} className="tap-target w-full rounded-xl border-2 border-input bg-card px-3 text-sm font-bold text-foreground sm:col-span-2">
            {openJobs.map((job) => <option key={job.id} value={job.id}>{job.label}</option>)}
          </select>
        )}
        <p className="flex items-center gap-2 text-xs font-bold text-muted-foreground sm:col-span-2"><Lock className="size-4 text-primary" />{lang === "te" ? "అభ్యర్థి Accept చేసే వరకు పేరు మరియు ఫోన్ దాగి ఉంటాయి" : "Name and phone stay hidden until the candidate Accepts"}</p>
      </div>

      {loading ? <p className="py-8 text-center font-bold text-muted-foreground">{lang === "te" ? "వెతుకుతున్నాము..." : "Loading candidates..."}</p> : candidates.length === 0 ? (
        <div className="surface-card rounded-3xl p-8 text-center"><p className="text-base font-extrabold text-foreground">{lang === "te" ? "సిద్ధంగా ఉన్న సిబ్బంది ఇంకా లేరు" : "No available candidates match right now"}</p></div>
      ) : (
        <div className="space-y-3">
          {candidates.map((candidate) => (
            <article key={candidate.id} className="surface-card space-y-3 rounded-3xl p-5">
              <div className="flex items-start justify-between gap-2">
                <div><h3 className="text-xl font-extrabold text-foreground">{candidate.name ?? candidate.candidateCode}</h3><p className="text-sm font-bold text-primary">{candidate.titles.map((id) => `${getJobRole(id).icon} ${getRoleLabel(id, lang)}`).join(" · ")}</p>{candidate.name && <p className="text-xs font-bold text-muted-foreground">{candidate.candidateCode}</p>}</div>
                <span className="rounded-lg bg-secondary px-2.5 py-1 font-display text-xs font-extrabold text-secondary-foreground">{candidate.applicationStatus === "shortlisted" ? "✅ Match" : candidate.candidateCode}</span>
              </div>
              <div className="flex flex-wrap gap-3 text-sm font-bold text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="size-4 text-primary" />{candidate.place}</span>
                <span>{candidate.experienceYears} {lang === "te" ? "సం॥ అనుభవం" : "yrs exp"}</span>
                {candidate.qualification && <span>🎓 {candidate.qualification}</span>}
                {candidate.expectedSalary != null && <span>₹{candidate.expectedSalary.toLocaleString("en-IN")}/mo</span>}
                {candidate.availableFrom && <span>📅 {candidate.availableFrom}</span>}
                {Boolean(candidate.ratingCount) && <span>⭐ {candidate.ratingAvg} ({candidate.ratingCount})</span>}
              </div>
              {candidate.phone && candidate.name ? <ContactButtons phone={candidate.phone} whatsappText={`Namaste ${candidate.name}, regarding your accepted Interested request on BharoSearch Health Jobs.`} /> : candidate.applicationStatus === "interested" ? (
                <p className="rounded-xl bg-employer-soft p-3 text-center text-sm font-extrabold text-employer">🙋 {lang === "te" ? "Interested పంపారు — Accept కోసం వేచి ఉండండి" : "Interested sent — waiting for Accept"}</p>
              ) : candidate.applicationStatus === "applied" ? (
                <p className="rounded-xl bg-seeker-soft p-3 text-center text-sm font-extrabold text-seeker">{lang === "te" ? "ఇప్పటికే దరఖాస్తు ఉంది — My Jobsలో షార్ట్‌లిస్ట్ చేయండి" : "Already applied — shortlist from My Jobs"}</p>
              ) : (
                <button type="button" disabled={sendingId === candidate.id || openJobs.length === 0} onClick={() => void handleInterested(candidate)} className="tap-target w-full rounded-2xl bg-employer px-4 text-lg font-extrabold text-employer-foreground disabled:opacity-60">🙋 {lang === "te" ? "Interested పంపండి" : "Send Interested"}</button>
              )}
              {candidate.applicationStatus && candidate.applicationStatus !== "declined" && <button type="button" onClick={() => void handleDecline(candidate)} className="min-h-10 w-full text-xs font-bold text-muted-foreground underline">{lang === "te" ? "తిరస్కరించండి" : "Decline"}</button>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
