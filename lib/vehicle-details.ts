/**
 * Optional data of a vehicle, loaded after the onboarding. Single registry of
 * every field: where it is shown, how it is edited and how it is displayed.
 *
 * A field belongs to exactly one group per vehicle type: the general sheet
 * ("general") or a section, shown in the card over the 3D stage. Data of a
 * specific part (tire size, oil, battery…) is not here: it lives in that part.
 *
 * Adding a field: its key in `VehicleDetails` and its entry in `VEHICLE_DETAILS`.
 * The forms, the section card and the share sheet are built from this registry.
 */
import type { SectionId } from "@/lib/sections";
import { formatNumber } from "@/lib/utils/format";
import type { VehicleTypeId } from "@/lib/vehicle-types";

/** Stored flat in the car document. Missing or null = not loaded. */
export interface VehicleDetails {
  /** License plate, normalized ("AB123CD"). */
  plate: string | null;
  /** Chassis number, normalized (uppercase, no spaces). */
  vin: string | null;
  /** Trim level ("XEi 2.0 CVT"). */
  trim: string | null;
  engine: string | null;
  displacement_cc: number | null;
  power_hp: number | null;
  fuel: string | null;
  engine_number: string | null;
  gearbox: string | null;
  final_drive: string | null;
  front_brake: string | null;
  rear_brake: string | null;
  abs: string | null;
  paint_code: string | null;
}

export type VehicleDetailId = keyof VehicleDetails;
export type DetailGroup = "general" | SectionId;

interface DetailOption {
  id: string;
  label: string;
  /** Vehicle types that offer it. Missing = all. */
  types?: readonly VehicleTypeId[];
}

export interface VehicleDetailDef {
  id: VehicleDetailId;
  label: string;
  /** Label used where space is tight (section card). Missing = `label`. */
  shortLabel?: string;
  /** Group per vehicle type. null = the type doesn't have this field. */
  group: DetailGroup | Record<VehicleTypeId, DetailGroup | null>;
  /** "code" = identifier: uppercase, monospace, without separators unless `keepSeparators`. */
  kind: "text" | "code" | "number" | "select";
  /** Codes whose dashes or slashes are part of them ("LY9B/B9A"): stored as typed, in uppercase. */
  keepSeparators?: boolean;
  /** Decimals a number keeps. Missing = 0 (rounded). */
  decimals?: number;
  placeholder?: string | Record<VehicleTypeId, string>;
  hint?: string;
  unit?: string;
  options?: readonly DetailOption[];
  copyable?: boolean;
  /** Preselected in "Compartir ficha". */
  sharedByDefault?: boolean;
}

const BRAKE_OPTIONS: readonly DetailOption[] = [
  { id: "disco", label: "Disco" },
  { id: "tambor", label: "Tambor" },
];

