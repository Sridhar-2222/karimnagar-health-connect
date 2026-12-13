import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import {
  MARKETING_ROLES,
  SERVICE_ROLES,
  getRoleLabel,
  type JobRoleOption,
  type Lang,
} from "@/lib/domain";
import { tr } from "@/lib/i18n";

// Owner, 13 Dec 2026: jobs that are not health work but hospitals still need. One closed box with a
// down button; the names stay hidden until it is opened.
function Box({
  lang,
  title,
  sub,
  roles,
  to,
  highlight,
}: {
  lang: Lang;
  title: string;
  sub?: string;
  roles: readonly JobRoleOption[];
  to: "/jobs" | "/urgent";
  highlight?: boolean;
}) {
  return (
    <details className="group rounded-2xl border-2 border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span
            className={
              highlight
                ? "block text-2xl font-black uppercase leading-tight tracking-wide text-primary"
                : "block text-base font-extrabold leading-snug text-foreground"
            }
          >
            {title}
          </span>
          {sub && <span className="block text-xs font-bold text-muted-foreground">{sub}</span>}
        </span>
        <ChevronDown
          className="size-6 shrink-0 text-primary transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <ul className="grid grid-cols-3 gap-x-2 gap-y-6 px-3 pb-5 pt-2">
        {roles.map((r) => (
          <li key={r.id}>
            <Link
              to={to}
              search={{ role: r.id }}
              className="flex flex-col items-center gap-2 rounded-2xl p-1 active:scale-[0.97]"
            >
              <span
                className="flex size-[clamp(4.25rem,21vw,5.5rem)] items-center justify-center rounded-full bg-[#DDF0EA] text-[clamp(2rem,10vw,2.75rem)]"
                aria-hidden="true"
              >
                {r.icon}
              </span>
              <span className="block text-center font-extrabold leading-tight text-foreground [overflow-wrap:normal] [word-break:normal] hyphens-none text-[clamp(0.78rem,3.7vw,1rem)]">
                {getRoleLabel(r.id, lang)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ServicesBox({ lang, to = "/jobs" }: { lang: Lang; to?: "/jobs" | "/urgent" }) {
  return (
    <Box
      lang={lang}
      to={to}
      roles={SERVICE_ROLES}
      title={tr(
        lang,
        "ఆసుపత్రులకు కావాల్సిన ఇతర సేవలు (ఏసీ, ఎలక్ట్రీషియన్, ప్లంబర్…)",
        "Other services hospitals need (AC, electrician, plumber…)",
      )}
      sub={
        to === "/urgent"
          ? tr(
              lang,
              "ఎమర్జెన్సీ రిపేర్: ఏసీ, ఎలక్ట్రీషియన్, ప్లంబర్…",
              "Emergency repair: AC, electrician, plumber…",
            )
          : tr(
              lang,
              "పర్మనెంట్ ఉద్యోగం లేదా ఎమర్జెన్సీ పిలుపు",
              "Permanent jobs or emergency call-outs",
            )
      }
    />
  );
}

export function MarketingBox({ lang }: { lang: Lang }) {
  return (
    <Box
      lang={lang}
      to="/jobs"
      roles={MARKETING_ROLES}
      highlight
      title={tr(lang, "మార్కెటింగ్ & రిఫరల్స్", "Marketing & Referrals")}
      sub={tr(
        lang,
        "ఆసుపత్రులు · ఫార్మసీలు · ల్యాబ్‌లు · డయాగ్నస్టిక్స్",
        "Hospitals · Pharmacies · Labs · Diagnostics",
      )}
    />
  );
}
