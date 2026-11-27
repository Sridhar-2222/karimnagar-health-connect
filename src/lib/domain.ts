export type Lang = "te" | "en";
export type MemberRole = "employer" | "seeker";
export type JobShift = "day" | "night" | "rotating";
export type JobStatus = "open" | "filled" | "closed";
export type EmployerType = "hospital" | "clinic" | "pharmacy";
export type ApplicationStatus = "applied" | "interested" | "shortlisted" | "declined";
export type ApplicationInitiator = "seeker" | "employer";

export interface JobRoleOption {
  id: string;
  codePrefix: string;
  nameEn: string;
  nameTe: string;
  icon: string;
  featured?: boolean;
}

export const JOB_ROLES: readonly JobRoleOption[] = [
  { id: "staff_nurse_female", codePrefix: "NU", nameEn: "Staff nurse (female)", nameTe: "స్టాఫ్ నర్స్ (మహిళ)", icon: "👩‍⚕️", featured: true },
  { id: "staff_nurse_male", codePrefix: "NM", nameEn: "Staff nurse (male)", nameTe: "స్టాఫ్ నర్స్ (పురుషుడు)", icon: "👨‍⚕️" },
  { id: "pharmacist", codePrefix: "PH", nameEn: "Pharmacist", nameTe: "ఫార్మసిస్ట్", icon: "💊", featured: true },
  { id: "pharmacy_assistant", codePrefix: "PA", nameEn: "Pharmacy assistant", nameTe: "ఫార్మసీ అసిస్టెంట్", icon: "🧪" },
  { id: "ot_assistant", codePrefix: "OT", nameEn: "Theatre (OT) assistant", nameTe: "ఆపరేషన్ థియేటర్ అసిస్టెంట్", icon: "🩺", featured: true },
  { id: "lab_technician", codePrefix: "LB", nameEn: "Lab technician", nameTe: "ల్యాబ్ టెక్నీషియన్", icon: "🔬", featured: true },
  { id: "xray_technician", codePrefix: "XR", nameEn: "X-ray / radiology technician", nameTe: "ఎక్స్-రే / రేడియాలజీ టెక్నీషియన్", icon: "🩻" },
  { id: "doctor_mbbs", codePrefix: "DR", nameEn: "Doctor (MBBS)", nameTe: "డాక్టర్ (MBBS)", icon: "⚕️", featured: true },
  { id: "specialist_doctor", codePrefix: "SP", nameEn: "Specialist doctor", nameTe: "స్పెషలిస్ట్ డాక్టర్", icon: "🏥" },
  { id: "duty_doctor_rmo", codePrefix: "DD", nameEn: "Duty doctor (RMO)", nameTe: "డ్యూటీ డాక్టర్ (RMO)", icon: "🩹" },
  { id: "hospital_admin", codePrefix: "AD", nameEn: "Hospital administrator", nameTe: "హాస్పిటల్ అడ్మినిస్ట్రేటర్", icon: "📋", featured: true },
  { id: "front_office", codePrefix: "FO", nameEn: "Front office / reception", nameTe: "ఫ్రంట్ ఆఫీస్ / రిసెప్షన్", icon: "💁" },
  { id: "computer_operator", codePrefix: "CO", nameEn: "System / computer operator", nameTe: "కంప్యూటర్ ఆపరేటర్", icon: "💻", featured: true },
  { id: "billing_staff", codePrefix: "BL", nameEn: "Billing staff", nameTe: "బిల్లింగ్ స్టాఫ్", icon: "🧾" },
  { id: "ward_boy_aaya", codePrefix: "WB", nameEn: "Ward boy / aaya", nameTe: "వార్డ్ బాయ్ / ఆయా", icon: "🛏️", featured: true },
  { id: "ambulance_driver", codePrefix: "AM", nameEn: "Ambulance driver", nameTe: "అంబులెన్స్ డ్రైవర్", icon: "🚑" },
  { id: "physiotherapist", codePrefix: "PT", nameEn: "Physiotherapist", nameTe: "ఫిజియోథెరపిస్ట్", icon: "🤸" },
  { id: "dialysis_technician", codePrefix: "DL", nameEn: "Dialysis technician", nameTe: "డయాలసిస్ టెక్నీషియన్", icon: "🩸" },
  { id: "housekeeping", codePrefix: "HK", nameEn: "Housekeeping", nameTe: "హౌస్ కీపింగ్", icon: "🧹" },
  { id: "security", codePrefix: "SC", nameEn: "Security", nameTe: "సెక్యూరిటీ గార్డ్", icon: "🛡️" },
  { id: "other", codePrefix: "HC", nameEn: "Other", nameTe: "ఇతర హాస్పిటల్ పని", icon: "➕" },
];