/** In display order: the first loaded ones of a section make it to its card. */
export const VEHICLE_DETAILS: readonly VehicleDetailDef[] = [
  {
    id: "trim",
    label: "Versión",
    group: "general",
    kind: "text",
    placeholder: { car: "XEi 2.0 CVT", motorcycle: "ABS" },
    sharedByDefault: true,
  },
  {
    id: "plate",
    label: "Patente",
    group: "general",
    kind: "code",
    placeholder: { car: "AB123CD", motorcycle: "A123BCD" },
    copyable: true,
  },
  {
    id: "vin",
    label: "Número de chasis",
    group: "general",
    kind: "code",
    placeholder: "8AJBA3CD1K1234567",
    hint: "Está en la cédula y grabado en el vehículo.",
    copyable: true,
    sharedByDefault: true,
  },
  {
    id: "engine",
    label: "Motor",
    group: "motor",
    kind: "text",
    placeholder: { car: "1.8 16v", motorcycle: "Monocilíndrico 4T" },
    sharedByDefault: true,
  },
  {
    id: "displacement_cc",
    label: "Cilindrada",
    group: "motor",
    kind: "number",
    unit: "cc",
    placeholder: { car: "1798", motorcycle: "293" },
    sharedByDefault: true,
  },
  {
    id: "gearbox",
    label: "Caja",
    group: { car: "motor", motorcycle: "transmision" },
    kind: "select",
    options: [
      { id: "manual", label: "Manual" },
      { id: "automatica", label: "Automática" },
      { id: "cvt", label: "CVT" },
      { id: "robotizada", label: "Robotizada", types: ["car"] },
      { id: "semiautomatica", label: "Semiautomática", types: ["motorcycle"] },
    ],
  },
  {
    id: "fuel",
    label: "Combustible",
    group: "motor",
    kind: "select",
    options: [
      { id: "nafta", label: "Nafta" },
      { id: "diesel", label: "Diésel", types: ["car"] },
      { id: "nafta_gnc", label: "Nafta y GNC", types: ["car"] },
      { id: "hibrido", label: "Híbrido", types: ["car"] },
      { id: "electrico", label: "Eléctrico" },
    ],
  },
  {
    id: "power_hp",
    label: "Potencia",
    group: "motor",
    kind: "number",
    unit: "CV",
    decimals: 1,
    placeholder: { car: "140", motorcycle: "25" },
  },
  {
    id: "engine_number",
    label: "Número de motor",
    shortLabel: "Nro. de motor",
    group: "motor",
    kind: "code",
    keepSeparators: true,
    placeholder: "2ZR1234567",
    hint: "Está en la cédula, al lado del número de chasis.",
    copyable: true,
  },
  {
    id: "final_drive",
    label: "Transmisión final",
    shortLabel: "Transmisión",
    group: { car: null, motorcycle: "transmision" },
    kind: "select",
    options: [
      { id: "cadena", label: "Cadena" },
      { id: "correa", label: "Correa" },
      { id: "cardan", label: "Cardán" },
    ],
  },
  {
    id: "front_brake",
    label: "Freno delantero",
    shortLabel: "Delantero",
    group: "frenos",
    kind: "select",
    options: BRAKE_OPTIONS,
  },
  {
    id: "rear_brake",
    label: "Freno trasero",
    shortLabel: "Trasero",
    group: "frenos",
    kind: "select",
    options: BRAKE_OPTIONS,
  },
  {
    id: "abs",
    label: "ABS",
    group: "frenos",
    kind: "select",
    options: [
      { id: "si", label: "Sí" },
      { id: "no", label: "No" },
    ],
  },
  {
    id: "paint_code",
    label: "Código de pintura",
    group: "carroceria",
    kind: "code",
    keepSeparators: true,
    placeholder: "1F7",
    hint: "Suele estar en una etiqueta en el marco de la puerta o bajo el capó.",
    copyable: true,
  },
];

const BY_ID = Object.fromEntries(VEHICLE_DETAILS.map((d) => [d.id, d])) as Record<VehicleDetailId, VehicleDetailDef>;

function groupOf(def: VehicleDetailDef, type: VehicleTypeId): DetailGroup | null {
  return typeof def.group === "string" ? def.group : def.group[type];
}

export function detailDef(id: VehicleDetailId): VehicleDetailDef {
  return BY_ID[id];
}

export function detailPlaceholder(def: VehicleDetailDef, type: VehicleTypeId): string | undefined {
  return typeof def.placeholder === "object" ? def.placeholder[type] : def.placeholder;
}

/** Options a vehicle type offers, plus the stored one if it comes from another type. */
export function detailOptions(def: VehicleDetailDef, type: VehicleTypeId, current?: string | null): DetailOption[] {
  return (def.options ?? []).filter((o) => !o.types || o.types.includes(type) || o.id === current);
}

/** Fields of a group for a vehicle type, in display order. */
export function detailsOf(group: DetailGroup, type: VehicleTypeId): VehicleDetailDef[] {
  return VEHICLE_DETAILS.filter((d) => groupOf(d, type) === group);
}

type DetailValues = Partial<VehicleDetails>;

/** Display value of a field, or null when it isn't loaded. */
export function formatDetail(def: VehicleDetailDef, values: DetailValues): string | null {
  const value = values[def.id];
  if (value === null || value === undefined || value === "") return null;
  if (def.id === "plate") return formatPlate(String(value));
  if (def.kind === "number") return `${formatNumber(Number(value), def.decimals)} ${def.unit ?? ""}`.trim();
  if (def.kind === "select") return def.options?.find((o) => o.id === value)?.label ?? String(value);
  return String(value);
}

/** Fields of a group that are loaded, with their display value. */
export function loadedDetails(
  group: DetailGroup,
  type: VehicleTypeId,
  values: DetailValues,
): Array<{ def: VehicleDetailDef; text: string }> {
  return detailsOf(group, type).flatMap((def) => {
    const text = formatDetail(def, values);
    return text ? [{ def, text }] : [];
  });
}

