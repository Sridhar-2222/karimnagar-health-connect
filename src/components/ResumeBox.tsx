import * as React from "react";
import type { Lang, MemberProfile } from "@/lib/domain";
import { getRoleLabel } from "@/lib/domain";
import { tr } from "@/lib/i18n";

// Owner, 19 Dec 2026: a resume maker hidden behind fold-out buttons, no explaining text.
// People type straight into the sheet; every box can be resized. Kept on this phone only.
const FIELDS = [
  ["name", "పేరు", "Name"],
  ["phone", "ఫోన్", "Phone"],
  ["town", "ఊరు", "Town"],
  ["job", "ఉద్యోగం", "Job wanted"],
  ["education", "చదువు", "Education"],
  ["experience", "అనుభవం", "Experience"],
  ["skills", "నైపుణ్యాలు", "Skills"],
] as const;
type Key = (typeof FIELDS)[number][0];
const STORE = "hj-resume-v1";

function fromMember(m: MemberProfile | null, lang: Lang): Record<Key, string> {
  return {
    name: m?.name ?? "",
    phone: m?.phone ?? "",
    town: m?.place ?? "",
    job: m?.titles?.map((id) => getRoleLabel(id, lang)).join(", ") ?? "",
    education: m?.qualification ?? "",
    experience: [m?.experienceYears ? `${m.experienceYears} years` : "", m?.pastWork ?? ""].filter(Boolean).join("\n"),
    skills: m?.skills ?? "",
  };
}

export function ResumeBox({ lang, member }: { lang: Lang; member: MemberProfile | null }) {
  const [data, setData] = React.useState<Record<Key, string>>(() => fromMember(member, lang));

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(STORE);
      if (saved) setData((d) => ({ ...d, ...JSON.parse(saved) }));
    } catch {
      /* ignore */
    }
  }, []);

  const set = (k: Key, v: string) =>
    setData((d) => {
      const next = { ...d, [k]: v };
      try {
        localStorage.setItem(STORE, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });

  const print = () => {
    document.body.classList.add("print-resume");
    window.print();
    setTimeout(() => document.body.classList.remove("print-resume"), 500);
  };

  return (
    <details className="surface-card rounded-2xl p-4">
      <summary className="cursor-pointer list-none text-base font-extrabold text-foreground">
        {tr(lang, "రెజ్యూమ్ కావాలా?", "Want a resume?")} ▼
      </summary>
      <details className="mt-3">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center rounded-xl bg-primary px-4 text-base font-extrabold text-primary-foreground">
          {tr(lang, "రెజ్యూమ్ తయారు చేయండి", "Make resume")} ▼
        </summary>
        <div id="resume-sheet" className="mt-3 space-y-3 rounded-xl bg-white p-4 text-foreground">
          {FIELDS.map(([k, te, en]) => (
            <label key={k} className="block space-y-1">
              <span className="block text-sm font-extrabold">{tr(lang, te, en)}</span>
              <textarea
                value={data[k]}
                onChange={(e) => set(k, e.target.value)}
                rows={k === "experience" || k === "skills" ? 3 : 1}
                className={`w-full resize rounded-lg border border-border bg-white px-3 py-2 font-semibold focus:border-primary focus:outline-none ${k === "name" ? "text-xl" : "text-base"}`}
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={print}
          className="mt-3 min-h-12 w-full rounded-xl bg-whatsapp text-base font-extrabold text-whatsapp-foreground"
        >
          {tr(lang, "PDF సేవ్ చేయండి", "Save PDF")}
        </button>
      </details>
    </details>
  );
}
