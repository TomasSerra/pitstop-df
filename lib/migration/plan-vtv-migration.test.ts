import { describe, expect, it } from "vitest";
import { MIGRATED_VTV_DOCUMENT_ID, isVtvComponent, planVtvMigration } from "./plan-vtv-migration";

const comp = (over: { id: string; name: string; catalog_id?: string | null; last_service_date?: string | null; next_due_date?: string | null }) => ({
  catalog_id: null,
  last_service_date: null,
  next_due_date: null,
  ...over,
});
const svc = (id: string, component_id: string, date: string, notes: string | null = null) => ({ id, component_id, date, notes });

describe("isVtvComponent", () => {
  it("matches the catalog part and VTV-like names", () => {
    expect(isVtvComponent({ name: "Lo que sea", catalog_id: "vtv" })).toBe(true);
    expect(isVtvComponent({ name: "VTV", catalog_id: null })).toBe(true);
    expect(isVtvComponent({ name: "Revisión VTV 2025", catalog_id: null })).toBe(true);
    expect(isVtvComponent({ name: "Verificación técnica", catalog_id: null })).toBe(true);
  });
  it("ignores other parts", () => {
    expect(isVtvComponent({ name: "Matafuego", catalog_id: "matafuego" })).toBe(false);
    expect(isVtvComponent({ name: "Levantavidrios", catalog_id: null })).toBe(false);
  });
});

describe("planVtvMigration", () => {
  it("does nothing without VTV components", () => {
    const plan = planVtvMigration({ components: [comp({ id: "c1", name: "Bujías" })], services: [], documents: [] });
    expect(plan).toEqual({ document: null, archiveComponentIds: [], archiveServiceIds: [] });
  });

  it("builds the document from the latest service and archives the component with its services", () => {
    const plan = planVtvMigration({
      components: [
        comp({ id: "vtv1", name: "VTV", last_service_date: "2025-03-10", next_due_date: "2026-03-10" }),
        comp({ id: "c2", name: "Bujías" }),
      ],
      services: [
        svc("s1", "vtv1", "2024-03-01", "Planta Lomas"),
        svc("s2", "vtv1", "2025-03-10", " Planta Quilmes "),
        svc("s3", "c2", "2025-01-01"),
      ],
      documents: [],
    });
    expect(plan.document).toEqual({
      id: MIGRATED_VTV_DOCUMENT_ID,
      type: "vtv",
      name: "VTV",
      number: null,
      issue_date: "2025-03-10",
      expiry_date: "2026-03-10",
      notes: "Planta Quilmes",
    });
    expect(plan.archiveComponentIds).toEqual(["vtv1"]);
    expect(plan.archiveServiceIds).toEqual(["s1", "s2"]);
  });

  it("suggests the expiry (12 months) when the component had none", () => {
    const plan = planVtvMigration({
      components: [comp({ id: "vtv1", name: "VTV" })],
      services: [svc("s1", "vtv1", "2025-06-15")],
      documents: [],
    });
    expect(plan.document?.issue_date).toBe("2025-06-15");
    expect(plan.document?.expiry_date).toBe("2026-06-15");
  });

  it("keeps an existing VTV document but still archives the original records", () => {
    const plan = planVtvMigration({
      components: [comp({ id: "vtv1", name: "VTV" })],
      services: [svc("s1", "vtv1", "2025-06-15")],
      documents: [{ type: "vtv" }],
    });
    expect(plan.document).toBeNull();
    expect(plan.archiveComponentIds).toEqual(["vtv1"]);
    expect(plan.archiveServiceIds).toEqual(["s1"]);
  });
});
