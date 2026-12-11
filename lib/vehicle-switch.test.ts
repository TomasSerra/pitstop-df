import { describe, expect, it } from "vitest";
import { isDocumentAvailable } from "@/lib/documents";
import { isComponentAvailable, itemsHiddenBySwitch } from "@/lib/vehicle-switch";
import { isHomeSectionIdFor, sectionConfig, sectionsOf, vehicleTypeOf } from "@/lib/vehicle-types";
import type { CarComponent, CarDocument, ServiceRecord } from "@/lib/types";

function comp(partial: Partial<CarComponent> & { id: string; name: string }): CarComponent {
  return {
    section: "motor",
    brand: null,
    model: null,
    icon: null,
    catalog_id: null,
    specs: [],
    interval_km: null,
    interval_days: null,
    last_service_date: null,
    last_service_km: null,
    next_due_km: null,
    next_due_date: null,
    ...partial,
  };
}

const svc = (id: string, component_id: string): ServiceRecord => ({
  id,
  component_id,
  section: null,
  date: "2026-01-01",
  km: null,
  brand: null,
  model: null,
  cost: null,
  notes: null,
});

const docOf = (id: string, type: CarDocument["type"], name: string): CarDocument => ({
  id,
  type,
  name,
  number: null,
  issue_date: null,
  expiry_date: null,
  notes: null,
});

const oil = comp({ id: "cat_aceite_motor", name: "Aceite de motor", catalog_id: "aceite_motor" });
const timing = comp({ id: "cat_distribucion", name: "Kit de distribución", catalog_id: "distribucion" });
const chain = comp({ id: "cat_kit_arrastre", name: "Kit de arrastre", section: "transmision", catalog_id: "kit_arrastre" });
const customBrakes = comp({ id: "c1", name: "Purgado", section: "frenos" });
const customTransmission = comp({ id: "c2", name: "Guía de cadena", section: "transmision" });
const unassigned = comp({ id: "m1", name: "Algo migrado", section: null });

describe("vehicle types", () => {
  it("treats vehicles without a type as cars", () => {
    expect(vehicleTypeOf(undefined)).toBe("car");
    expect(vehicleTypeOf({ vehicle_type: "boat" })).toBe("car");
    expect(vehicleTypeOf({ vehicle_type: "motorcycle" })).toBe("motorcycle");
  });

  it("has per-type sections and labels", () => {
    expect(sectionsOf("car").map((s) => s.id)).not.toContain("transmision");
    expect(sectionsOf("motorcycle").map((s) => s.id)).toContain("transmision");
    expect(sectionConfig("carroceria", "car").label).toBe("Carrocería");
    expect(sectionConfig("carroceria", "motorcycle").label).toBe("Chasis y mandos");
    expect(isHomeSectionIdFor("car", "transmision")).toBe(false);
    expect(isHomeSectionIdFor("motorcycle", "documentacion")).toBe(true);
  });
});

describe("isComponentAvailable", () => {
  it("keeps shared parts and custom components of shared sections", () => {
    for (const type of ["car", "motorcycle"] as const) {
      expect(isComponentAvailable(oil, type)).toBe(true);
      expect(isComponentAvailable(customBrakes, type)).toBe(true);
      expect(isComponentAvailable(unassigned, type)).toBe(true);
    }
  });

  it("hides parts and sections the type doesn't have", () => {
    expect(isComponentAvailable(timing, "motorcycle")).toBe(false);
    expect(isComponentAvailable(chain, "car")).toBe(false);
    expect(isComponentAvailable(customTransmission, "car")).toBe(false);
    expect(isComponentAvailable(customTransmission, "motorcycle")).toBe(true);
  });

  it("filters documents by type", () => {
    expect(isDocumentAvailable({ type: "gnc" }, "car")).toBe(true);
    expect(isDocumentAvailable({ type: "gnc" }, "motorcycle")).toBe(false);
    expect(isDocumentAvailable({ type: "seguro" }, "motorcycle")).toBe(true);
  });
});

describe("itemsHiddenBySwitch", () => {
  const services = [svc("s1", timing.id), svc("s2", timing.id), svc("s3", oil.id), svc("s4", chain.id)];
  const documents = [docOf("d1", "gnc", "Oblea GNC"), docOf("d2", "seguro", "Seguro")];

  it("lists car items a motorcycle doesn't have, with their history", () => {
    const hidden = itemsHiddenBySwitch([oil, timing, customBrakes], services, documents, "car", "motorcycle");
    expect(hidden.components).toEqual([
      { id: timing.id, name: "Kit de distribución", sectionLabel: "Motor", serviceCount: 2 },
    ]);
    expect(hidden.documents).toEqual([{ id: "d1", name: "Oblea GNC", typeLabel: "Oblea GNC" }]);
  });

  it("lists motorcycle items a car doesn't have", () => {
    const hidden = itemsHiddenBySwitch([oil, chain, customTransmission], services, [], "motorcycle", "car");
    expect(hidden.components.map((c) => [c.name, c.sectionLabel, c.serviceCount])).toEqual([
      ["Kit de arrastre", "Transmisión", 1],
      ["Guía de cadena", "Transmisión", 0],
    ]);
  });

  it("is empty when nothing is lost or the type doesn't change", () => {
    expect(itemsHiddenBySwitch([oil, customBrakes], services, [documents[1]], "car", "motorcycle")).toEqual({
      components: [],
      documents: [],
    });
    expect(itemsHiddenBySwitch([timing], services, documents, "car", "car").components).toEqual([]);
  });

  it("doesn't list items already hidden in the current type", () => {
    // A chain kit registered while the vehicle was a motorcycle stays hidden on the car.
    expect(itemsHiddenBySwitch([chain], services, [], "car", "motorcycle").components).toEqual([]);
  });
});
