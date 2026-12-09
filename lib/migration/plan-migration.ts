/**
 * Pure planner that turns the legacy data model (flat "maintenances" with
 * parent_id chains + free-form "collections") into the new
 * Section → Component → Service structure.
 *
 * Deterministic: the same input always yields the same ids, so running the
 * migration twice (e.g. after an interruption) overwrites instead of duplicating.
 */
import { guessSection, normalizeText, type SectionId } from "@/lib/sections";
import type { CarComponent, ServiceRecord, SpecProperty } from "@/lib/types";
import { deriveServiceFields } from "@/lib/utils/component-status";

export interface LegacyMaintenance {
  id: string;
  maintenance_type?: string | null;
  service_date?: string | null;
  km_at_service?: number | string | null;
  next_service_km?: number | string | null;
  next_service_date?: string | null;
  interval_km?: number | string | null;
  interval_days?: number | string | null;
  notes?: string | null;
  parent_id?: string | null;
}

export interface LegacyCollection {
  id: string;
  name?: string | null;
  items: LegacyItem[];
}

export interface LegacyItem {
  id: string;
  title?: string | null;
  properties?: SpecProperty[] | null;
}

export type PlannedComponent = Omit<CarComponent, "created_at" | "updated_at">;
export type PlannedService = Omit<ServiceRecord, "created_at">;

export interface MigrationPlan {
  components: PlannedComponent[];
  services: PlannedService[];
}

const ACTION_PREFIX =
  /^(cambio|cambios|reemplazo|recambio|service|servicio|revision|control|chequeo|mantenimiento|limpieza)( de| del| a| al)? /;

/** "Cambio de Aceite" → "aceite" */
export function normalizeName(name: string): string {
  let n = normalizeText(name).replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  n = n.replace(ACTION_PREFIX, "").replace(/^(el|la|los|las) /, "");
  return n;
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  // km and days are integers, so "45.000" (es-AR thousands) means 45000.
  const digits = typeof value === "number" ? null : String(value).replace(/[^\d-]/g, "");
  if (digits === "" || digits === "-") return null;
  const n = typeof value === "number" ? value : Number(digits);
  return Number.isFinite(n) ? n : null;
}

function toDate(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

/** Union-find over parent_id links → groups of records that are one maintenance chain. */
function buildChains(records: LegacyMaintenance[]): LegacyMaintenance[][] {
  const byId = new Map(records.map((r) => [r.id, r]));
  const parent = new Map<string, string>(records.map((r) => [r.id, r.id]));
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root)!;
    parent.set(id, root);
    return root;
  };
  for (const r of records) {
    if (r.parent_id && byId.has(r.parent_id)) {
      parent.set(find(r.id), find(r.parent_id));
    }
  }
  const groups = new Map<string, LegacyMaintenance[]>();
  for (const r of records) {
    const root = find(r.id);
    groups.set(root, [...(groups.get(root) ?? []), r]);
  }
  return [...groups.values()];
}

/** The record that represents the current state of a chain (not replaced by another). */
function activeRecord(group: LegacyMaintenance[]): LegacyMaintenance {
  const replaced = new Set(group.map((r) => r.parent_id).filter(Boolean));
  const candidates = group.filter((r) => !replaced.has(r.id));
  const pool = candidates.length ? candidates : group;
  return [...pool].sort((a, b) => {
    const da = toDate(a.service_date) ?? toDate(a.next_service_date) ?? "";
    const dbb = toDate(b.service_date) ?? toDate(b.next_service_date) ?? "";
    // Scheduled (no service date) beats completed: it is the pending next step.
    const sa = a.service_date ? 0 : 1;
    const sb = b.service_date ? 0 : 1;
    if (sa !== sb) return sb - sa;
    return dbb.localeCompare(da);
  })[0];
}

function namesMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < 4) return false;
  return new RegExp(`(^| )${short.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`).test(long);
}

const BRAND_KEY = /^(marca|brand|fabricante)$/;
const MODEL_KEY = /^(modelo|model|codigo|referencia|ref|part number|numero de parte|tipo)$/;

function brandModelFromSpecs(specs: SpecProperty[]): { brand: string | null; model: string | null } {
  let brand: string | null = null;
  let model: string | null = null;
  for (const { key, value } of specs) {
    const k = normalizeText(key);
    if (!brand && BRAND_KEY.test(k) && value.trim()) brand = value.trim();
    if (!model && MODEL_KEY.test(k) && value.trim()) model = value.trim();
  }
  return { brand, model };
}

