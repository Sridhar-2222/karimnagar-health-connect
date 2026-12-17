import { ROLE_HI } from "./i18n-hi";
export type Lang = "te" | "en" | "hi";

/** Owner, 13 Dec 2026: Telugu, English and Hindi. */
export const LANGS: readonly { code: Lang; label: string; speech: string }[] = [
  { code: "te", label: "తెలుగు", speech: "te-IN" },
  { code: "en", label: "English", speech: "en-IN" },
  { code: "hi", label: "हिन्दी", speech: "hi-IN" },
];

export function isLang(value: unknown): value is Lang {
  return value === "te" || value === "en" || value === "hi";
}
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
  /** Jobs a hospital needs that are not health work; shown only behind a closed box / dropdown group. */
  kind?: RoleKind;
}

export type RoleKind = "service" | "marketing";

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
  { id: "home_nursing", codePrefix: "HN", nameEn: "Home nursing", nameTe: "ఇంటి నర్సింగ్", icon: "🏠" },
  { id: "patient_attendant", codePrefix: "AT", nameEn: "Patient attendant", nameTe: "పేషెంట్ అటెండెంట్", icon: "🤝" },
  { id: "hospital_catering", codePrefix: "CT", nameEn: "Hospital catering", nameTe: "ఆసుపత్రి కేటరింగ్", icon: "🍲" },
  { id: "health_camp_staff", codePrefix: "HE", nameEn: "Health camp staff", nameTe: "హెల్త్ క్యాంప్ సిబ్బంది", icon: "⛺" },
  { id: "scrub_nurse", codePrefix: "SN", nameEn: "Scrub nurse", nameTe: "స్క్రబ్ నర్స్", icon: "🥼" },
  { id: "pharmacist_shift_cover", codePrefix: "PC", nameEn: "Pharmacist shift cover", nameTe: "ఫార్మసిస్ట్ షిఫ్ట్ కవర్", icon: "💊" },
  // Owner, 13 Dec 2026: roles for the Dental, Medical Reps, Distributors and Students circles.
  { id: "dental_assistant", codePrefix: "DA", nameEn: "Dental assistant", nameTe: "డెంటల్ అసిస్టెంట్", icon: "🦷" },
  { id: "dental_front_office", codePrefix: "DF", nameEn: "Dental front office", nameTe: "డెంటల్ ఫ్రంట్ ఆఫీస్", icon: "💁" },
  { id: "medical_rep", codePrefix: "MR", nameEn: "Medical representative", nameTe: "మెడికల్ రిప్రజెంటేటివ్", icon: "💼" },
  { id: "pharma_sales", codePrefix: "PS", nameEn: "Pharma product sales", nameTe: "ఫార్మా ప్రొడక్ట్ సేల్స్", icon: "📈" },
  { id: "distributor_salesman", codePrefix: "DS", nameEn: "Distributor salesman", nameTe: "డిస్ట్రిబ్యూటర్ సేల్స్‌మ్యాన్", icon: "📦" },
  { id: "collection_staff", codePrefix: "CL", nameEn: "Collection staff", nameTe: "కలెక్షన్ సిబ్బంది", icon: "💰" },
  { id: "order_staff", codePrefix: "OR", nameEn: "Order taking staff", nameTe: "ఆర్డర్స్ సిబ్బంది", icon: "📝" },
  { id: "apprentice", codePrefix: "AP", nameEn: "Apprentice", nameTe: "అప్రెంటిస్", icon: "🎓" },
  { id: "helper_trainee", codePrefix: "TR", nameEn: "Helper / trainee", nameTe: "హెల్పర్ / ట్రైనీ", icon: "🙋" },
  { id: "support_staff", codePrefix: "SU", nameEn: "Support staff", nameTe: "సపోర్ట్ సిబ్బంది", icon: "🤝" },
  // Owner, 13 Dec 2026: services a hospital needs although they are not health jobs (permanent or emergency),
  // and hospital marketing / referral jobs. Shown only inside a closed box or dropdown group.
  { id: "ac_technician", codePrefix: "AC", nameEn: "AC repair technician", nameTe: "ఏసీ రిపేర్ టెక్నీషియన్", icon: "❄️", kind: "service" },
  { id: "electrician", codePrefix: "EL", nameEn: "Electrician", nameTe: "ఎలక్ట్రీషియన్", icon: "💡", kind: "service" },
  { id: "plumber", codePrefix: "PL", nameEn: "Plumber", nameTe: "ప్లంబర్", icon: "🚰", kind: "service" },
  { id: "carpenter", codePrefix: "CP", nameEn: "Carpenter", nameTe: "కార్పెంటర్", icon: "🪚", kind: "service" },
  { id: "generator_lift_operator", codePrefix: "GL", nameEn: "Generator / lift operator", nameTe: "జనరేటర్ / లిఫ్ట్ ఆపరేటర్", icon: "⚙️", kind: "service" },
  { id: "babysitter_doctor_family", codePrefix: "BS", nameEn: "Babysitter for doctors' families", nameTe: "డాక్టర్ల కుటుంబాలకు బేబీ సిట్టర్", icon: "🍼", kind: "service" },
  { id: "marketing", codePrefix: "MK", nameEn: "Marketing", nameTe: "మార్కెటింగ్", icon: "📣", kind: "marketing" },
  { id: "referral", codePrefix: "RF", nameEn: "Referrals", nameTe: "రిఫరల్స్", icon: "🤝", kind: "marketing" },
  { id: "other", codePrefix: "HC", nameEn: "Other", nameTe: "ఇతర హాస్పిటల్ పని", icon: "➕" },
];

