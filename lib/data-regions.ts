// Region vocabulary shared by server and client code (no dataset import, so this
// file is safe to pull into client bundles).

export const REGIONS = [
  "europe",
  "east-asia",
  "southeast-asia",
  "north-america",
  "oceania",
  "latin-america",
  "middle-east",
  "africa",
  "caribbean",
  "south-asia",
] as const;

export type Region = (typeof REGIONS)[number];

export const REGION_LABEL: Record<string, { en: string; ko: string }> = {
  europe: { en: "Europe", ko: "유럽" },
  "east-asia": { en: "East Asia", ko: "동아시아" },
  "southeast-asia": { en: "Southeast Asia", ko: "동남아시아" },
  "south-asia": { en: "South Asia", ko: "남아시아" },
  "middle-east": { en: "Middle East", ko: "중동" },
  africa: { en: "Africa", ko: "아프리카" },
  "north-america": { en: "North America", ko: "북미" },
  caribbean: { en: "Caribbean", ko: "카리브" },
  "latin-america": { en: "Latin America", ko: "중남미" },
  oceania: { en: "Oceania", ko: "오세아니아" },
};
