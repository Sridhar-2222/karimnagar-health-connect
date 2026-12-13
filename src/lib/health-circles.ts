// Bharose Jobs · Health — the 15 professional circles the owner finalized (13 Dec 2026).
// Each circle is a visual group of the job roles in domain.ts; no role is dropped.
import { JOB_ROLES } from "./domain";

export type HealthCircle = {
  id: string;
  en: string;
  te: string;
  emoji: string;
  roles: readonly string[];
};

export const HEALTH_CIRCLES: readonly HealthCircle[] = [
  {
    id: "doctors",
    en: "Doctors",
    te: "డాక్టర్లు",
    emoji: "🩺",
    roles: ["doctor_mbbs", "specialist_doctor", "duty_doctor_rmo"],
  },
  {
    id: "nursing",
    en: "Nursing",
    te: "నర్సింగ్",
    emoji: "👩‍⚕️",
    roles: ["staff_nurse_female", "staff_nurse_male", "scrub_nurse"],
  },
  {
    id: "pharmacists",
    en: "Pharmacists",
    te: "ఫార్మసిస్ట్‌లు",
    emoji: "💊",
    roles: ["pharmacist", "pharmacist_shift_cover"],
  },
  {
    id: "pharmacy_staff",
    en: "Pharmacy Staff",
    te: "ఫార్మసీ సిబ్బంది",
    emoji: "🏪",
    roles: ["pharmacy_assistant"],
  },
  {
    id: "lab",
    en: "Lab Staff",
    te: "ల్యాబ్ సిబ్బంది",
    emoji: "🔬",
    roles: ["lab_technician", "dialysis_technician"],
  },
  { id: "radiology", en: "Radiology", te: "రేడియాలజీ", emoji: "🩻", roles: ["xray_technician"] },
  {
    id: "dental",
    en: "Dental",
    te: "డెంటల్",
    emoji: "🦷",
    roles: ["dental_assistant", "dental_front_office"],
  },
  { id: "physio", en: "Physio", te: "ఫిజియో", emoji: "🦴", roles: ["physiotherapist"] },
  {
    id: "hospital_staff",
    en: "Hospital Staff",
    te: "ఆసుపత్రి సిబ్బంది",
    emoji: "🏥",
    roles: [
      "ot_assistant",
      "ward_boy_aaya",
      "housekeeping",
      "security",
      "patient_attendant",
      "hospital_catering",
      "health_camp_staff",
      "other",
    ],
  },
  {
    id: "medical_reps",
    en: "Medical Reps",
    te: "మెడికల్ రెప్స్",
    emoji: "💼",
    roles: ["medical_rep", "pharma_sales"],
  },
  {
    id: "distributors",
    en: "Distributors",
    te: "డిస్ట్రిబ్యూటర్లు",
    emoji: "📦",
    roles: ["distributor_salesman", "collection_staff", "order_staff"],
  },
  {
    id: "students",
    en: "Students",
    te: "విద్యార్థులు",
    emoji: "🎓",
    roles: ["apprentice", "helper_trainee", "support_staff"],
  },
  { id: "ambulance", en: "Ambulance", te: "అంబులెన్స్", emoji: "🚑", roles: ["ambulance_driver"] },
  {
    id: "admin",
    en: "Admin Staff",
    te: "అడ్మిన్ సిబ్బంది",
    emoji: "🧾",
    roles: ["hospital_admin", "front_office", "computer_operator", "billing_staff"],
  },
  {
    id: "home_nursing",
    en: "Home Nursing",
    te: "ఇంటి నర్సింగ్",
    emoji: "🏠",
    roles: ["home_nursing"],
  },
];

export function getHealthCircle(id: string | null | undefined): HealthCircle | undefined {
  return HEALTH_CIRCLES.find((c) => c.id === id);
}

/** True when a job's role belongs to the circle. */
export function inCircle(circle: HealthCircle, roleId: string): boolean {
  return circle.roles.includes(roleId);
}

/** Every role id that is in no circle (should be empty). */
export function rolesWithoutCircle(): string[] {
  const grouped = new Set(HEALTH_CIRCLES.flatMap((c) => c.roles));
  return JOB_ROLES.map((r) => r.id).filter((id) => !grouped.has(id));
}
