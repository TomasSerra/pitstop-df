/**
 * What a vehicle shows depends on its type. Items registered under another type
 * that this one doesn't have (a car's timing belt on a motorcycle, a GNC sticker…)
 * are kept in Firestore but hidden, and come back if the type is changed back.
 */
import { documentType, isDocumentAvailable } from "@/lib/documents";
import { catalogPartOf } from "@/lib/garage-parts";
import { isKnownPartId } from "@/lib/parts-catalog";
import { sectionConfig, hasSection, type VehicleTypeId } from "@/lib/vehicle-types";
import type { CarComponent, CarDocument, ServiceRecord } from "@/lib/types";

/**
 * A component is shown in a vehicle type when its catalog part exists there,
 * or, for custom components (no catalog link), when its section does. Components without a
 * section (migrated, not reviewed yet) are always shown so they can be assigned.
 */
export function isComponentAvailable(
  component: Pick<CarComponent, "catalog_id" | "name" | "section">,
  type: VehicleTypeId
): boolean {
  if (!component.section) return true;
  if (catalogPartOf(component, type)) return true;
  // Linked to a part of another type that this one doesn't have.
  if (isKnownPartId(component.catalog_id)) return false;
  return hasSection(type, component.section);
}

export interface HiddenComponent {
  id: string;
  name: string;
  sectionLabel: string;
  /** Number of changes registered for it. */
  serviceCount: number;
}

export interface HiddenItems {
  components: HiddenComponent[];
  documents: Array<Pick<CarDocument, "id" | "name"> & { typeLabel: string }>;
}

/**
 * Registered items (stored components, with their history, and documents) of a
 * vehicle of type `from` that would be hidden after changing it to `to`.
 */
export function itemsHiddenBySwitch(
  components: CarComponent[],
  services: ServiceRecord[],
  documents: CarDocument[],
  from: VehicleTypeId,
  to: VehicleTypeId
): HiddenItems {
  if (from === to) return { components: [], documents: [] };
  const counts = new Map<string, number>();
  for (const s of services) counts.set(s.component_id, (counts.get(s.component_id) ?? 0) + 1);

  return {
    components: components
      .filter((c) => isComponentAvailable(c, from) && !isComponentAvailable(c, to))
      .map((c) => ({
        id: c.id,
        name: (c.catalog_id && catalogPartOf(c, from)?.name) || c.name,
        sectionLabel: c.section ? sectionConfig(c.section, from).label : "Sin sección",
        serviceCount: counts.get(c.id) ?? 0,
      })),
    documents: documents
      .filter((d) => isDocumentAvailable(d, from) && !isDocumentAvailable(d, to))
      .map((d) => ({ id: d.id, name: d.name, typeLabel: documentType(d.type).label })),
  };
}
