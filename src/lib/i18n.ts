import type { JobShift, JobStatus, Lang } from "./domain";
import { HI } from "./i18n-hi";

/** Pick the text for the current language. Hindi comes from HI by the English text; a missing one shows English. */
export function tr(lang: Lang, te: string, en: string): string {
  if (lang === "te") return te;
  if (lang === "hi") return HI[en] ?? en;
  return en;
}

export const COPY = {
  appName: { te: "భరోసే ఉద్యోగాలు · ఆరోగ్యం", en: "Bharose Jobs · Health" },
  districtTag: { te: "కరీంనగర్ జిల్లా · ఆసుపత్రి & ఫార్మసీ ఉద్యోగాలు", en: "Karimnagar District · Hospital & Pharmacy Jobs" },
  homeHeadline: { te: "కరీంనగర్ ఆసుపత్రి ఉద్యోగాలు", en: "Karimnagar Health Jobs" },
  wantJobTitle: { te: "ఉద్యోగం కావాలి", en: "I want a job" },
  wantJobSub: { te: "నర్స్ · ఫార్మసిస్ట్ · ల్యాబ్ · డాక్టర్ · సిబ్బంది", en: "Nurse · Pharmacist · Lab · Doctor · Staff" },
  needStaffTitle: { te: "సిబ్బంది కావాలి", en: "I need staff" },
  needStaffSub: { te: "ఆసుపత్రి · క్లినిక్ · మెడికల్ షాప్", en: "Hospital · Clinic · Pharmacy" },
  browseByRole: { te: "ఉద్యోగాల రకాలు", en: "Browse by role" },
  seeAllRoles: { te: "అన్ని 37 రకాలు", en: "All 37 roles" },
  lessRoles: { te: "తక్కువ చూపించు", en: "Show fewer" },
  listenHelp: { te: "వినండి", en: "Listen" },
  stopHelp: { te: "ఆపండి", en: "Stop" },
  home: { te: "హోమ్", en: "Home" },
  jobs: { te: "ఉద్యోగాలు", en: "Jobs" },
  employerHub: { te: "సిబ్బంది", en: "Hiring" },
  myCard: { te: "నా కార్డ్", en: "My Page" },
  joinTitleSeeker: { te: "ఉద్యోగం కోసం చేరండి", en: "Join as Job Seeker" },
  joinTitleEmployer: { te: "ఆసుపత్రి / క్లినిక్ చేరండి", en: "Join as Hospital / Clinic" },
  noPasswordNote: { te: "పాస్‌వర్డ్ లేదు – WhatsApp ద్వారా లాగిన్ అయింది", en: "No password – logged in with WhatsApp" },
  nameLabelSeeker: { te: "మీ పేరు", en: "Your name" },
  nameLabelEmployer: { te: "ఆసుపత్రి / క్లినిక్ / ఫార్మసీ పేరు", en: "Hospital / clinic / pharmacy name" },
  phoneLabel: { te: "ఫోన్ నంబర్ (10 అంకెలు)", en: "Phone number (10 digits)" },
  placeLabel: { te: "ఊరు / పట్టణం (కరీంనగర్ జిల్లా)", en: "Village / town (Karimnagar)" },
  titlesWantedLabel: { te: "మీకు కావాల్సిన ఉద్యోగం(లు)", en: "Job title(s) wanted" },
  qualificationLabel: { te: "చదువు / అర్హత", en: "Qualification" },
  experienceLabel: { te: "అనుభవం (సంవత్సరాలు)", en: "Experience (years)" },
  expectedSalaryLabel: { te: "ఆశించే జీతం (₹ / నెల)", en: "Expected salary (₹ / month)" },
  availableFromLabel: { te: "ఎప్పటి నుండి చేరగలరు (ఐచ్ఛికం)", en: "Available from (optional)" },
  iAmAvailable: { te: "నేను ఇప్పుడు సిద్ధంగా ఉన్నాను", en: "I am available now" },
  iAmAvailableHint: { te: "ఆసుపత్రులు మీ అజ్ఞాత ప్రొఫైల్ చూసి Interested పంపగలరు", en: "Employers can find your anonymous profile and send Interested" },
  joinSubmit: { te: "చేరండి", en: "Join now" },
  applyNow: { te: "🙋 దరఖాస్తు చేయండి", en: "🙋 Apply" },
  applied: { te: "✓ దరఖాస్తు అయింది", en: "✓ Applied" },
  callBtn: { te: "ఫోన్ చేయండి", en: "Call" },
  whatsappBtn: { te: "వాట్సాప్", en: "WhatsApp" },
  postJobTab: { te: "కొత్త ఉద్యోగం", en: "Post Job" },
  myJobsTab: { te: "నా ఉద్యోగాలు", en: "My Jobs" },
  staffSearchTab: { te: "సిద్ధంగా ఉన్నవారు", en: "Available Staff" },
  postsCount: { te: "ఖాళీల సంఖ్య", en: "Number of posts" },
  salaryMin: { te: "కనీస జీతం (₹)", en: "Min salary (₹)" },
  salaryMax: { te: "గరిష్ట జీతం (₹)", en: "Max salary (₹)" },
  shiftLabel: { te: "షిఫ్ట్", en: "Shift" },
  lastDateLabel: { te: "చివరి తేదీ", en: "Last date" },
  postJobSubmit: { te: "ఉద్యోగం పోస్ట్ చేయండి", en: "Post Job" },
  markFilled: { te: "నిండింది", en: "Mark Filled" },
  markClosed: { te: "మూసివేయి", en: "Close Job" },
  reopenJob: { te: "మళ్ళీ తెరవండి", en: "Reopen" },
  nearestFirst: { te: "దగ్గరవి ముందు", en: "Nearest first" },
  newestFirst: { te: "కొత్తవి ముందు", en: "Newest first" },
  allRoles: { te: "అన్ని ఉద్యోగాలు", en: "All roles" },
  allPlaces: { te: "అన్ని ప్రాంతాలు", en: "All places" },
  enableAlerts: { te: "ఉచిత అలర్ట్‌లు ఆన్ చేయండి", en: "Turn on free alerts" },
  alertsOn: { te: "అలర్ట్‌లు ఆన్‌లో ఉన్నాయి", en: "Free alerts active" },
  shareWhatsapp: { te: "వాట్సాప్‌లో షేర్ చేయండి", en: "Share on WhatsApp" },
  openingFrom: { te: "నుండి", en: "From" },
  openingTo: { te: "కు", en: "To" },
  memberCode: { te: "మెంబర్ కోడ్", en: "Member code" },
  whatsNeeded: { te: "తర్వాత ఏం చేయాలి", en: "What's needed" },
  continueBtn: { te: "ముందుకు వెళ్ళండి", en: "Continue" },
  speakHint: { te: "మైక్ నొక్కి మాట్లాడండి", en: "Tap mic to speak" },
  listening: { te: "వింటున్నాము...", en: "Listening..." },
} as const;

