import { describe, expect, it } from "vitest";
import { buildSectionParts, type ComponentWithStatus } from "@/lib/garage-parts";
import { iconKeyForComponent } from "@/lib/part-icons";
import { PARTS_CATALOG, matchCatalogPart, partsOfSection } from "@/lib/parts-catalog";
import { SECTION_IDS } from "@/lib/sections";
import { getComponentStatus } from "@/lib/utils/component-status";
import type { CarComponent } from "@/lib/types";

const TODAY = new Date("2026-06-01");

function comp(partial: Partial<CarComponent> & { id: string; name: string }): ComponentWithStatus {
  const c: CarComponent = {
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
  return { ...c, statusInfo: getComponentStatus(c, 50000, undefined, TODAY) };
}

describe("parts catalog", () => {
  it("has unique ids and parts in every section", () => {
    const ids = PARTS_CATALOG.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SECTION_IDS) expect(partsOfSection(s).length).toBeGreaterThan(3);
  });

  it("includes battery and A/C in the electrical section", () => {
    const names = partsOfSection("electrico").map((p) => p.name);
    expect(names).toContain("Batería");
    expect(names).toContain("Aire acondicionado");
  });

  it("matches free-text names, preferring the most specific alias", () => {
    expect(matchCatalogPart("Cambio de aceite", "motor")?.id).toBe("aceite_motor");
    expect(matchCatalogPart("Filtro de aceite", "motor")?.id).toBe("filtro_aceite");
    expect(matchCatalogPart("Cambio de Bujías NGK", "motor")?.id).toBe("bujias");
    expect(matchCatalogPart("Aceite de caja", "motor")?.id).toBe("aceite_caja");
    expect(matchCatalogPart("Pastillas traseras", "frenos")?.id).toBe("pastillas_tras");
    expect(matchCatalogPart("Filtro de habitáculo", "motor")?.id).toBe("filtro_habitaculo");
    expect(matchCatalogPart("Turbo", "motor")).toBeNull();
  });
});

describe("component icons", () => {
  it("uses current artwork for stored catalog links and migrated names", () => {
    expect(iconKeyForComponent(comp({
      id: "cat_filtro_combustible",
      name: "Repuesto original",
      catalog_id: "filtro_combustible",
      icon: "fuel",
    }))).toBe("filtro_combustible");
    expect(iconKeyForComponent(comp({
      id: "mig_1",
      name: "Cambio de bomba de agua",
      icon: "coolant",
    }))).toBe("bomba_agua");
  });

  it("keeps the saved icon or section fallback for custom components", () => {
    const component = comp({ id: "custom_1", name: "Turbo", icon: "generic" });
    expect(iconKeyForComponent(component)).toBe("generic");
    expect(iconKeyForComponent({ ...component, icon: null })).toBe("engine");
  });
});

describe("buildSectionParts", () => {
  it("lists every catalog part, merging stored ones and keeping custom ones", () => {
    const parts = buildSectionParts(
      "motor",
      [
        comp({ id: "mig_1", name: "Cambio de aceite", last_service_date: "2026-01-01", last_service_km: 45000 }),
        comp({ id: "mig_2", name: "Turbo" }),
      ],
      undefined
    );
    expect(parts).toHaveLength(partsOfSection("motor").length + 1);
    const oil = parts.find((p) => p.id === "mig_1")!;
    expect(oil).toMatchObject({ name: "Aceite de motor", catalog_id: "aceite_motor", virtual: false });
    expect(parts.find((p) => p.id === "cat_aceite_motor")).toBeUndefined();
    expect(parts.find((p) => p.id === "mig_2")?.virtual).toBe(false);
    expect(parts.find((p) => p.id === "cat_bujias")?.virtual).toBe(true);
  });

  it("puts parts closest to their due first, then serviced ones, then the rest", () => {
    const parts = buildSectionParts("motor", [
      comp({ id: "a", name: "Bujías", catalog_id: "bujias", last_service_date: "2025-01-01" }),
      comp({ id: "b", name: "Aceite", catalog_id: "aceite_motor", last_service_km: 40000, next_due_km: 52000 }),
      comp({ id: "c", name: "Filtro de aire", catalog_id: "filtro_aire", last_service_km: 30000, next_due_km: 49000 }),
      comp({ id: "d", name: "Correa", catalog_id: "correa_accesorios" }),
    ]);
    expect(parts.slice(0, 4).map((p) => p.id)).toEqual(["c", "b", "a", "d"]);
    expect(parts.slice(4).every((p) => p.virtual)).toBe(true);
    expect(parts[4].id).toBe("cat_filtro_aceite"); // catalog order among unregistered parts
  });
});
