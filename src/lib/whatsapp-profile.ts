import { z } from "zod";
import { JOB_ROLES } from "./domain";

const text = z.string().max(2000).nullish().transform((value) => value?.trim() ?? "");
const listText = z.union([z.string(), z.array(z.string())]).nullish().transform((value) => Array.isArray(value) ? value.join(", ").slice(0, 2000) : (value ?? "").slice(0, 2000));
export const waProfileSchema = z.object({
  code: z.string().trim().min(1).max(40),
  status: z.enum(["pending", "verified", "rejected"]),
  has_proof: z.boolean(),
  profile: z.object({
    name: text, title: text, qualification: text,
    experience_years: z.coerce.number().min(0).max(60).nullish().transform((value) => Math.floor(value ?? 0)),
    past_work: listText, skills: listText, town: text,
    expected_salary: z.coerce.number().min(0).max(500000).nullish().transform((value) => value == null ? null : Math.round(value)),
    shift: text, languages: listText,
  }),
});
export type WhatsAppProfile = z.infer<typeof waProfileSchema>;

export function parseWhatsAppProfile(value: unknown): WhatsAppProfile | null {
  const result = waProfileSchema.safeParse(value);
  return result.success ? result.data : null;
}

export function mapWhatsAppSeekerProfile(wa: WhatsAppProfile) {
  const profile = wa.profile;
  const normalized = profile.title.toLowerCase().replace(/[_\s-]+/g, " ");
  const role = JOB_ROLES.find((item) => [item.id.replace(/_/g, " "), item.nameEn.toLowerCase(), item.nameTe].includes(normalized));
  return {
    ...(profile.name ? { name: profile.name.slice(0, 100) } : {}),
    titles: [role?.id ?? "other"],
    custom_title: role ? "" : profile.title,
    qualification: profile.qualification.slice(0, 120),
    experience_years: profile.experience_years,
    place: profile.town.slice(0, 80),
    expected_salary: profile.expected_salary,
    past_work: profile.past_work, skills: profile.skills,
    preferred_shift: profile.shift, languages: profile.languages,
  };
}

export function canSubmitSeekerProof(member: { waProofStatus?: string | null | undefined; waProofOverride?: boolean | undefined }): boolean {
  // Absent wa_profile preserves the existing manual-profile flow.
  // Owner, 18 Dec 2026 (launch): signing in through the bot is enough to apply. Only a rejected proof blocks.
  return member.waProofStatus !== "rejected" || member.waProofOverride === true;
}

export function requireSeekerProof(member: Parameters<typeof canSubmitSeekerProof>[0]): void {
  if (!canSubmitSeekerProof(member)) throw new Error("Proof check pending");
}