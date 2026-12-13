import type { Lang, MemberProfile } from "@/lib/domain";
import { tr } from "@/lib/i18n";

export function WhatsAppProofBadge({ member, lang }: { member: MemberProfile; lang: Lang }) {
  if (member.role !== "seeker" || !member.waCode) return null;
  const approved = member.waProofStatus === "verified" || member.waProofOverride;
  const label = approved ? (tr(lang, "✅ ధృవీకరించబడింది", "✅ Verified"))
    : member.waProofStatus === "rejected" ? (tr(lang, "🪪 రుజువు తిరస్కరించబడింది", "🪪 Proof rejected"))
    : member.waHasProof ? (tr(lang, "🪪 రుజువు అందింది — పరిశీలనలో ఉంది", "🪪 Proof received – checking"))
    : (tr(lang, "🪪 రుజువు పరిశీలన పెండింగ్", "🪪 Proof check pending"));
  return <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold"><span className="text-primary">{member.waCode}</span><span className="rounded-lg border border-seeker-border bg-seeker-soft px-3 py-2 text-seeker">{label}</span></div>;
}