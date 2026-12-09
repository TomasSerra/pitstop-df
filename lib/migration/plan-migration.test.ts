import { describe, expect, it } from "vitest";
import { normalizeName, planMigration, type LegacyMaintenance } from "./plan-migration";

const m = (over: Partial<LegacyMaintenance> & { id: string }): LegacyMaintenance => ({
  maintenance_type: "Cambio de aceite",
  service_date: null,
  km_at_service: null,
  next_service_km: null,
  next_service_date: null,
  interval_km: null,
  interval_days: null,
  notes: null,
  parent_id: null,
  ...over,
});

describe("normalizeName", () => {
  it("strips action prefixes and accents", () => {
    expect(normalizeName("Cambio de Aceite")).toBe("aceite");
    expect(normalizeName("Reemplazo de bujías")).toBe("bujias");
    expect(normalizeName("Filtro de aire")).toBe("filtro de aire");
  });
});

describe("planMigration", () => {
  it("turns a parent_id chain into one component with its full history", () => {
    const plan = planMigration({
      maintenances: [
        m({ id: "a", service_date: "2024-01-10", km_at_service: 50000, interval_km: 10000, interval_days: 365 }),
        m({ id: "b", parent_id: "a", service_date: "2025-01-15", km_at_service: 60000, interval_km: 10000, interval_days: 365, next_service_km: 70000, next_service_date: "2026-01-15" }),
      ],
      collections: [],
    });
    expect(plan.components).toHaveLength(1);
    const c = plan.components[0];
    expect(c.id).toBe("mig_a");
    expect(c.section).toBe("motor");
    expect(c.last_service_date).toBe("2025-01-15");
    expect(c.last_service_km).toBe(60000);
    expect(c.next_due_km).toBe(70000);
    expect(c.next_due_date).toBe("2026-01-15");
    expect(plan.services.map((s) => s.id).sort()).toEqual(["mig_a", "mig_b"]);
    expect(plan.services.every((s) => s.component_id === "mig_a")).toBe(true);
  });

  it("merges separate chains with the same normalized name", () => {
    const plan = planMigration({
      maintenances: [
        m({ id: "x1", maintenance_type: "Cambio de aceite", service_date: "2023-05-01", km_at_service: 40000 }),
        m({ id: "x2", maintenance_type: "Aceite", service_date: "2024-05-01", km_at_service: 50000 }),
      ],
      collections: [],
    });
    expect(plan.components).toHaveLength(1);
    expect(plan.services).toHaveLength(2);
  });

  it("keeps a scheduled maintenance as the next due date without creating a service", () => {
    const plan = planMigration({
      maintenances: [
        m({ id: "s1", maintenance_type: "Pastillas de freno", next_service_date: "2027-03-01", next_service_km: 90000 }),
      ],
      collections: [],
    });
    expect(plan.services).toHaveLength(0);
    expect(plan.components[0]).toMatchObject({
      section: "frenos",
      next_due_date: "2027-03-01",
      next_due_km: 90000,
      last_service_date: null,
    });
  });

  it("computes next due from intervals when the legacy record had none", () => {
    const plan = planMigration({
      maintenances: [m({ id: "r", maintenance_type: "Rotación de neumáticos", service_date: "2025-06-01", km_at_service: 30000, interval_km: 10000, interval_days: 180 })],
      collections: [],
    });
    expect(plan.components[0]).toMatchObject({
      section: "neumaticos",
      next_due_km: 40000,
      next_due_date: "2025-11-28",
    });
  });

  it("maps sections by keyword and leaves unknown ones unassigned", () => {
    const plan = planMigration({
      maintenances: [
        m({ id: "1", maintenance_type: "Amortiguadores traseros" }),
        m({ id: "2", maintenance_type: "Batería" }),
        m({ id: "3", maintenance_type: "Seguro" }),
        m({ id: "4", maintenance_type: "Filtro de habitáculo" }),
        m({ id: "5", maintenance_type: "Kit de embrague" }),
      ],
      collections: [],
    });
    const byId = Object.fromEntries(plan.components.map((c) => [c.id, c.section]));
    expect(byId).toEqual({
      mig_1: "tren_trasero",
      mig_2: "electrico",
      mig_3: null,
      mig_4: "motor",
      mig_5: "motor",
    });
  });

  it("attaches collection items as specs of a matching component", () => {
    const plan = planMigration({
      maintenances: [m({ id: "b1", maintenance_type: "Cambio de bujías", service_date: "2025-01-01", km_at_service: 1000 })],
      collections: [
        {
          id: "c1",
          name: "Motor",
          items: [
            { id: "i1", title: "Bujías", properties: [{ key: "Marca", value: "NGK" }, { key: "Modelo", value: "IFR7G-9H" }] },
            { id: "i2", title: "Aceite", properties: [{ key: "Viscosidad", value: "5W-30" }] },
          ],
        },
      ],
    });
    const bujias = plan.components.find((c) => c.id === "mig_b1")!;
    expect(bujias.brand).toBe("NGK");
    expect(bujias.model).toBe("IFR7G-9H");
    expect(bujias.specs).toHaveLength(2);

    const aceite = plan.components.find((c) => c.id === "mig_item_i2")!;
    expect(aceite.section).toBe("motor");
    expect(aceite.specs).toEqual([{ key: "Viscosidad", value: "5W-30" }]);
  });

  it("uses the collection name as a section hint and syncs service sections", () => {
    const plan = planMigration({
      maintenances: [m({ id: "k", maintenance_type: "Kit X", service_date: "2025-01-01" })],
      collections: [{ id: "c", name: "Frenos", items: [{ id: "i", title: "Kit X", properties: [] }] }],
    });
    expect(plan.components[0].section).toBe("frenos");
    expect(plan.services[0].section).toBe("frenos");
  });

  it("is deterministic regardless of input order", () => {
    const records = [
      m({ id: "a", service_date: "2024-01-10" }),
      m({ id: "b", parent_id: "a", service_date: "2025-01-15" }),
      m({ id: "c", maintenance_type: "Batería", service_date: "2025-02-01" }),
    ];
    const one = planMigration({ maintenances: records, collections: [] });
    const two = planMigration({ maintenances: [...records].reverse(), collections: [] });
    expect(one.components.map((c) => c.id)).toEqual(two.components.map((c) => c.id));
    expect(one.services.map((s) => s.id).sort()).toEqual(two.services.map((s) => s.id).sort());
  });

  it("tolerates numbers stored as strings and invalid dates", () => {
    const plan = planMigration({
      maintenances: [m({ id: "z", service_date: "2025-03-04", km_at_service: "45.000" as unknown as number, next_service_date: "" })],
      collections: [],
    });
    expect(plan.services[0].km).toBe(45000);
    expect(plan.components[0].next_due_date).toBeNull();
  });
});
