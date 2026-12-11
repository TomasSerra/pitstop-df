import { addMonths, differenceInCalendarDays, format, parseISO } from "date-fns";
import type { LucideIcon } from "lucide-react";
import { ClipboardCheck, CreditCard, FileText, Fuel, IdCard, RectangleHorizontal, ShieldCheck } from "lucide-react";
import type { CarDocument, DocumentTypeId, UserSettings } from "@/lib/types";
import { DEFAULT_USER_SETTINGS } from "@/lib/types";
import type { ComponentStatus } from "@/lib/utils/component-status";
import { VEHICLE_TYPES, type VehicleTypeId } from "@/lib/vehicle-types";

export interface DocumentType {
  id: DocumentTypeId;
  label: string;
  /** Short hint shown in the form. */
  hint: string;
  icon: LucideIcon;
  /** Key of a 3D illustration in lib/part-icons.tsx. */
  iconKey: string;
  /** Usual validity, used to suggest the expiry date from the issue date. */
  validity_months: number | null;
}

export const DOCUMENT_TYPES: Record<DocumentTypeId, DocumentType> = {
  vtv: {
    id: "vtv",
    label: "VTV",
    hint: "Verificación técnica vehicular",
    icon: ClipboardCheck,
    iconKey: "vtv_vehicular",
    validity_months: 12,
  },
  licencia: {
    id: "licencia",
    label: "Registro de conducir",
    hint: "Licencia del conductor",
    icon: IdCard,
    iconKey: "license",
    validity_months: 60,
  },
  seguro: {
    id: "seguro",
    label: "Seguro",
    hint: "Póliza del vehículo",
    icon: ShieldCheck,
    iconKey: "seguro_auto",
    validity_months: 12,
  },
  cedula: {
    id: "cedula",
    label: "Cédula",
    hint: "Cédula verde / azul",
    icon: CreditCard,
    iconKey: "cedula_vehicular",
    validity_months: null,
  },
  patente: {
    id: "patente",
    label: "Patente",
    hint: "Impuesto automotor",
    icon: RectangleHorizontal,
    iconKey: "patente_impuesto",
    validity_months: null,
  },
  gnc: {
    id: "gnc",
    label: "Oblea GNC",
    hint: "Revisión anual del equipo",
    icon: Fuel,
    iconKey: "oblea_gnc",
    validity_months: 12,
  },
  otro: {
    id: "otro",
    label: "Otro",
    hint: "Cualquier otro papel que venza",
    icon: FileText,
    iconKey: "paper",
    validity_months: null,
  },
};

export const DOCUMENT_TYPE_LIST = Object.values(DOCUMENT_TYPES);

const MOTORCYCLE_DOCUMENT_ICONS: Partial<Record<DocumentTypeId, string>> = {
  vtv: "vtv_moto",
  seguro: "seguro_moto",
  cedula: "cedula_moto",
  patente: "patente_moto",
};

export function documentIconKey(id: string | null | undefined, vehicleType: VehicleTypeId): string {
  const definition = documentType(id);
  return (vehicleType === "motorcycle" ? MOTORCYCLE_DOCUMENT_ICONS[definition.id] : undefined) ?? definition.iconKey;
}

/** Document types that apply to a vehicle type, in display order. */
export function documentTypesOf(type: VehicleTypeId): DocumentType[] {
  return VEHICLE_TYPES[type].documentTypes.map((id) => DOCUMENT_TYPES[id]);
}

/** Whether a document applies to a vehicle type (unknown types count as "otro"). */
export function isDocumentAvailable(doc: Pick<CarDocument, "type">, type: VehicleTypeId): boolean {
  return VEHICLE_TYPES[type].documentTypes.includes(documentType(doc.type).id);
}

export function documentType(id: string | null | undefined): DocumentType {
  return DOCUMENT_TYPES[(id as DocumentTypeId) ?? "otro"] ?? DOCUMENT_TYPES.otro;
}

/** Expiry suggested from the issue date and the usual validity of the type. */
export function suggestExpiry(type: DocumentTypeId, issueDate: string | null): string | null {
  const months = DOCUMENT_TYPES[type]?.validity_months;
  if (!issueDate || !months) return null;
  return format(addMonths(parseISO(issueDate), months), "yyyy-MM-dd");
}

export interface DocumentStatusInfo {
  status: ComponentStatus;
  /** Days until expiry (negative = expired), null when it has no expiry. */
  daysRemaining: number | null;
}

/**
 * Same scale as components: expired → "overdue", within the alert threshold
 * (settings.critical_days) → "critical", no expiry → "unknown".
 */
export function getDocumentStatus(
  doc: Pick<CarDocument, "expiry_date">,
  settings: UserSettings = DEFAULT_USER_SETTINGS,
  today: Date = new Date()
): DocumentStatusInfo {
  if (!doc.expiry_date) return { status: "unknown", daysRemaining: null };
  const daysRemaining = differenceInCalendarDays(parseISO(doc.expiry_date), today);
  const status: ComponentStatus =
    daysRemaining < 0 ? "overdue" : daysRemaining <= settings.critical_days ? "critical" : "ok";
  return { status, daysRemaining };
}

export type DocumentWithStatus = CarDocument & { statusInfo: DocumentStatusInfo };

const RANK: Record<ComponentStatus, number> = { overdue: 0, critical: 1, ok: 2, unknown: 3 };

/** Most urgent first, then the closest expiry. */
export function compareDocuments(a: DocumentWithStatus, b: DocumentWithStatus): number {
  const r = RANK[a.statusInfo.status] - RANK[b.statusInfo.status];
  if (r) return r;
  const da = a.statusInfo.daysRemaining ?? Number.POSITIVE_INFINITY;
  const db = b.statusInfo.daysRemaining ?? Number.POSITIVE_INFINITY;
  if (da !== db) return da - db;
  return a.name.localeCompare(b.name, "es");
}
