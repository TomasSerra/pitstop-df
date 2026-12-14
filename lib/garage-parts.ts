/**
 * Builds the list of parts shown in a section: every catalog part of the
 * section (loaded or not) plus custom/legacy components that don't map to one.
 */
import type { CarComponent, ServiceRecord, UserSettings } from "@/lib/types";
import type { SectionId } from "@/lib/sections";
import type { VehicleTypeId } from "@/lib/vehicle-types";
import {
  catalogPart,
  catalogComponentId,
  isKnownPartId,
  matchCatalogPart,
  partsOfSection,
  type CatalogPart,
} from "@/lib/parts-catalog";
import {
  compareUrgency,
  getComponentStatus,
  latestService,
  type ComponentStatusInfo,
} from "@/lib/utils/component-status";

export interface ComponentWithStatus extends CarComponent {
  statusInfo: ComponentStatusInfo;
}

export interface GaragePart extends ComponentWithStatus {
  /** True when the part has no Firestore document yet (never registered). */
  virtual: boolean;
}

/**
 * Sets each component's brand and model from its last change in the history
 * (none without changes). Values stored in older component docs are ignored.
 */
export function withInstalledPart<T extends CarComponent>(components: T[], services: ServiceRecord[]): T[] {
  const history = new Map<string, ServiceRecord[]>();
  for (const s of services) {
    const own = history.get(s.component_id);
    if (own) own.push(s);
    else history.set(s.component_id, [s]);
  }
  return components.map((c) => {
    const last = latestService(history.get(c.id) ?? []);
    return { ...c, brand: last?.brand ?? null, model: last?.model ?? null };
  });
}

/** Placeholder component for a catalog part the user never registered. */
export function virtualPart(part: CatalogPart, settings?: UserSettings): GaragePart {
  const base: CarComponent = {
    id: catalogComponentId(part.id),
    section: part.section,
    name: part.name,
    brand: null,
    model: null,
    icon: part.icon,
    catalog_id: part.id,
    specs: [],
    interval_km: part.interval_km,
    interval_days: part.interval_days,
    last_service_date: null,
    last_service_km: null,
    next_due_km: null,
    next_due_date: null,
  };
  return { ...base, statusInfo: getComponentStatus(base, 0, settings), virtual: true };
}

/**
 * Catalog part a stored component corresponds to in a vehicle type (explicit
 * link or name match). A component linked to a part of another vehicle type
 * that this type doesn't have (e.g. the timing belt on a motorcycle) has none.
 */
export function catalogPartOf(
  component: Pick<CarComponent, "catalog_id" | "name" | "section">,
  type: VehicleTypeId
): CatalogPart | null {
  if (isKnownPartId(component.catalog_id)) return catalogPart(component.catalog_id, type);
  return component.section ? matchCatalogPart(component.name, component.section, type) : null;
}

/**
 * The cabin filter used to live in "electrico"; data saved back then is read
 * as "motor".
 */
export function currentSection(
  section: SectionId | null,
  name: string,
  catalogId: string | null
): SectionId | null {
  if (section !== "electrico") return section;
  const id = catalogId ?? matchCatalogPart(name, "motor", "car")?.id;
  return id === "filtro_habitaculo" ? "motor" : section;
}

/**
 * Order: parts with a due date/km by urgency, then parts with history (most
 * recent first), then loaded parts without history, then never-registered ones.
 */
function tier(p: GaragePart): number {
  if (p.statusInfo.status !== "unknown") return 0;
  if (p.last_service_date) return 1;
  return p.virtual ? 3 : 2;
}

export function sortParts(parts: GaragePart[]): GaragePart[] {
  return parts
    .map((part, index) => ({ part, index }))
    .sort((a, b) => {
      const ta = tier(a.part);
      const tb = tier(b.part);
      if (ta !== tb) return ta - tb;
      if (ta === 0) {
        const byUrgency = compareUrgency(a.part.statusInfo, b.part.statusInfo);
        if (byUrgency) return byUrgency;
      }
      if (ta === 1) {
        const byDate = (b.part.last_service_date ?? "").localeCompare(a.part.last_service_date ?? "");
        if (byDate) return byDate;
      }
      return a.index - b.index;
    })
    .map(({ part }) => part);
}

/** Same total as the section list, without building the individual cards. */
export function countSectionParts(
  section: SectionId,
  components: readonly Pick<CarComponent, "section" | "catalog_id" | "name">[],
  type: VehicleTypeId
): number {
  const covered = new Set<string>();
  let registered = 0;
  for (const component of components) {
    if (component.section !== section) continue;
    registered += 1;
    const part = catalogPartOf(component, type);
    if (part?.section === section) covered.add(part.id);
  }
  return partsOfSection(section, type).length + registered - covered.size;
}

/** All parts of a section of a vehicle type, catalog and custom, sorted for display. */
export function buildSectionParts(
  section: SectionId,
  components: ComponentWithStatus[],
  type: VehicleTypeId,
  settings?: UserSettings
): GaragePart[] {
  // Explicit links first, then the most recently serviced, so duplicates
  // (e.g. two migrated "Aceite" components) keep the most relevant one.
  const own = components
    .filter((c) => c.section === section)
    .sort(
      (a, b) =>
        Number(!!b.catalog_id) - Number(!!a.catalog_id) ||
        (b.last_service_date ?? "").localeCompare(a.last_service_date ?? "")
    );

  const claimed = new Map<string, ComponentWithStatus>();
  const custom: GaragePart[] = [];
  for (const c of own) {
    const part = catalogPartOf(c, type);
    if (part && part.section === section && !claimed.has(part.id)) claimed.set(part.id, c);
    else custom.push({ ...c, virtual: false });
  }

  const catalog: GaragePart[] = partsOfSection(section, type).map((part) => {
    const c = claimed.get(part.id);
    if (!c) return virtualPart(part, settings);
    return { ...c, name: part.name, catalog_id: part.id, icon: c.icon ?? part.icon, virtual: false };
  });

  return sortParts([...catalog, ...custom]);
}