export function planMigration(input: {
  maintenances: LegacyMaintenance[];
  collections: LegacyCollection[];
}): MigrationPlan {
  const records = input.maintenances.filter((r) => r && r.id);

  // 1. Chains, then merge chains whose current name normalizes to the same thing.
  const merged = new Map<string, LegacyMaintenance[]>();
  for (const chain of buildChains(records)) {
    const active = activeRecord(chain);
    const key = normalizeName(active.maintenance_type ?? "") || `__${active.id}`;
    merged.set(key, [...(merged.get(key) ?? []), ...chain]);
  }

  const components: PlannedComponent[] = [];
  const services: PlannedService[] = [];

  const sortedGroups = [...merged.values()].sort((a, b) =>
    [...a.map((r) => r.id)].sort()[0].localeCompare([...b.map((r) => r.id)].sort()[0])
  );

  for (const group of sortedGroups) {
    const active = activeRecord(group);
    const anchorId = group.map((r) => r.id).sort()[0];
    const componentId = `mig_${anchorId}`;
    const name = (active.maintenance_type ?? "").trim() || "Mantenimiento";
    const section: SectionId | null = guessSection(
      name,
      ...group.map((r) => r.maintenance_type ?? "")
    );

    const ownServices: PlannedService[] = group
      .filter((r) => toDate(r.service_date))
      .map((r) => ({
        id: `mig_${r.id}`,
        component_id: componentId,
        section,
        date: toDate(r.service_date)!,
        km: toNumber(r.km_at_service),
        brand: null,
        model: null,
        cost: null,
        notes: r.notes?.trim() || null,
        legacy_maintenance_id: r.id,
      }));

    const intervalSource =
      [active, ...group].find((r) => toNumber(r.interval_km) || toNumber(r.interval_days)) ?? active;
    const interval_km = toNumber(intervalSource.interval_km);
    const interval_days = toNumber(intervalSource.interval_days);

    const legacyNextKm = toNumber(active.next_service_km);
    const legacyNextDate = toDate(active.next_service_date);

    const derived = deriveServiceFields(
      { interval_km, interval_days, next_due_km: legacyNextKm, next_due_date: legacyNextDate },
      ownServices
    );

    components.push({
      id: componentId,
      section,
      name,
      brand: null,
      model: null,
      icon: null,
      specs: [],
      interval_km,
      interval_days,
      last_service_date: derived.last_service_date,
      last_service_km: derived.last_service_km,
      // Respect explicit due values the user had in the old app (scheduled or edited).
      next_due_km: legacyNextKm ?? derived.next_due_km,
      next_due_date: legacyNextDate ?? derived.next_due_date,
      legacy_ids: group.map((r) => r.id).sort(),
    });
    services.push(...ownServices);
  }

  // 2. Collections → specs of a matching component, or a new component.
  const collections = [...input.collections].sort((a, b) => a.id.localeCompare(b.id));
  for (const coll of collections) {
    const items = [...(coll.items ?? [])].sort((a, b) => a.id.localeCompare(b.id));
    for (const item of items) {
      const title = (item.title ?? "").trim();
      const specs = (item.properties ?? [])
        .filter((p) => p && (p.key ?? "").trim() && (p.value ?? "").trim())
        .map((p) => ({ key: p.key.trim(), value: p.value.trim() }));
      if (!title && specs.length === 0) continue;

      const itemName = normalizeName(title);
      const match = components.find((c) => namesMatch(normalizeName(c.name), itemName));
      const { brand, model } = brandModelFromSpecs(specs);

      if (match) {
        const existingKeys = new Set(match.specs.map((s) => normalizeText(s.key)));
        match.specs.push(...specs.filter((s) => !existingKeys.has(normalizeText(s.key))));
        match.brand = match.brand ?? brand;
        match.model = match.model ?? model;
        match.section = match.section ?? guessSection(coll.name ?? "");
        match.legacy_ids = [...(match.legacy_ids ?? []), item.id];
      } else {
        components.push({
          id: `mig_item_${item.id}`,
          section: guessSection(title) ?? guessSection(coll.name ?? ""),
          name: title || coll.name?.trim() || "Componente",
          brand,
          model,
          icon: null,
          specs,
          interval_km: null,
          interval_days: null,
          last_service_date: null,
          last_service_km: null,
          next_due_km: null,
          next_due_date: null,
          legacy_ids: [item.id],
        });
      }
    }
  }

  // Collections may have assigned a section to a component: keep its history in sync.
  const sectionById = new Map(components.map((c) => [c.id, c.section]));
  for (const s of services) s.section = sectionById.get(s.component_id) ?? null;

  return { components, services };
}
