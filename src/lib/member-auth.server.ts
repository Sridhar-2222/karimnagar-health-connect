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
  "id, role, member_code, public_seq, name, phone, phone_verified_at, employer_type, place, titles, qualification, experience_years, expected_salary, available_from, is_available, available_today_date, available_today_titles, available_today_place, created_at";

export function mapMemberRow(row: MemberRow): MemberProfile {
  return {
    id: row.id,
    role: row.role === "employer" ? "employer" : "seeker",
    memberCode: row.member_code,
    publicSeq: row.public_seq,
    name: row.name,
    phone: row.phone,
    whatsappVerified: Boolean(row.phone_verified_at),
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
