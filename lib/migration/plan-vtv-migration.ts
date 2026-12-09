/**
 * Pure planner for schema v3: the VTV used to be a component of "Chasis"
 * (catalog part "vtv" or a migrated/custom component named like it). It now
 * lives in Documentación, so each car gets one VTV document built from those
 * components and their services. The original records are archived in place.
 *
 * The fixed document ID allows retries without creating duplicates. An existing
 * VTV document is preserved while the original components and services are archived.
 */
import { suggestExpiry } from "@/lib/documents";
import type { CarComponent, CarDocument, NewDocument, ServiceRecord } from "@/lib/types";
import { normalizeName } from "./plan-migration";

export const MIGRATED_VTV_DOCUMENT_ID = "mig_vtv";

type ComponentLike = Pick<CarComponent, "id" | "name" | "catalog_id" | "last_service_date" | "next_due_date">;
type ServiceLike = Pick<ServiceRecord, "id" | "component_id" | "date" | "notes">;

export interface VtvMigrationPlan {
  /** null when there is nothing to create (no VTV component, or a VTV document already exists). */
  document: (NewDocument & { id: string }) | null;
  archiveComponentIds: string[];
  archiveServiceIds: string[];
}

const VTV_NAME = /(^| )(vtv|itv)( |$)|verificacion tecnica/;

export function isVtvComponent(c: Pick<CarComponent, "name" | "catalog_id">): boolean {
  return c.catalog_id === "vtv" || VTV_NAME.test(normalizeName(c.name ?? ""));
}

const latest = (dates: Array<string | null | undefined>): string | null =>
  dates.filter((d): d is string => !!d).sort().at(-1) ?? null;

export function planVtvMigration(input: {
  components: ComponentLike[];
  services: ServiceLike[];
  documents: Pick<CarDocument, "type">[];
}): VtvMigrationPlan {
  const vtv = input.components.filter(isVtvComponent);
  if (vtv.length === 0) return { document: null, archiveComponentIds: [], archiveServiceIds: [] };

  const ids = new Set(vtv.map((c) => c.id));
  const services = input.services.filter((s) => ids.has(s.component_id));

  const issueDate = latest([...vtv.map((c) => c.last_service_date), ...services.map((s) => s.date)]);
  const expiryDate = latest(vtv.map((c) => c.next_due_date)) ?? suggestExpiry("vtv", issueDate);
  const lastService = [...services].filter((s) => s.date).sort((a, b) => a.date.localeCompare(b.date)).at(-1);

  const alreadyHasVtv = input.documents.some((d) => d.type === "vtv");
  return {
    document: alreadyHasVtv
      ? null
      : {
          id: MIGRATED_VTV_DOCUMENT_ID,
          type: "vtv",
          name: "VTV",
          number: null,
          issue_date: issueDate,
          // Only keep an expiry that is not before the issue date.
          expiry_date: expiryDate && (!issueDate || expiryDate >= issueDate) ? expiryDate : suggestExpiry("vtv", issueDate),
          notes: lastService?.notes?.trim() || null,
        },
    archiveComponentIds: [...ids],
    archiveServiceIds: services.map((s) => s.id),
  };
}
