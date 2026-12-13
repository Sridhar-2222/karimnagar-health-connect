import { MAIN_ROLES, MARKETING_ROLES, SERVICE_ROLES, getRoleLabel, type Lang } from "@/lib/domain";
import { tr } from "@/lib/i18n";

/** <option>s for every role picker: health roles first; non-health services and marketing/referral
 *  jobs sit in their own groups inside the same dropdown (owner, 13 Dec 2026). */
export function RoleOptions({ lang }: { lang: Lang }) {
  return (
    <>
      {MAIN_ROLES.map((r) => (
        <option key={r.id} value={r.id}>
          {r.icon} {getRoleLabel(r.id, lang)}
        </option>
      ))}
      <optgroup
        label={tr(
          lang,
          "ఆసుపత్రులకు కావాల్సిన ఇతర సేవలు (ఏసీ, ఎలక్ట్రీషియన్, ప్లంబర్…)",
          "Other services hospitals need (AC, electrician, plumber…)",
        )}
      >
        {SERVICE_ROLES.map((r) => (
          <option key={r.id} value={r.id}>
            {r.icon} {getRoleLabel(r.id, lang)}
          </option>
        ))}
      </optgroup>
      <optgroup
        label={tr(
          lang,
          "హాస్పిటల్ మార్కెటింగ్, ఆసుపత్రి & ఫార్మసీ రిఫరల్ ఉద్యోగాలు",
          "Hospital marketing, hospital and pharmacy referral jobs",
        )}
      >
        {MARKETING_ROLES.map((r) => (
          <option key={r.id} value={r.id}>
            {r.icon} {getRoleLabel(r.id, lang)}
          </option>
        ))}
      </optgroup>
    </>
  );
}
