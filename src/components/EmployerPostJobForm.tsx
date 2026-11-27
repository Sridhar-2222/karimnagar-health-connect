import * as React from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Minus, Plus } from "lucide-react";
import { VoiceInput } from "./VoiceInput";
import { PlacePicker } from "./PlacePicker";
import { useApp } from "@/lib/app-context";
import { JOB_ROLES, type JobShift } from "@/lib/domain";
import { shiftLabel, t } from "@/lib/i18n";
import { createJob } from "@/lib/bharosearch.functions";

interface EmployerPostJobFormProps {
  defaultPlace: string;
  onPosted: () => void;
}

export function EmployerPostJobForm({ defaultPlace, onPosted }: EmployerPostJobFormProps) {
  const { lang, deviceKey, demoMode } = useApp();
  const createJobFn = useServerFn(createJob);

  const [roleId, setRoleId] = React.useState("staff_nurse_female");
  const [customTitle, setCustomTitle] = React.useState("");
  const [postsCount, setPostsCount] = React.useState(1);
  const [salaryMin, setSalaryMin] = React.useState("12000");
  const [salaryMax, setSalaryMax] = React.useState("18000");
  const [shift, setShift] = React.useState<JobShift>("day");
  const [experience, setExperience] = React.useState("");
  const [qualification, setQualification] = React.useState("");
  const [place, setPlace] = React.useState(defaultPlace || "Karimnagar Town");
  const [lastDate, setLastDate] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (demoMode) {
      toast.info(lang === "te" ? "నిజంగా పోస్ట్ చేయడానికి DEMO ఆఫ్ చేయండి" : "Turn DEMO off to post a live job.");
      return;
    }
    const minVal = Number(salaryMin);
    const maxVal = Number(salaryMax);
    if (Number.isNaN(minVal) || Number.isNaN(maxVal) || minVal < 0 || maxVal < minVal) {
      toast.error(lang === "te" ? "సరైన జీతం నమోదు చేయండి" : "Enter a valid salary range (max ≥ min).");
      return;
    }
    if (!place.trim()) {
      toast.error(lang === "te" ? "ఊరు / పట్టణం నమోదు చేయండి" : "Enter the Karimnagar place.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await createJobFn({
        data: {
          deviceKey,
          roleId,
          customTitle: roleId === "other" ? customTitle.trim() : "",
          postsCount,
          salaryMin: minVal,
          salaryMax: maxVal,
          shift,
          experience: experience.trim(),
          qualification: qualification.trim(),
          place: place.trim(),
          lastDate: lastDate || null,
        },
      });
      toast.success(
        lang === "te"
          ? `✓ ఉద్యోగం పోస్ట్ అయింది! (${res.notifiedSeekers} మందికి అలర్ట్ వెళ్ళింది)`
          : `✓ Job posted! (${res.notifiedSeekers} alert${res.notifiedSeekers === 1 ? "" : "s"} sent)`,
      );
      onPosted();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not post job.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="surface-card space-y-5 rounded-3xl p-5">
      <div className="space-y-2">
        <label htmlFor="post-role" className="block text-base font-extrabold text-foreground">
          {lang === "te" ? "ఉద్యోగం రకం" : "Job title"} *
        </label>
        <select
          id="post-role"
          value={roleId}
          onChange={(e) => setRoleId(e.target.value)}
          className="tap-target w-full rounded-xl border-2 border-input bg-card px-4 text-lg font-bold text-foreground focus:border-primary focus:outline-none"
        >
          {JOB_ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.icon} {lang === "te" ? r.nameTe : r.nameEn}
            </option>
          ))}
        </select>
      </div>

      {roleId === "other" && (
        <div className="space-y-2">
          <label htmlFor="post-custom" className="block text-base font-extrabold text-foreground">
            {lang === "te" ? "ఉద్యోగం పేరు" : "Specify job title"}
          </label>
          <VoiceInput id="post-custom" value={customTitle} onChange={setCustomTitle} required />
        </div>
      )}

      <div className="space-y-2">
        <span className="block text-base font-extrabold text-foreground">{t("postsCount", lang)}</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPostsCount((n) => Math.max(1, n - 1))}
            aria-label="Decrease posts"
            className="tap-target flex w-14 items-center justify-center rounded-xl border-2 border-border bg-secondary"
          >
            <Minus className="size-6" />
          </button>
          <span className="min-w-12 text-center text-2xl font-extrabold text-foreground">{postsCount}</span>
          <button
            type="button"
            onClick={() => setPostsCount((n) => Math.min(100, n + 1))}
            aria-label="Increase posts"
            className="tap-target flex w-14 items-center justify-center rounded-xl border-2 border-border bg-secondary"
          >
            <Plus className="size-6" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="post-smin" className="block text-base font-extrabold text-foreground">
            {t("salaryMin", lang)} *
          </label>
          <VoiceInput id="post-smin" type="number" digitsOnly value={salaryMin} onChange={setSalaryMin} required />
        </div>
        <div className="space-y-2">
          <label htmlFor="post-smax" className="block text-base font-extrabold text-foreground">
            {t("salaryMax", lang)} *
          </label>
          <VoiceInput id="post-smax" type="number" digitsOnly value={salaryMax} onChange={setSalaryMax} required />
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-base font-extrabold text-foreground">{t("shiftLabel", lang)}</span>
        <div className="grid grid-cols-3 gap-2">
          {(["day", "night", "rotating"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setShift(opt)}
              className={`min-h-14 rounded-xl border-2 px-2 text-xs font-extrabold sm:text-sm ${
                shift === opt
                  ? "border-employer bg-employer text-employer-foreground"
                  : "border-border bg-card text-foreground"
              }`}
            >
              {shiftLabel(opt, lang)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="post-exp" className="block text-base font-extrabold text-foreground">
            {lang === "te" ? "అనుభవం" : "Experience"}
          </label>
          <VoiceInput
            id="post-exp"
            value={experience}
            onChange={setExperience}
            placeholder={lang === "te" ? "ఉదా: 1-2 సంవత్సరాలు / ఫ్రెషర్" : "e.g. 1-2 years / Fresher"}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="post-qual" className="block text-base font-extrabold text-foreground">
            {t("qualificationLabel", lang)}
          </label>
          <VoiceInput
            id="post-qual"
            value={qualification}
            onChange={setQualification}
            placeholder={lang === "te" ? "ఉదా: GNM / D.Pharm / DMLT" : "e.g. GNM / D.Pharm / DMLT"}
          />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="post-place" className="block text-base font-extrabold text-foreground">
          {t("placeLabel", lang)} *
        </label>
        <PlacePicker id="post-place" value={place} onChange={setPlace} required />
      </div>

      <div className="space-y-2">
        <label htmlFor="post-lastdate" className="block text-base font-extrabold text-foreground">
          {t("lastDateLabel", lang)}
        </label>
        <input
          id="post-lastdate"
          type="date"
          value={lastDate}
          onChange={(e) => setLastDate(e.target.value)}
          className="tap-target w-full rounded-xl border-2 border-input bg-card px-4 text-lg font-medium text-foreground focus:border-primary focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="tap-target w-full rounded-2xl bg-employer px-6 text-xl font-extrabold text-employer-foreground transition-opacity disabled:opacity-60"
      >
        {submitting ? (lang === "te" ? "పోస్ట్ అవుతోంది..." : "Posting...") : t("postJobSubmit", lang)}
      </button>
    </form>
  );
}
