import type { SectionId } from "@/lib/sections";
import type { CarBodyType } from "@/lib/car-body-types";
import type { ChassisColor } from "@/lib/chassis-colors";
import type { VehicleDetails } from "@/lib/vehicle-details";
import type { VehicleTypeId } from "@/lib/vehicle-types";

export type { SectionId };

/**
 * A vehicle of the user (car, motorcycle…). Named `Car` for historical reasons.
 * Its optional data (plate, chassis number, engine…) is described in lib/vehicle-details.ts.
 */
export interface Car extends Partial<VehicleDetails> {
  id: string;
  /** Kind of vehicle. Missing = "car" (saved before vehicle types existed). */
  vehicle_type?: VehicleTypeId;
  /** Brand + model is also how the vehicle is called: see `vehicleName`. */
  brand: string;
  model: string;
  year: number;
  current_km: number;
  chassis_color?: ChassisColor;
  /** 3D model shown on the home screen. Missing or of another type = the type's default. */
  body_type?: CarBodyType;
  /** 2 = data lives in components/services. Missing = legacy data not migrated yet. */
  schema_version?: number;
  /** True once the user confirmed the sections assigned by the migration. */
  migration_reviewed?: boolean;
  created_at: string;
  updated_at: string;
}

export interface SpecProperty {
  key: string;
  value: string;
}

export type ChangeIntervalUnit = "day" | "week" | "month" | "year";

export interface ChangeInterval {
  amount: number;
  unit: ChangeIntervalUnit;
}

/** A part of the car that gets serviced (e.g. "Bujías" inside "Motor"). */
export interface CarComponent {
  id: string;
  /** null only for migrated components the user hasn't assigned yet. */
  section: SectionId | null;
  name: string;
  /** Brand and model of the part installed in the last change. Read from the history, never stored or edited here. */
  brand: string | null;
  model: string | null;
  /** Key of an icon in lib/part-icons.ts */
  icon: string | null;
  /** Id of the part in lib/parts-catalog.ts (null for custom/legacy components). */
  catalog_id?: string | null;
  specs: SpecProperty[];
  interval_km: number | null;
  interval_days: number | null;
  interval_time?: ChangeInterval | null;
  last_service_date: string | null; // yyyy-MM-dd
  last_service_km: number | null;
  next_due_km: number | null;
  next_due_date: string | null; // yyyy-MM-dd
  legacy_ids?: string[];
  created_at?: unknown;
  updated_at?: unknown;
}

/** One change/maintenance performed on a component. */
export interface ServiceRecord {
  id: string;
  component_id: string;
  section: SectionId | null;
  date: string; // yyyy-MM-dd
  km: number | null;
  brand: string | null;
  model: string | null;
  cost: number | null;
  notes: string | null;
  legacy_maintenance_id?: string;
  created_at?: unknown;
}

export type NewComponent = Omit<
  CarComponent,
  "id" | "brand" | "model" | "created_at" | "updated_at" | "legacy_ids"
>;

export type NewService = Omit<ServiceRecord, "id" | "created_at" | "legacy_maintenance_id">;

/** Kinds of car paperwork that can expire (see lib/documents.ts). */
export type DocumentTypeId = "vtv" | "licencia" | "seguro" | "cedula" | "patente" | "gnc" | "otro";

/** A piece of paperwork of the car (VTV, registro, seguro…) with an optional expiry date. */
export interface CarDocument {
  id: string;
  type: DocumentTypeId;
  /** Type label for new records. Older records may have a custom reference. */
  name: string;
  /** Policy / certificate / license number. */
  number: string | null;
  issue_date: string | null; // yyyy-MM-dd
  expiry_date: string | null; // yyyy-MM-dd
  notes: string | null;
  created_at?: unknown;
  updated_at?: unknown;
}

export type NewDocument = Omit<CarDocument, "id" | "created_at" | "updated_at">;
export type DocumentData = Pick<CarDocument, "number" | "issue_date" | "expiry_date" | "notes">;

export interface UserSettings {
  critical_km: number;
  critical_days: number;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  critical_km: 5000,
  critical_days: 60,
};

export type MaintenanceStatus = "overdue" | "critical" | "ok";

// Wishlist types
export interface WishlistSection {
  id: string;
  name: string;
  created_at: string;
}

export interface WishlistProduct {
  id: string;
  title: string;
  description: string | null;
  link: string | null;
  price: number | null;
  created_at: string;
}
