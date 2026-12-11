/**
 * Every section any vehicle type can have. Each one is tied to a zone of the 3D
 * model (see components/car3d/zones.ts) and groups components. Which sections a
 * vehicle shows, and their labels, depend on its type (lib/vehicle-types.ts):
 * use `sectionsOf(type)` / `sectionConfig(id, type)` in the UI.
 */
export const SECTION_IDS = [
  "motor",
  "transmision",
  "tren_delantero",
  "tren_trasero",
  "frenos",
  "neumaticos",
  "electrico",
  "carroceria",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

export interface SectionConfig {
  id: SectionId;
  label: string;
  description: string;
  /** Key of an icon in lib/part-icons.tsx */
  icon: string;
}

export const SECTIONS: Record<SectionId, SectionConfig> = {
  motor: {
    id: "motor",
    label: "Motor",
    description: "Mantené al día las piezas clave de tu motor",
    icon: "engine",
  },
  transmision: {
    id: "transmision",
    label: "Transmisión",
    description: "Cadena, piñón y corona",
    icon: "transmision",
  },
  tren_delantero: {
    id: "tren_delantero",
    label: "Tren delantero",
    description: "Suspensión, dirección y transmisión delantera",
    icon: "tren_delantero",
  },
  tren_trasero: {
    id: "tren_trasero",
    label: "Tren trasero",
    description: "Suspensión y componentes del eje trasero",
    icon: "tren_trasero",
  },
  frenos: {
    id: "frenos",
    label: "Frenos",
    description: "Pastillas, discos y líquido de frenos",
    icon: "seccion_frenos",
  },
  neumaticos: {
    id: "neumaticos",
    label: "Neumáticos",
    description: "Cubiertas, rotación, alineación y balanceo",
    icon: "tire",
  },
  electrico: {
    id: "electrico",
    label: "Eléctrico",
    description: "Batería, luces, aire acondicionado y climatización",
    icon: "electrico",
  },
  carroceria: {
    id: "carroceria",
    label: "Carrocería",
    description: "Exterior, interior y habitáculo",
    icon: "body",
  },
};

export const SECTION_LIST: SectionConfig[] = SECTION_IDS.map((id) => SECTIONS[id]);

/**
 * Sections shown on the 3D home: the vehicle sections plus "documentacion"
 * (VTV, registro, seguro…), which has a zone on the model but holds documents,
 * not components — so it is not a `SectionId`.
 */
export const DOCUMENTS_SECTION_ID = "documentacion" as const;
export const HOME_SECTION_IDS = [...SECTION_IDS, DOCUMENTS_SECTION_ID] as const;
export type HomeSectionId = (typeof HOME_SECTION_IDS)[number];

export interface HomeSectionConfig extends Omit<SectionConfig, "id"> {
  id: HomeSectionId;
}

export const HOME_SECTIONS: Record<HomeSectionId, HomeSectionConfig> = {
  ...SECTIONS,
  documentacion: {
    id: DOCUMENTS_SECTION_ID,
    label: "Documentación",
    description: "VTV, registro, seguro y demás vencimientos",
    icon: "document",
  },
};

export const HOME_SECTION_LIST: HomeSectionConfig[] = HOME_SECTION_IDS.map((id) => HOME_SECTIONS[id]);

export function isHomeSectionId(value: unknown): value is HomeSectionId {
  return typeof value === "string" && (HOME_SECTION_IDS as readonly string[]).includes(value);
}

export function isSectionId(value: unknown): value is SectionId {
  return typeof value === "string" && (SECTION_IDS as readonly string[]).includes(value);
}

/** Lowercase and strip accents so keyword matching is forgiving. */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Ordered keyword rules: the first rule whose keyword appears in the text wins,
 * so more specific phrases go first (e.g. "disco de embrague" before "disco").
 */
const KEYWORD_RULES: Array<[string, SectionId]> = [
  // Climate (electrical section)
  ["habitaculo", "motor"],
  ["polen", "motor"],
  ["aire acondicionado", "electrico"],
  // Body & cabin
  ["vtv", "carroceria"],
  ["matafuego", "carroceria"],
  ["tapizado", "carroceria"],
  ["lavado", "carroceria"],
  ["escobilla", "carroceria"],
  ["limpiaparabrisas", "carroceria"],
  ["pintura", "carroceria"],
  ["encerado", "carroceria"],
  ["pulido", "carroceria"],
  ["carroceria", "carroceria"],
  ["interior", "carroceria"],
  // Drivetrain pieces that would otherwise match "disco"
  ["embrague", "motor"],
  // Brakes
  ["freno", "frenos"],
  ["pastilla", "frenos"],
  ["disco", "frenos"],
  ["pinza", "frenos"],
  ["caliper", "frenos"],
  // Tires
  ["neumatico", "neumaticos"],
  ["cubierta", "neumaticos"],
  ["goma", "neumaticos"],
  ["rotacion", "neumaticos"],
  ["alineacion", "neumaticos"],
  ["balanceo", "neumaticos"],
  ["llanta", "neumaticos"],
  ["rueda", "neumaticos"],
  // Electrical
  ["bateria", "electrico"],
  ["alternador", "electrico"],
  ["arranque", "electrico"],
  ["lampara", "electrico"],
  ["luces", "electrico"],
  ["luz", "electrico"],
  ["fusible", "electrico"],
  ["electric", "electrico"],
  // Rear axle (before generic suspension words)
  ["tren trasero", "tren_trasero"],
  ["trasero", "tren_trasero"],
  ["trasera", "tren_trasero"],
  // Front axle
  ["tren delantero", "tren_delantero"],
  ["amortiguador", "tren_delantero"],
  ["rotula", "tren_delantero"],
  ["extremo", "tren_delantero"],
  ["direccion", "tren_delantero"],
  ["parrilla", "tren_delantero"],
  ["bieleta", "tren_delantero"],
  ["buje", "tren_delantero"],
  ["homocinetica", "tren_delantero"],
  ["semieje", "tren_delantero"],
  ["suspension", "tren_delantero"],
  ["delantero", "tren_delantero"],
  ["delantera", "tren_delantero"],
  // Engine
  ["aceite", "motor"],
  ["filtro", "motor"],
  ["bujia", "motor"],
  ["correa", "motor"],
  ["distribucion", "motor"],
  ["refrigerante", "motor"],
  ["anticongelante", "motor"],
  ["inyector", "motor"],
  ["bomba de agua", "motor"],
  ["tensor", "motor"],
  ["caja", "motor"],
  ["transmision", "motor"],
  ["motor", "motor"],
];

/** Best-effort guess of a section from free text. Returns null if nothing matches. */
export function guessSection(...texts: Array<string | null | undefined>): SectionId | null {
  const haystack = normalizeText(texts.filter(Boolean).join(" "));
  if (!haystack) return null;
  for (const [keyword, section] of KEYWORD_RULES) {
    if (haystack.includes(keyword)) return section;
  }
  return null;
}
