import * as React from "react";
import { useServerFn } from "@tanstack/react-start";
import { Lock, MapPin } from "lucide-react";
import { VoiceInput } from "./VoiceInput";
import { ContactButtons } from "./ContactButtons";
import { useApp } from "@/lib/app-context";
import { JOB_ROLES, getJobRole, getRoleLabel, type AvailableCandidate } from "@/lib/domain";
import { t } from "@/lib/i18n";
import { searchAvailableSeekers } from "@/lib/bharosearch.functions";
import { DEMO_CANDIDATES } from "@/lib/demo-data";

export function EmployerCandidatesTab({ onGoPostJob }: { onGoPostJob: () => void }) {
  const { lang, deviceKey, demoMode } = useApp();
  const searchFn = useServerFn(searchAvailableSeekers);

  const [roleId, setRoleId] = React.useState("all");
  const [place, setPlace] = React.useState("");
  const [candidates, setCandidates] = React.useState<AvailableCandidate[]>([]);
  const [hasOpenJob, setHasOpenJob] = React.useState(true);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (demoMode) {
      let list = [...DEMO_CANDIDATES];
      if (roleId !== "all") list = list.filter((c) => c.titles.includes(roleId));
      if (place.trim()) {
        const q = place.trim().toLowerCase();
        list = list.filter((c) => c.place.toLowerCase().includes(q));
      }
      setHasOpenJob(true);
      setCandidates(list);
      setLoading(false);
      return;
    }
    setLoading(true);
    void searchFn({ data: { deviceKey, roleId, place: place.trim() || undefined } })
      .then((res) => {
        setHasOpenJob(res.hasOpenJob);
        setCandidates(res.candidates);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [demoMode, deviceKey, place, roleId, searchFn]);

  return (
    <div className="space-y-4">
      {!hasOpenJob && (
        <div className="tile-employer flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 size-5 shrink-0 text-employer" />
            <p className="text-sm font-extrabold text-foreground">
              {lang === "te"
                ? "అభ్యర్థుల ఫోన్ నంబర్లు చూడడానికి కనీసం ఒక ఓపెన్ ఉద్యోగం పోస్ట్ చేయండి."
                : "Post an open job to unlock candidate phone numbers."}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoPostJob}
            className="min-h-11 rounded-xl bg-employer px-4 text-sm font-extrabold text-employer-foreground"
          >
            {t("postJobTab", lang)}
          </button>
        </div>
      )}

      <div className="surface-card grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2">
        <select
          aria-label={t("allRoles", lang)}
          value={roleId}
          onChange={(e) => setRoleId(e.target.value)}
          className="tap-target w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground"
        >
          <option value="all">{t("allRoles", lang)}</option>
          {JOB_ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.icon} {lang === "te" ? r.nameTe : r.nameEn}
            </option>
          ))}
        </select>
        <VoiceInput
          value={place}
          onChange={setPlace}
          placeholder={lang === "te" ? "ఊరు వెతకండి..." : "Filter by place..."}
        />
      </div>

      {loading ? (
        <p className="py-8 text-center font-bold text-muted-foreground">
          {lang === "te" ? "వెతుకుతున్నాము..." : "Loading candidates..."}
        </p>
      ) : candidates.length === 0 ? (
        <div className="surface-card rounded-3xl p-8 text-center">
          <p className="text-base font-extrabold text-foreground">
            {lang === "te" ? "సిద్ధంగా ఉన్న సిబ్బంది ఇంకా లేరు" : "No available candidates match right now"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {candidates.map((c) => (
            <article key={c.id} className="surface-card space-y-3 rounded-3xl p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xl font-extrabold text-foreground">{c.name}</h3>
                  <p className="text-sm font-bold text-primary">
                    {c.titles.map((id) => `${getJobRole(id).icon} ${getRoleLabel(id, lang)}`).join(" · ")}
                  </p>
                </div>
                <span className="rounded-lg bg-secondary px-2.5 py-1 font-display text-xs font-extrabold text-secondary-foreground">
                  {c.memberCode}
                </span>
              </div>
              <div className="flex flex-wrap gap-3 text-sm font-bold text-muted-foreground">
                <span className="flex items-center gap-1">
                  <MapPin className="size-4 text-primary" />
                  {c.place}
                </span>
                <span>
                  {c.experienceYears} {lang === "te" ? "సం॥ అనుభవం" : "yrs exp"}
                </span>
                {c.qualification && <span>🎓 {c.qualification}</span>}
                {c.expectedSalary != null && <span>₹{c.expectedSalary.toLocaleString("en-IN")}/mo</span>}
                {c.availableFrom && <span>📅 {c.availableFrom}</span>}
              </div>
              {c.phone ? (
                <ContactButtons
                  phone={c.phone}
                  whatsappText={`Namaste ${c.name}, we found your profile on BharoSearch Health Jobs (Karimnagar) and have a healthcare opening.`}
                />
              ) : (
                <p className="rounded-xl bg-muted px-3 py-2 text-xs font-bold text-muted-foreground">
                  🔒 {lang === "te" ? "ఫోన్ నంబర్ చూడడానికి ఓపెన్ ఉద్యోగం అవసరం" : "Phone hidden until you have an open job"}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}