export function t(key: keyof typeof COPY, lang: Lang): string {
  return tr(lang, COPY[key].te, COPY[key].en);
}

export function shiftLabel(shift: JobShift, lang: Lang): string {
  if (shift === "day") return tr(lang, "☀️ పగలు షిఫ్ట్", "☀️ Day shift");
  if (shift === "night") return tr(lang, "🌙 రాత్రి షిఫ్ట్", "🌙 Night shift");
  return tr(lang, "🔄 రొటేటింగ్ షిఫ్ట్", "🔄 Rotating shift");
}

export function statusLabel(status: JobStatus, lang: Lang): string {
  if (status === "open") return tr(lang, "తెరిచి ఉంది", "Open");
  if (status === "filled") return tr(lang, "నిండింది", "Filled");
  return tr(lang, "మూసివేయబడింది", "Closed");
}

export const PAGE_AUDIO_HELP: Record<string, { te: string; en: string }> = {
  home: {
    te: "భరోసే ఉద్యోగాలు · ఆరోగ్యం కరీంనగర్‌కు స్వాగతం. వాట్సాప్‌లో అప్లై చేయండి బటన్ నొక్కితే HEALTH JOBS సందేశం సిద్ధంగా ఉంటుంది. Send నొక్కండి. ఉద్యోగం కావాలి లేదా సిబ్బంది కావాలి నొక్కవచ్చు. ఈరోజు అర్జెంట్ షిఫ్టుల కోసం బిజుళ్ళు టైల్ నొక్కండి.",
    en: "Welcome to Bharose Jobs · Health for Karimnagar. Apply on WhatsApp opens a ready-made HEALTH JOBS message; tap Send. You can also choose I want a job, I need staff, or Today / Urgent shifts.",
  },
  join: {
    te: "పెద్ద ఆకుపచ్చ వాట్సాప్ లాగిన్ బటన్ నొక్కండి. వాట్సాప్ తెరుచుకుంటుంది, Send నొక్కి ఇక్కడికి తిరిగి రండి. మీ ఫోన్ నంబర్ టైప్ చేయాల్సిన అవసరం లేదు. లాగిన్ అయ్యాక మీ పేరు మరియు మిగిలిన వివరాలు పూర్తి చేయండి.",
    en: "Tap the giant green Login with WhatsApp button. WhatsApp opens with a ready-made message. Tap Send and come back here. You never type your phone number. Then complete your name and remaining profile details.",
  },
  welcome: {
    te: "అభినందనలు. మీరు భరోసే ఉద్యోగాలు · ఆరోగ్యం‌లో చేరారు. మీ మెంబర్ కోడ్ ఇక్కడ ఉంది. పాస్‌వర్డ్ అవసరం లేదు, ఈ ఫోన్ లాగిన్ అయింది. వాట్సాప్ బటన్ నొక్కి మీ స్నేహితులను కూడా ఆహ్వానించండి.",
    en: "Welcome to Bharose Jobs · Health. Your member code is shown on this opening page. No password is needed because this phone stays signed in. You can share on WhatsApp to invite others.",
  },
  jobs: {
    te: "ఇక్కడ ఉద్యోగ కార్డులు అజ్ఞాతంగా ఉంటాయి. వాట్సాప్ రుజువు పరిశీలన పెండింగ్‌లో ఉంటే ఉద్యోగాలు చూడవచ్చు; పరిశీలన పూర్తయ్యాక లేదా అడ్మిన్ అనుమతిస్తే దరఖాస్తు లేదా Accept నొక్కవచ్చు. మ్యాచ్ అయిన తర్వాత మాత్రమే పేర్లు మరియు ఫోన్ కనిపిస్తాయి.",
    en: "Job cards are anonymous. While WhatsApp proof is pending, you can browse; Apply and Accept unlock after verification or admin approval. Names and phone buttons appear only after a match.",
  },
  employer: {
    te: "దరఖాస్తుదారుల పేరు మరియు ఫోన్ మొదట దాగి ఉంటాయి. షార్ట్‌లిస్ట్ నొక్కిన తర్వాత మాత్రమే ఇరువురికీ పేర్లు మరియు కాంటాక్ట్ బటన్లు కనిపిస్తాయి. సిద్ధంగా ఉన్న అభ్యర్థికి Interested పంపవచ్చు.",
    en: "Applicant names and phones are hidden first. Shortlist to reveal contact details to both sides. You can also send Interested to an available candidate; they must Accept before contact details unlock.",
  },
  urgent: {
    te: "అర్జెంట్ షిఫ్టు కార్డులు అజ్ఞాతంగా ఉంటాయి. వాట్సాప్ రుజువు పెండింగ్‌లో ఉంటే Accept చేయడానికి పరిశీలన లేదా అడ్మిన్ అనుమతి కావాలి. Accept అయ్యాక మాత్రమే పేరు, ఫోన్ మరియు చాట్ తెరుచుకుంటాయి. షిఫ్ట్ ముగిసాక నక్షత్ర రేటింగ్ ఇవ్వవచ్చు.",
    en: "Urgent shifts stay anonymous. Pending WhatsApp proof needs verification or admin approval before Accept. Names, phone buttons, and chat unlock only after acceptance. Rate each other after the shift.",
  },
  admin: {
    te: "అడ్మిన్ పిన్ నమోదు చేసి ఉద్యోగాలు, సభ్యులు, అర్జెంట్ షిఫ్టులు, రేటింగులు మరియు రిపోర్టులు చూడండి. ఉద్యోగార్థి వాట్సాప్ కోడ్ మరియు రుజువు స్థితి కనిపిస్తాయి. అవసరమైతే అప్లై లేదా Accept చేయడానికి అనుమతించవచ్చు; అనుమతి తీసివేయవచ్చు.",
    en: "Enter the admin PIN to view jobs, members, urgent shifts, ratings, and reports. Each WhatsApp seeker shows their HJ code and proof status. You can grant or remove an Apply / Accept override.",
  },
};