export function getJobRole(id: string): JobRoleOption {
  return JOB_ROLES.find((r) => r.id === id) ?? JOB_ROLES[JOB_ROLES.length - 1]!;
}

export function getRoleLabel(id: string, lang: Lang): string {
  const role = getJobRole(id);
  return lang === "te" ? role.nameTe : role.nameEn;
}

export interface KarimnagarPlace {
  id: string;
  nameEn: string;
  nameTe: string;
  lat: number;
  lng: number;
}

export const KARIMNAGAR_PLACES: readonly KarimnagarPlace[] = [
  { id: "karimnagar", nameEn: "Karimnagar Town", nameTe: "కరీంనగర్ టౌన్", lat: 18.4386, lng: 79.1288 },
  { id: "huzurabad", nameEn: "Huzurabad", nameTe: "హుజూరాబాద్", lat: 18.2089, lng: 79.4036 },
  { id: "jammikunta", nameEn: "Jammikunta", nameTe: "జమ్మికుంట", lat: 18.2886, lng: 79.4712 },
  { id: "choppadandi", nameEn: "Choppadandi", nameTe: "చొప్పదండి", lat: 18.5844, lng: 79.1674 },
  { id: "manakondur", nameEn: "Manakondur", nameTe: "మానకొండూర్", lat: 18.4048, lng: 79.2392 },
  { id: "gangadhara", nameEn: "Gangadhara", nameTe: "గంగాధర", lat: 18.5679, lng: 79.0056 },
  { id: "ramadugu", nameEn: "Ramadugu", nameTe: "రామడుగు", lat: 18.5542, lng: 79.0853 },
  { id: "timmapur", nameEn: "Timmapur", nameTe: "తిమ్మాపూర్", lat: 18.3526, lng: 79.1604 },
  { id: "chigurumamidi", nameEn: "Chigurumamidi", nameTe: "చిగురుమామిడి", lat: 18.2935, lng: 79.1623 },
  { id: "veenavanka", nameEn: "Veenavanka", nameTe: "వీణవంక", lat: 18.3284, lng: 79.3541 },
  { id: "shankarapatnam", nameEn: "Shankarapatnam", nameTe: "శంకరపట్నం", lat: 18.2738, lng: 79.2998 },
  { id: "saidapur", nameEn: "Saidapur", nameTe: "సైదాపూర్", lat: 18.2349, lng: 79.3081 },
  { id: "ellandakunta", nameEn: "Ellandakunta", nameTe: "ఎల్లందకుంట", lat: 18.3277, lng: 79.4422 },
  { id: "ganneruvaram", nameEn: "Ganneruvaram", nameTe: "గన్నేరువరం", lat: 18.3847, lng: 79.0672 },
  { id: "kothapally", nameEn: "Kothapally", nameTe: "కొత్తపల్లి", lat: 18.4581, lng: 79.1041 },
];

function findPlaceCoords(placeText: string): { lat: number; lng: number } | null {
  const needle = placeText.trim().toLowerCase();
  if (!needle) return null;
  const hit = KARIMNAGAR_PLACES.find(
    (p) =>
      needle.includes(p.id) ||
      needle.includes(p.nameEn.toLowerCase()) ||
      needle.includes(p.nameTe),
  );
  return hit ? { lat: hit.lat, lng: hit.lng } : null;
}

