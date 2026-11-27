import type { JobShift, JobStatus, Lang } from "./domain";

export const COPY = {
  appName: { te: "భరోసెర్చ్ హెల్త్ జాబ్స్", en: "BharoSearch Health Jobs" },
  districtTag: { te: "కరీంనగర్ జిల్లా · ఆసుపత్రి & ఫార్మసీ ఉద్యోగాలు", en: "Karimnagar District · Hospital & Pharmacy Jobs" },
  homeHeadline: { te: "కరీంనగర్ ఆసుపత్రి ఉద్యోగాలు", en: "Karimnagar Health Jobs" },
  wantJobTitle: { te: "ఉద్యోగం కావాలి", en: "I want a job" },
  wantJobSub: { te: "నర్స్ · ఫార్మసిస్ట్ · ల్యాబ్ · డాక్టర్ · సిబ్బంది", en: "Nurse · Pharmacist · Lab · Doctor · Staff" },
  needStaffTitle: { te: "సిబ్బంది కావాలి", en: "I need staff" },
  needStaffSub: { te: "ఆసుపత్రి · క్లినిక్ · మెడికల్ షాప్", en: "Hospital · Clinic · Pharmacy" },
  browseByRole: { te: "ఉద్యోగాల రకాలు", en: "Browse by role" },
  seeAllRoles: { te: "అన్ని 21 రకాలు", en: "All 21 roles" },
  lessRoles: { te: "తక్కువ చూపించు", en: "Show fewer" },
  listenHelp: { te: "వినండి", en: "Listen" },
  stopHelp: { te: "ఆపండి", en: "Stop" },
  home: { te: "హోమ్", en: "Home" },
  jobs: { te: "ఉద్యోగాలు", en: "Jobs" },
  employerHub: { te: "సిబ్బంది", en: "Hiring" },
  myCard: { te: "నా కార్డ్", en: "My Page" },
  joinTitleSeeker: { te: "ఉద్యోగం కోసం చేరండి", en: "Join as Job Seeker" },
  joinTitleEmployer: { te: "ఆసుపత్రి / క్లినిక్ చేరండి", en: "Join as Hospital / Clinic" },
  noPasswordNote: { te: "పాస్‌వర్డ్ అవసరం లేదు – ఈ ఫోన్ లాగిన్ అయింది", en: "No password – this phone is signed in" },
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
  iAmAvailableHint: { te: "ఆసుపత్రులు మిమ్మల్ని చూసి ఫోన్ చేయగలరు", en: "Hospitals can find you and call" },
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
  return COPY[key][lang];
}

export function shiftLabel(shift: JobShift, lang: Lang): string {
  if (shift === "day") return lang === "te" ? "☀️ పగలు షిఫ్ట్" : "☀️ Day shift";
  if (shift === "night") return lang === "te" ? "🌙 రాత్రి షిఫ్ట్" : "🌙 Night shift";
  return lang === "te" ? "🔄 రొటేటింగ్ షిఫ్ట్" : "🔄 Rotating shift";
}

export function statusLabel(status: JobStatus, lang: Lang): string {
  if (status === "open") return lang === "te" ? "తెరిచి ఉంది" : "Open";
  if (status === "filled") return lang === "te" ? "నిండింది" : "Filled";
  return lang === "te" ? "మూసివేయబడింది" : "Closed";
}

export const PAGE_AUDIO_HELP: Record<string, { te: string; en: string }> = {
  home: {
    te: "భరోసెర్చ్ హెల్త్ జాబ్స్ కరీంనగర్‌కు స్వాగతం. మీకు ఆసుపత్రి ఉద్యోగం కావాలంటే మొదటి పెద్ద బటన్ ఉద్యోగం కావాలి నొక్కండి. మీ ఆసుపత్రి లేదా మెడికల్ షాప్‌కు సిబ్బంది కావాలంటే రెండవ బటన్ సిబ్బంది కావాలి నొక్కండి.",
    en: "Welcome to BharoSearch Health Jobs for Karimnagar district. Tap the first big tile if you want a hospital or pharmacy job. Tap the second big tile if you need staff for your hospital, clinic, or pharmacy.",
  },
  join: {
    te: "ఇక్కడ మీ పేరు, ఫోన్ నంబర్ మరియు ఊరు నమోదు చేయండి. ప్రతి బాక్స్ పక్కన ఉన్న మైక్ బటన్ నొక్కి మాట్లాడవచ్చు. పాస్‌వర్డ్ అవసరం లేదు.",
    en: "Enter your name, phone number, and Karimnagar town here. You can tap the microphone button on any box to speak instead of typing. No password is needed.",
  },
  welcome: {
    te: "అభినందనలు. మీరు భరోసెర్చ్ హెల్త్ జాబ్స్‌లో చేరారు. మీ మెంబర్ కోడ్ ఇక్కడ ఉంది. పాస్‌వర్డ్ అవసరం లేదు, ఈ ఫోన్ లాగిన్ అయింది. వాట్సాప్ బటన్ నొక్కి మీ స్నేహితులను కూడా ఆహ్వానించండి.",
    en: "Welcome to BharoSearch Health Jobs. Your member code is shown on this opening page. No password is needed because this phone stays signed in. You can share on WhatsApp to invite others.",
  },
  jobs: {
    te: "ఇక్కడ కరీంనగర్ జిల్లాలోని ఆసుపత్రి ఉద్యోగాలు ఉన్నాయి. ఉద్యోగం రకం లేదా ఊరు ఎంచుకోండి. నచ్చిన ఉద్యోగానికి దరఖాస్తు బటన్ నొక్కండి లేదా ఆసుపత్రికి నేరుగా ఫోన్ చేయండి.",
    en: "Here are open healthcare jobs in Karimnagar district. Filter by role or place, then tap Apply or call the hospital directly. Turn on I am available so hospitals can call you.",
  },
  employer: {
    te: "ఇక్కడ మీ ఆసుపత్రి ఉద్యోగాలను పోస్ట్ చేయవచ్చు, దరఖాస్తు చేసిన వారిని చూసి ఫోన్ లేదా వాట్సాప్ చేయవచ్చు, మరియు సిద్ధంగా ఉన్న సిబ్బందిని వెతకవచ్చు.",
    en: "Here you can post a job, call or WhatsApp applicants, mark jobs filled or closed, and search available healthcare staff in Karimnagar.",
  },
  admin: {
    te: "ఇది అడ్మిన్ పేజీ. అడ్మిన్ పిన్ నమోదు చేసి అన్ని ఉద్యోగాలు మరియు సభ్యుల వివరాలు చూడండి.",
    en: "This is the admin page. Enter the admin PIN to view totals, all jobs, and all members.",
  },
};
