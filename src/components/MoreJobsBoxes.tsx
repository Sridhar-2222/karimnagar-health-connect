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
}: {
  lang: Lang;
  title: string;
  sub?: string;
  roles: readonly JobRoleOption[];
  to: "/jobs" | "/urgent";
}) {
  return (
    <details className="group rounded-2xl border-2 border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-base font-extrabold leading-snug text-foreground">
            {title}
          </span>
          {sub && <span className="block text-xs font-bold text-muted-foreground">{sub}</span>}
        </span>
        <ChevronDown
          className="size-6 shrink-0 text-primary transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <ul className="grid grid-cols-1 gap-2 px-4 pb-4 sm:grid-cols-2">
        {roles.map((r) => (
          <li key={r.id}>
            <Link
              to={to}
              search={{ role: r.id }}
              className="flex min-h-12 items-center gap-2 rounded-xl border border-border px-3 text-sm font-extrabold text-foreground active:scale-[0.98]"
            >
              <span aria-hidden="true">{r.icon}</span>
              {getRoleLabel(r.id, lang)}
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
      title={tr(
        lang,
        "హాస్పిటల్ మార్కెటింగ్, ఆసుపత్రి & ఫార్మసీ రిఫరల్ ఉద్యోగాలు",
        "Hospital marketing, hospital and pharmacy referral jobs",
      )}
    />
  );
}
