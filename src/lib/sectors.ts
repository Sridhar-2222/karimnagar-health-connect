// Bharose Health Jobs — one jobs app, one row per industry (owner-agreed naming, 13 Dec 2026).
// The code never changes (used in links and data); names, emoji and accent can be edited.
// Only enabled sectors are shown to people; a sector is enabled only when it works end to end.

export type SectorCode =
  "health" | "hotel" | "office" | "skilled" | "drive" | "daily" | "crafts" | "arts" | "sports";

export type Sector = {
  code: SectorCode;
  /** Two letters used in new job / member numbers, e.g. HL-12. */
  prefix: string;
  en: string;
  te: string;
  emoji: string;
  /** Accent colour for this industry's screens. */
  accent: string;
  enabled: boolean;
};

export const BRAND = { en: "Bharose Health Jobs", te: "భరోసే హెల్త్ జాబ్స్", hi: "भरोसे हेल्थ जॉब्स" } as const;

export const SECTORS: readonly Sector[] = [
  {
    code: "health",
    prefix: "HL",
    en: "Healthcare",
    te: "ఆరోగ్యం",
    emoji: "🏥",
    accent: "#08685E",
    enabled: true,
  },
  {
    code: "hotel",
    prefix: "HT",
    en: "Hotel & Food",
    te: "హోటల్ & ఆహారం",
    emoji: "🍽️",
    accent: "#B45309",
    enabled: false,
  },
  {
    code: "office",
    prefix: "OF",
    en: "Office",
    te: "చదువుతో ఉద్యోగాలు",
    emoji: "🎓",
    accent: "#1D4ED8",
    enabled: false,
  },
  {
    code: "skilled",
    prefix: "SK",
    en: "Skilled Work",
    te: "నైపుణ్య పనులు",
    emoji: "🔧",
    accent: "#7C3AED",
    enabled: false,
  },
  {
    code: "drive",
    prefix: "DR",
    en: "Drivers",
    te: "డ్రైవింగ్ & డెలివరీ",
    emoji: "🚗",
    accent: "#0369A1",
    enabled: false,
  },
  {
    code: "daily",
    prefix: "DW",
    en: "Daily Work",
    te: "కూలి / ఇంటి పని",
    emoji: "💪",
    accent: "#A16207",
    enabled: false,
  },
  {
    code: "arts",
    prefix: "AR",
    en: "Arts",
    te: "కళలు",
    emoji: "🎨",
    accent: "#BE185D",
    enabled: false,
  },
  {
    code: "crafts",
    prefix: "CR",
    en: "Crafts",
    te: "వృత్తి పని",
    emoji: "🪔",
    accent: "#9A3412",
    enabled: false,
  },
  {
    code: "sports",
    prefix: "SP",
    en: "Sports",
    te: "క్రీడలు & ఫిట్‌నెస్",
    emoji: "⚽",
    accent: "#15803D",
    enabled: false,
  },
];

export const DEFAULT_SECTOR: SectorCode = "health";

export function getSector(code: string | null | undefined): Sector | undefined {
  return SECTORS.find((s) => s.code === code);
}

export function enabledSectors(): Sector[] {
  return SECTORS.filter((s) => s.enabled);
}