export function getPlaceDistanceKm(placeA: string, placeB: string): number {
  const normA = placeA.trim().toLowerCase();
  const normB = placeB.trim().toLowerCase();
  if (!normA || !normB) return 999;
  if (normA === normB || normA.includes(normB) || normB.includes(normA)) return 0;
  const a = findPlaceCoords(placeA);
  const b = findPlaceCoords(placeB);
  if (!a || !b) return 50;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(s)));
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export function isValidIndianPhone(raw: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizePhone(raw));
}

export function buildMemberCodeBase(role: MemberRole, name: string, titles: string[]): string {
  const prefix =
    role === "employer"
      ? "EM"
      : titles[0]
        ? getJobRole(titles[0]).codePrefix
        : "HC";
  const asciiLetters = name
    .normalize("NFKD")
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase();
  const stem = asciiLetters.length >= 3 ? asciiLetters.slice(0, 3) : (asciiLetters + "KNR").slice(0, 3);
  return `${prefix}-${stem}`;
}

export function isPreviewHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1") return true;
  if (host.endsWith(".lovableproject.com") || host.endsWith(".lovableproject-dev.com")) return true;
  if (host.endsWith(".lovable.app") || host.endsWith(".gpt-eng.com") || host.endsWith(".gptengineer.run")) {
    const firstLabel = host.split(".")[0] ?? "";
    return /^(?:id-preview|preview)(?:-[a-z0-9]+)?--/.test(firstLabel) || firstLabel.endsWith("-dev");
  }
  return false;
}

export interface MemberProfile {
  id: string;
  role: MemberRole;
  memberCode: string;
  publicSeq: number;
  name: string;
  phone: string;
  whatsappVerified: boolean;
  employerType: EmployerType;
  place: string;
  titles: string[];
  qualification: string;
  experienceYears: number;
  expectedSalary: number | null;
  availableFrom: string | null;
  isAvailable: boolean;
  createdAt: string;
}

export function buildCandidateCode(titles: string[], publicSeq: number): string {
  const prefix = titles[0] ? getJobRole(titles[0]).codePrefix : "HC";
  return `${prefix}-${String(publicSeq).padStart(4, "0")}`;
}

export function isProfileComplete(member: MemberProfile): boolean {
  if (!member.whatsappVerified || member.name === "WhatsApp Member") return false;
  return member.role === "seeker" ? member.titles.length > 0 : true;
}

export function canRevealContact(status: ApplicationStatus | string | undefined): boolean {
  return status === "shortlisted";
}

export interface JobListing {
  id: string;
  jobCode: string;
  employerId: string;
  employerName: string | null;
  employerPhone: string | null;
  employerType: EmployerType;
  roleId: string;
  customTitle: string;
  postsCount: number;
  salaryMin: number;
  salaryMax: number;
  shift: JobShift;
  experience: string;
  qualification: string;
  place: string;
  lastDate: string | null;
  status: JobStatus;
  createdAt: string;
  appliedByMe?: boolean | undefined;
  applicationId?: string | undefined;
  applicationStatus?: ApplicationStatus | undefined;
  applicationInitiatedBy?: ApplicationInitiator | undefined;
  applicantCount?: number | undefined;
}

export interface ApplicantRow {
  applicationId: string;
  appliedAt: string;
  status: ApplicationStatus;
  initiatedBy: ApplicationInitiator;
  seekerId: string;
  candidateCode: string;
  name: string | null;
  titles: string[];
  experienceYears: number;
  qualification: string;
  place: string;
  expectedSalary: number | null;
  availableFrom: string | null;
  phone: string | null;
}

export interface AvailableCandidate {
  id: string;
  candidateCode: string;
  name: string | null;
  titles: string[];
  qualification: string;
  experienceYears: number;
  place: string;
  expectedSalary: number | null;
  availableFrom: string | null;
  phone: string | null;
  applicationId?: string | undefined;
  applicationStatus?: ApplicationStatus | undefined;
  applicationInitiatedBy?: ApplicationInitiator | undefined;
}

export interface AdminDashboardData {
  counts: {
    totalMembers: number;
    employers: number;
    seekers: number;
    availableSeekers: number;
    openJobs: number;
    closedJobs: number;
    applications: number;
    pushSubscribers: number;
  };
  jobs: Array<JobListing & { applicantCount: number }>;
  members: MemberProfile[];
}