/** Identifier without spaces or separators, in uppercase ("ab 123-cd" → "AB123CD"). */
export function normalizeCode(text: string): string {
  return text.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * Number typed the local way or with a decimal point: "1.798" and "1 798" are
 * thousands, "22,1" and "22.1" decimals. Null when it isn't a number.
 */
function parseNumber(text: string): number | null {
  const compact = text.replace(/\s/g, "");
  const thousands = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(compact);
  const plain = (thousands ? compact.replace(/\./g, "") : compact).replace(",", ".");
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : null;
}

/** Text typed in the form → stored value. Empty → null. Throws when it isn't valid. */
export function parseDetail(def: VehicleDetailDef, text: string): string | number | null {
  const value = text.trim();
  if (!value) return null;
  if (def.kind === "code") {
    const code = normalizeCode(value);
    if (!code) return null;
    return def.keepSeparators ? value.toUpperCase().replace(/\s+/g, " ") : code;
  }
  if (def.kind !== "number") return value;

  let number = parseNumber(value) ?? 0;
  // Under 10 it is in liters ("1.8"), the usual way to name an engine's displacement.
  if (def.id === "displacement_cc" && number < 10) number *= 1000;
  const factor = 10 ** (def.decimals ?? 0);
  number = Math.round(number * factor) / factor;
  if (!number || number > 99999) throw new Error(`Revisá el campo ${def.label.toLowerCase()}: tiene que ser un número.`);
  return number;
}

/** Stored value → text of its form field. */
export function detailToText(def: VehicleDetailDef, values: DetailValues): string {
  const value = values[def.id];
  if (value === null || value === undefined) return "";
  if (def.id === "plate") return formatPlate(String(value));
  return def.kind === "number" ? String(value).replace(".", ",") : String(value);
}

/* -------------------------------- License plate -------------------------------- */

/** Argentine plates: current ones (2016 on) are Mercosur, white; the previous ones, black. */
const PLATE_FORMATS: ReadonlyArray<{ style: "mercosur" | "classic"; pattern: RegExp }> = [
  { style: "mercosur", pattern: /^([A-Z]{2})(\d{3})([A-Z]{2})$/ }, // car
  { style: "mercosur", pattern: /^([A-Z])(\d{3})([A-Z]{3})$/ }, // motorcycle
  { style: "classic", pattern: /^([A-Z]{3})(\d{3})$/ }, // car
  { style: "classic", pattern: /^(\d{3})([A-Z]{3})$/ }, // motorcycle
];

/** "ab123cd" → "AB 123 CD". Unknown formats are kept as typed, normalized. */
export function formatPlate(plate: string): string {
  const code = normalizeCode(plate);
  for (const { pattern } of PLATE_FORMATS) {
    const match = pattern.exec(code);
    if (match) return match.slice(1).join(" ");
  }
  return code;
}

export function plateStyle(plate: string): "mercosur" | "classic" {
  const code = normalizeCode(plate);
  return PLATE_FORMATS.find(({ pattern }) => pattern.test(code))?.style ?? "mercosur";
}

/** Standard 17-character chassis numbers read better in their three blocks. */
export function vinBlocks(vin: string): string[] {
  return vin.length === 17 ? [vin.slice(0, 3), vin.slice(3, 9), vin.slice(9)] : [vin];
}

/* ------------------------------------ Share ------------------------------------ */

export interface ShareItem {
  id: string;
  label: string;
  text: string;
  selected: boolean;
}

type ShareVehicle = DetailValues & { brand: string; model: string; year: number };

/** Everything loaded that can be shared, the vehicle itself first. */
export function shareItems(vehicle: ShareVehicle, type: VehicleTypeId): ShareItem[] {
  const name = [vehicle.brand, vehicle.model].filter(Boolean).join(" ");
  const base = [name, vehicle.year].filter(Boolean).join(" ");
  const details = VEHICLE_DETAILS.filter((d) => groupOf(d, type) !== null).flatMap((def) => {
    const text = formatDetail(def, vehicle);
    return text ? [{ id: def.id, label: def.label, text, selected: !!def.sharedByDefault }] : [];
  });
  return [...(base ? [{ id: "vehicle", label: "Vehículo", text: base, selected: true }] : []), ...details];
}

export function buildShareText(items: ReadonlyArray<Pick<ShareItem, "label" | "text">>): string {
  return items.map(({ label, text }) => `${label}: ${text}`).join("\n");
}
