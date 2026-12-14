/**
 * Kinds of vehicle the app supports. The type decides which sections (and their
 * labels) the vehicle has, which catalog parts and documents apply (see
 * lib/parts-catalog.ts, lib/documents.ts) and which 3D models can be picked
 * (lib/car-body-types.ts).
 *
 * Adding a type: an entry here, its parts in `DEFS_BY_TYPE` (lib/parts-catalog.ts),
 * its 3D models (lib/car-body-types.ts + components/car3d/vehicle-models.ts) and
 * its base zones (components/car3d/zones.ts).
 */
import {
  DOCUMENTS_SECTION_ID,
  HOME_SECTIONS,
  SECTIONS,
  type HomeSectionConfig,
  type HomeSectionId,
  type SectionConfig,
  type SectionId,
} from "@/lib/sections";
import type { DocumentTypeId } from "@/lib/types";

export const VEHICLE_TYPE_IDS = ["car", "motorcycle"] as const;
export type VehicleTypeId = (typeof VEHICLE_TYPE_IDS)[number];

export interface VehicleType {
  id: VehicleTypeId;
  /** "Auto" / "Moto" */
  label: string;
  /** Lowercase noun used in sentences: "auto" / "moto". */
  noun: string;
  /** Definite article for the noun: "el auto" / "la moto". */
  article: "el" | "la";
  /** Key of an icon in lib/part-icons.tsx */
  icon: string;
  /** Sections of this vehicle, in display order. */
  sections: readonly SectionId[];
  /** Per-type label/description/icon of a section. */
  sectionOverrides: Partial<Record<SectionId, Partial<Omit<SectionConfig, "id">>>>;
  /** Paperwork that applies to this vehicle, in display order. */
  documentTypes: readonly DocumentTypeId[];
}

export const VEHICLE_TYPES: Record<VehicleTypeId, VehicleType> = {
  car: {
    id: "car",
    label: "Auto",
    noun: "auto",
    article: "el",
    icon: "body",
    sections: ["motor", "tren_delantero", "tren_trasero", "frenos", "neumaticos", "electrico", "carroceria"],
    sectionOverrides: {},
    documentTypes: ["vtv", "licencia", "seguro", "cedula", "patente", "gnc", "otro"],
  },
  motorcycle: {
    id: "motorcycle",
    label: "Moto",
    noun: "moto",
    article: "la",
    icon: "moto",
    sections: [
      "motor",
      "transmision",
      "tren_delantero",
      "tren_trasero",
      "frenos",
      "neumaticos",
      "electrico",
      "carroceria",
    ],
    sectionOverrides: {
      motor: { description: "Aceite, filtros, bujía y válvulas", icon: "motor_moto" },
      tren_delantero: { description: "Horquilla, dirección y rueda delantera", icon: "horquilla" },
      tren_trasero: { description: "Amortiguador, basculante y rueda trasera", icon: "tren_trasero_moto" },
      frenos: { description: "Pastillas, discos y líquido de frenos", icon: "frenos_moto" },
      neumaticos: { description: "Cubiertas, cámaras, presión y llantas", icon: "cubierta_moto" },
      electrico: { description: "Batería, luces y sistema de carga" },
      carroceria: { label: "Chasis y mandos", description: "Cables, caballete, carenado y limpieza", icon: "chasis_moto" },
    },
    documentTypes: ["vtv", "licencia", "seguro", "cedula", "patente", "otro"],
  },
};

export const VEHICLE_TYPE_LIST: VehicleType[] = VEHICLE_TYPE_IDS.map((id) => VEHICLE_TYPES[id]);

export const DEFAULT_VEHICLE_TYPE: VehicleTypeId = "car";

export function isVehicleTypeId(value: unknown): value is VehicleTypeId {
  return typeof value === "string" && (VEHICLE_TYPE_IDS as readonly string[]).includes(value);
}

/** Type of a vehicle (cars saved before types existed have none: they are cars). */
export function vehicleTypeOf(vehicle: { vehicle_type?: string | null } | null | undefined): VehicleTypeId {
  return isVehicleTypeId(vehicle?.vehicle_type) ? vehicle.vehicle_type : DEFAULT_VEHICLE_TYPE;
}

export function getVehicleType(id: VehicleTypeId | null | undefined): VehicleType {
  return VEHICLE_TYPES[id ?? DEFAULT_VEHICLE_TYPE] ?? VEHICLE_TYPES[DEFAULT_VEHICLE_TYPE];
}

/** Section config with the vehicle type's own label/description/icon. */
export function sectionConfig(id: SectionId, type: VehicleTypeId): SectionConfig {
  return { ...SECTIONS[id], ...VEHICLE_TYPES[type].sectionOverrides[id], id };
}

export function hasSection(type: VehicleTypeId, id: SectionId | null | undefined): id is SectionId {
  return !!id && VEHICLE_TYPES[type].sections.includes(id);
}

export function sectionsOf(type: VehicleTypeId): SectionConfig[] {
  return VEHICLE_TYPES[type].sections.map((id) => sectionConfig(id, type));
}

export function homeSectionIdsOf(type: VehicleTypeId): HomeSectionId[] {
  return [...VEHICLE_TYPES[type].sections, DOCUMENTS_SECTION_ID];
}

export function homeSectionConfig(id: HomeSectionId, type: VehicleTypeId): HomeSectionConfig {
  return id === DOCUMENTS_SECTION_ID ? HOME_SECTIONS[id] : sectionConfig(id, type);
}

export function homeSectionsOf(type: VehicleTypeId): HomeSectionConfig[] {
  return homeSectionIdsOf(type).map((id) => homeSectionConfig(id, type));
}

export function isHomeSectionIdFor(type: VehicleTypeId, value: unknown): value is HomeSectionId {
  return typeof value === "string" && (homeSectionIdsOf(type) as string[]).includes(value);
}

/** What a vehicle is called everywhere: "Toyota Corolla" (or "Mi auto" / "Mi moto" without brand and model). */
export function vehicleName(
  vehicle: { brand?: string | null; model?: string | null; vehicle_type?: string | null },
): string {
  const name = [vehicle.brand?.trim(), vehicle.model?.trim()].filter(Boolean).join(" ");
  return name || myVehicle(vehicleTypeOf(vehicle));
}

/** "del auto" / "de la moto" */
export function ofTheVehicle(type: VehicleTypeId): string {
  const { article, noun } = VEHICLE_TYPES[type];
  return article === "el" ? `del ${noun}` : `de la ${noun}`;
}

/** "Mi auto" / "Mi moto" */
export function myVehicle(type: VehicleTypeId): string {
  return `Mi ${VEHICLE_TYPES[type].noun}`;
}
