import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Minus, Plus } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { VoiceInput } from "@/components/VoiceInput";
import { PlacePicker } from "@/components/PlacePicker";
import { useApp } from "@/lib/app-context";
import { JOB_ROLES, isValidIndianPhone, type MemberRole } from "@/lib/domain";
import { t } from "@/lib/i18n";
import { registerMember } from "@/lib/bharosearch.functions";

export const Route = createFileRoute("/join")({
  validateSearch: (search: Record<string, unknown>): { role?: MemberRole } => {
    const r = search["role"];
    return r === "employer" || r === "seeker" ? { role: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Join — BharoSearch Health Jobs" },
      { name: "description", content: "Sign in with your phone number and Karimnagar place — no password needed." },
      { property: "og:title", content: "Join — BharoSearch Health Jobs" },
      { property: "og:description", content: "One-step phone sign-in for healthcare staff and hospitals in Karimnagar." },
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
  const [phone, setPhone] = React.useState(realMember?.phone ?? "");
  const [place, setPlace] = React.useState(realMember?.place ?? "Karimnagar Town");
  const [titles, setTitles] = React.useState<string[]>(realMember?.titles ?? []);
  const [qualification, setQualification] = React.useState(realMember?.qualification ?? "");
  const [experienceYears, setExperienceYears] = React.useState<number>(realMember?.experienceYears ?? 0);
  const [expectedSalary, setExpectedSalary] = React.useState(
    realMember?.expectedSalary != null ? String(realMember.expectedSalary) : "",
  );
  const [availableFrom, setAvailableFrom] = React.useState(realMember?.availableFrom ?? "");
  const [isAvailable, setIsAvailable] = React.useState(realMember?.isAvailable ?? true);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (search.role) setRole(search.role);
  }, [search.role]);

  const toggleTitle = (id: string) => {
    setTitles((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (demoMode) {
      toast.info(lang === "te" ? "నిజంగా చేరడానికి DEMO ఆఫ్ చేయండి" : "Turn DEMO off to save your real profile.");
      return;
    }
    if (!name.trim()) {
      toast.error(lang === "te" ? "దయచేసి పేరు నమోదు చేయండి" : "Please enter a name.");
      return;
    }
    if (!isValidIndianPhone(phone)) {
      toast.error(lang === "te" ? "సరైన 10 అంకెల ఫోన్ నంబర్ ఇవ్వండి" : "Enter a valid 10-digit mobile number.");
      return;
    }
    if (!place.trim()) {
      toast.error(lang === "te" ? "దయచేసి ఊరు / పట్టణం ఎంచుకోండి" : "Please enter your Karimnagar town or village.");
      return;
    }
    if (role === "seeker" && titles.length === 0) {
      toast.error(lang === "te" ? "కనీసం ఒక ఉద్యోగం రకం ఎంచుకోండి" : "Please pick at least one job title.");
      return;
    }
    const parsedSalary = expectedSalary.trim() ? Number(expectedSalary) : null;
    if (parsedSalary !== null && (Number.isNaN(parsedSalary) || parsedSalary < 0)) {
      toast.error(lang === "te" ? "సరైన జీతం నమోదు చేయండి" : "Enter a valid expected salary.");
      return;
    }

    setSubmitting(true);
    try {
      const saved = await registerFn({
        data: {
          deviceKey,
          role,
          name: name.trim(),
          phone: phone.trim(),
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
      await navigate({ to: "/welcome" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <AppHeader pageKey="join" />
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setRole("seeker")}
            className={`tap-target flex items-center justify-center gap-2 rounded-2xl border-2 px-3 text-base font-extrabold transition-colors ${
              role === "seeker"
                ? "border-seeker bg-seeker text-seeker-foreground"
                : "border-border bg-card text-foreground"
            }`}
          >
            <span aria-hidden="true">👩‍⚕️</span>
            <span>{t("wantJobTitle", lang)}</span>
          </button>
          <button
            type="button"
            onClick={() => setRole("employer")}
            className={`tap-target flex items-center justify-center gap-2 rounded-2xl border-2 px-3 text-base font-extrabold transition-colors ${
              role === "employer"
                ? "border-employer bg-employer text-employer-foreground"
                : "border-border bg-card text-foreground"
            }`}
          >
            <span aria-hidden="true">🏥</span>
            <span>{t("needStaffTitle", lang)}</span>
          </button>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-foreground">
            {role === "employer" ? t("joinTitleEmployer", lang) : t("joinTitleSeeker", lang)}
          </h1>
          <p className="text-sm font-semibold text-primary">✓ {t("noPasswordNote", lang)}</p>
        </div>

        <form onSubmit={handleSubmit} className="surface-card space-y-5 rounded-3xl p-5">
          <div className="space-y-2">
            <label htmlFor="join-name" className="block text-base font-extrabold text-foreground">
              {role === "employer" ? t("nameLabelEmployer", lang) : t("nameLabelSeeker", lang)} *
            </label>
            <VoiceInput
              id="join-name"
              value={name}
              onChange={setName}
              required
              placeholder={
                role === "employer"
                  ? lang === "te"
                    ? "ఉదా: శ్రీ సాయి ఆసుపత్రి"
                    : "e.g. Sri Sai Hospital"
                  : lang === "te"
                    ? "ఉదా: రాజు గౌడ్"
                    : "e.g. Raju Goud"
              }
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="join-phone" className="block text-base font-extrabold text-foreground">
              {t("phoneLabel", lang)} *
            </label>
            <VoiceInput
              id="join-phone"
              type="tel"
              digitsOnly
              maxLength={10}
              value={phone}
              onChange={setPhone}
              required
              placeholder="98480XXXXX"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="join-place" className="block text-base font-extrabold text-foreground">
              {t("placeLabel", lang)} *
            </label>
            <PlacePicker id="join-place" value={place} onChange={setPlace} required />
          </div>

          {role === "seeker" && (
            <>
              <div className="space-y-2">
                <span className="block text-base font-extrabold text-foreground">
                  {t("titlesWantedLabel", lang)} *
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {JOB_ROLES.map((item) => {
                    const picked = titles.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleTitle(item.id)}
                        className={`flex min-h-14 items-center gap-2 rounded-xl border-2 px-2.5 py-2 text-left text-xs font-extrabold transition-colors ${
                          picked
                            ? "border-seeker bg-seeker-soft text-seeker"
                            : "border-border bg-card text-foreground"
                        }`}
                      >
                        <span className="text-xl" aria-hidden="true">{item.icon}</span>
                        <span className="leading-tight">{lang === "te" ? item.nameTe : item.nameEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="join-qual" className="block text-base font-extrabold text-foreground">
                  {t("qualificationLabel", lang)}
                </label>
                <VoiceInput
                  id="join-qual"
                  value={qualification}
                  onChange={setQualification}
                  placeholder={lang === "te" ? "ఉదా: GNM, B.Sc, D.Pharm, DMLT, 10th" : "e.g. GNM, B.Sc Nursing, D.Pharm, DMLT"}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <span className="block text-base font-extrabold text-foreground">
                    {t("experienceLabel", lang)}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setExperienceYears((n) => Math.max(0, n - 1))}
                      aria-label="Decrease experience"
                      className="tap-target flex w-14 items-center justify-center rounded-xl border-2 border-border bg-secondary text-foreground"
                    >
                      <Minus className="size-6" />
                    </button>
                    <span className="min-w-14 text-center text-2xl font-extrabold text-foreground">
                      {experienceYears}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExperienceYears((n) => Math.min(45, n + 1))}
                      aria-label="Increase experience"
                      className="tap-target flex w-14 items-center justify-center rounded-xl border-2 border-border bg-secondary text-foreground"
                    >
                      <Plus className="size-6" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="join-salary" className="block text-base font-extrabold text-foreground">
                    {t("expectedSalaryLabel", lang)}
                  </label>
                  <VoiceInput
                    id="join-salary"
                    type="number"
                    digitsOnly
                    value={expectedSalary}
                    onChange={setExpectedSalary}
                    placeholder="15000"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="join-avail-date" className="block text-base font-extrabold text-foreground">
                  {t("availableFromLabel", lang)}
                </label>
                <input
                  id="join-avail-date"
                  type="date"
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                  className="tap-target w-full rounded-xl border-2 border-input bg-card px-4 text-lg font-medium text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <label className="flex min-h-16 cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-seeker-border bg-seeker-soft p-4">
                <div>
                  <span className="block text-base font-extrabold text-foreground">{t("iAmAvailable", lang)}</span>
                  <span className="block text-xs font-medium text-muted-foreground">{t("iAmAvailableHint", lang)}</span>
                </div>
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="size-7 accent-primary"
                />
              </label>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`tap-target w-full rounded-2xl px-6 text-xl font-extrabold transition-opacity disabled:opacity-60 ${
              role === "employer"
                ? "bg-employer text-employer-foreground"
                : "bg-seeker text-seeker-foreground"
            }`}
          >
            {submitting ? (lang === "te" ? "సేవ్ అవుతోంది..." : "Saving...") : t("joinSubmit", lang)}
          </button>
        </form>
      </main>
    </>
  );
}
