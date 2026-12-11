import { getCarBodyType } from "@/lib/car-body-types";
import type { ChassisColor } from "@/lib/chassis-colors";
import type { CarInput } from "@/lib/hooks/use-car-mutations";
import { myVehicle, type VehicleTypeId } from "@/lib/vehicle-types";

/** Digits of a free-text number ("50.000 km" → 50000), or null when there are none. */
export function toInt(v: string): number | null {
  const n = parseInt(v.replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

/** Validates brand, model and year. Returns an error message, or null when they are fine. */
export function validateCarBasics(
  { brand, model, year }: { brand: string; model: string; year: string },
  now = new Date(),
): string | null {
  if (!brand.trim() || !model.trim()) return "Completá marca y modelo.";
  const y = toInt(year);
  const max = now.getFullYear() + 1;
  if (!y || y < 1900 || y > max) return `El año tiene que estar entre 1900 y ${max}.`;
  return null;
}

/** Optional km: empty → 0, digits → number, anything else → null (invalid). */
export function parseOptionalKm(v: string): number | null {
  if (!v.trim()) return 0;
  return /\d/.test(v) ? toInt(v) : null;
}

/** Name suggested for a new vehicle: "Toyota Corolla", or "Mi auto" / "Mi moto". */
export function defaultVehicleName(brand: string, model: string, type: VehicleTypeId): string {
  return [brand.trim(), model.trim()].filter(Boolean).join(" ") || myVehicle(type);
}

export interface VehicleDraft {
  vehicle_type: VehicleTypeId;
  name: string;
  brand: string;
  model: string;
  year: string;
  km: string;
  chassis_color: ChassisColor;
  body_type: string;
}

/** Builds the stored input from a validated draft. Throws when brand/model/year/km are invalid. */
export function buildCarInput(draft: VehicleDraft): CarInput {
  const error = validateCarBasics(draft);
  if (error) throw new Error(error);
  const km = parseOptionalKm(draft.km);
  if (km === null) throw new Error("Ingresá un kilometraje válido.");
  return {
    vehicle_type: draft.vehicle_type,
    name: draft.name.trim() || defaultVehicleName(draft.brand, draft.model, draft.vehicle_type),
    brand: draft.brand.trim(),
    model: draft.model.trim(),
    year: toInt(draft.year)!,
    current_km: km,
    chassis_color: draft.chassis_color,
    body_type: getCarBodyType(draft.body_type, draft.vehicle_type).id,
  };
}