export function getJobRole(id: string): JobRoleOption {
  return JOB_ROLES.find((r) => r.id === id) ?? JOB_ROLES[JOB_ROLES.length - 1]!;
}

export function getRoleLabel(id: string, lang: Lang): string {
  const role = getJobRole(id);
  if (lang === "te") return role.nameTe;
  if (lang === "hi") return ROLE_HI[role.id] ?? role.nameEn;
  return role.nameEn;
}

export interface TownPlace {
  id: string;
  nameEn: string;
  nameTe: string;
  lat: number;
  lng: number;
}

export const TOWN_PLACES: readonly TownPlace[] = [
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
  const hit = TOWN_PLACES.find(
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
  waCode?: string | null;
  waProofStatus?: "pending" | "verified" | "rejected" | null;
  waHasProof?: boolean;
  waProofOverride?: boolean;
  customTitle?: string;
  pastWork?: string;
  skills?: string;
  preferredShift?: string;
  languages?: string;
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
  // New members start with no town (owner, 13 Dec 2026: no prefilled Karimnagar); onboarding asks for it.
  if ((member.place ?? "").trim().length < 2) return false;
  return member.role === "seeker" ? member.titles.length > 0 : true;
}

export function canRevealContact(status: ApplicationStatus | string | undefined): boolean {
  return status === "shortlisted";
}

export function buildUrgentCode(publicSeq: number): string {
  return `URG-${String(publicSeq).padStart(4, "0")}`;
}

export function indiaDateKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) throw new Error("Could not determine the date in India.");
  return `${year}-${month}-${day}`;
}

export function getUrgentShiftEndTimestamp(shiftDate: string, startTime: string, endTime: string): number {
  const start = new Date(`${shiftDate}T${startTime.slice(0, 5)}:00+05:30`).getTime();
  let end = new Date(`${shiftDate}T${endTime.slice(0, 5)}:00+05:30`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return Number.NaN;
  if (end <= start) end += 24 * 60 * 60 * 1000;
  return end;
}

export function canRateUrgentShift(
  shiftDate: string,
  startTime: string,
  endTime: string,
  now = Date.now(),
): boolean {
  const end = getUrgentShiftEndTimestamp(shiftDate, startTime, endTime);
  return Number.isFinite(end) && now >= end;
}

export function isChatReadOnly(workStatus: string, eitherSideBlocked: boolean): boolean {
  return workStatus !== "open" || eitherSideBlocked;
}

// An urgent shift turns "filled" by itself the moment enough people accept it.
// That is exactly when the matched pair needs the chat ("Coming", "Reached",
// location), so for urgent shifts "filled" keeps the chat open. A posted job
// only turns "filled" when the employer marks it, so there the chat closes.
export function chatWorkStatus(sourceType: "application" | "urgent", status: string): string {
  return sourceType === "urgent" && status === "filled" ? "open" : status;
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
  employerRatingAvg?: number | null | undefined;
  employerRatingCount?: number | undefined;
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
  ratingAvg?: number | null | undefined;
  ratingCount?: number | undefined;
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
  ratingAvg?: number | null | undefined;
  ratingCount?: number | undefined;
}

export type UrgentShiftStatus = "open" | "filled" | "closed";
export type UrgentAssignmentStatus = "accepted" | "cancelled";
export type ChatSourceType = "application" | "urgent";
export type ChatMessageKind = "text" | "voice" | "photo" | "location";

export interface UrgentAssignment {
  id: string;
  shiftId: string;
  seekerId: string;
  candidateCode: string;
  name: string | null;
  phone: string | null;
  titles: string[];
  place: string;
  status: UrgentAssignmentStatus;
  acceptedAt: string;
  ratingAvg: number | null;
  ratingCount: number;
  myRating: number | null;
}

export interface UrgentShift {
  id: string;
  urgentCode: string;
  employerId: string;
  employerName: string | null;
  employerPhone: string | null;
  employerType: EmployerType;
  roleId: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  payPerShift: number;
  neededCount: number;
  acceptedCount: number;
  place: string;
  note: string;
  status: UrgentShiftStatus;
  createdAt: string;
  employerRatingAvg: number | null;
  employerRatingCount: number;
  myAssignmentId: string | null;
  myAssignmentStatus: UrgentAssignmentStatus | null;
  myRating: number | null;
  assignments: UrgentAssignment[];
}

export interface UrgentAvailability {
  on: boolean;
  titles: string[];
  place: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  kind: ChatMessageKind;
  body: string;
  mediaUrl: string | null;
  createdAt: string;
}

export interface ChatState {
  readOnly: boolean;
  blockedByMe: boolean;
  blockedByOther: boolean;
  messages: ChatMessage[];
}

export interface AdminUrgentShift extends UrgentShift {
  employerName: string | null;
  employerPhone: string | null;
}

export interface AdminRating {
  id: string;
  urgentCode: string;
  raterName: string;
  ratedName: string;
  rating: number;
  createdAt: string;
}

export interface AdminReport {
  id: string;
  reporterName: string;
  reportedName: string;
  reason: string;
  details: string;
  sourceType: ChatSourceType;
  sourceId: string;
  messageId: string | null;
  createdAt: string;
}

export interface AdminExtrasData {
  urgentShifts: AdminUrgentShift[];
  ratings: AdminRating[];
  reports: AdminReport[];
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

/** Health roles (shown openly), then the closed groups. */
export const MAIN_ROLES = JOB_ROLES.filter((r) => !r.kind);
export const SERVICE_ROLES = JOB_ROLES.filter((r) => r.kind === "service");
export const MARKETING_ROLES = JOB_ROLES.filter((r) => r.kind === "marketing");
