import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { MemberProfile } from "./domain";
import { sha256Hex } from "./web-push.server";

export interface MemberRow {
  id: string;
  role: string;
  member_code: string;
  public_seq: number;
  name: string;
  phone: string;
  phone_verified_at: string | null;
  wa_code: string | null;
  wa_proof_status: string | null;
  wa_has_proof: boolean;
  wa_proof_override: boolean;
  custom_title: string;
  past_work: string;
  skills: string;
  preferred_shift: string;
  languages: string;
  employer_type: string;
  place: string;
  titles: string[];
  qualification: string;
  experience_years: number;
  expected_salary: number | null;
  available_from: string | null;
  is_available: boolean;
  available_today_date: string | null;
  available_today_titles: string[];
  available_today_place: string;
  created_at: string;
}

export const MEMBER_SELECT =
  "id, role, member_code, public_seq, name, phone, phone_verified_at, wa_code, wa_proof_status, wa_has_proof, wa_proof_override, custom_title, past_work, skills, preferred_shift, languages, employer_type, place, titles, qualification, experience_years, expected_salary, available_from, is_available, available_today_date, available_today_titles, available_today_place, created_at";

export function mapMemberRow(row: MemberRow): MemberProfile {
  return {
    id: row.id,
    role: row.role === "employer" ? "employer" : "seeker",
    memberCode: row.member_code,
    publicSeq: row.public_seq,
    name: row.name,
    phone: row.phone,
    whatsappVerified: Boolean(row.phone_verified_at),
    waCode: row.wa_code,
    waProofStatus: row.wa_proof_status === "pending" || row.wa_proof_status === "verified" || row.wa_proof_status === "rejected" ? row.wa_proof_status : null,
    waHasProof: row.wa_has_proof,
    waProofOverride: row.wa_proof_override,
    customTitle: row.custom_title,
    pastWork: row.past_work,
    skills: row.skills,
    preferredShift: row.preferred_shift,
    languages: row.languages,
    employerType: row.employer_type === "clinic" || row.employer_type === "pharmacy" ? row.employer_type : "hospital",
    place: row.place,
    titles: row.titles ?? [],
    qualification: row.qualification ?? "",
    experienceYears: row.experience_years ?? 0,
    expectedSalary: row.expected_salary ?? null,
    availableFrom: row.available_from ?? null,
    isAvailable: Boolean(row.is_available),
    createdAt: row.created_at,
  };
}

export async function getMemberForDevice(deviceKey: string): Promise<MemberRow | null> {
  const hash = await sha256Hex(deviceKey);
  const { data, error } = await supabaseAdmin
    .from("members")
    .select(MEMBER_SELECT)
    .eq("device_key_hash", hash)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function requireVerifiedMember(deviceKey: string, role?: "seeker" | "employer"): Promise<MemberRow> {
  const member = await getMemberForDevice(deviceKey);
  if (!member || !member.phone_verified_at) {
    throw new Error("Please verify with WhatsApp before continuing.");
  }
  if (role && member.role !== role) {
    throw new Error(role === "employer" ? "Only verified employers can do this." : "Only verified job seekers can do this.");
  }
  return member;
}
