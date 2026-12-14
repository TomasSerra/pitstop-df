import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { documentIconKey, documentTypesOf } from "@/lib/documents";
import { buildSectionParts, countSectionParts, withInstalledPart, type ComponentWithStatus } from "@/lib/garage-parts";
import { iconKeyForComponent, PART_ICONS } from "@/lib/part-icons";
import { CATALOGS, matchCatalogPart, partsOfSection } from "@/lib/parts-catalog";
import { homeSectionsOf, VEHICLE_TYPE_IDS, VEHICLE_TYPES } from "@/lib/vehicle-types";
import { getComponentStatus } from "@/lib/utils/component-status";
import type { CarComponent, ServiceRecord } from "@/lib/types";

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
  it.each(VEHICLE_TYPE_IDS)("%s: unique ids, parts only and in every section of the type", (type) => {
    const ids = CATALOGS[type].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of VEHICLE_TYPES[type].sections) expect(partsOfSection(s, type).length).toBeGreaterThanOrEqual(3);
    for (const p of CATALOGS[type]) expect(VEHICLE_TYPES[type].sections).toContain(p.section);
  });

  it("keeps a part shared by several vehicle types in the same section", () => {
    const sectionOf = new Map<string, string>();
    for (const type of VEHICLE_TYPE_IDS) {
      for (const p of CATALOGS[type]) {
        expect(sectionOf.get(p.id) ?? p.section).toBe(p.section);
        sectionOf.set(p.id, p.section);
      }
    }
  });

  it("has motorcycle parts with their own names and intervals", () => {
    expect(matchCatalogPart("Cambio de aceite", "motor", "motorcycle")).toMatchObject({ id: "aceite_motor", interval_km: 4000 });
    expect(matchCatalogPart("Cadena, piñón y corona", "transmision", "motorcycle")?.id).toBe("kit_arrastre");
    expect(matchCatalogPart("Aceite de horquilla", "tren_delantero", "motorcycle")?.id).toBe("aceite_horquilla");
    expect(matchCatalogPart("Kit de distribución", "motor", "motorcycle")).toBeNull();
    expect(partsOfSection("transmision", "car")).toEqual([]);
  });

  it("includes battery and A/C in the electrical section", () => {
    const names = partsOfSection("electrico", "car").map((p) => p.name);
    expect(names).toContain("Batería");
    expect(names).toContain("Aire acondicionado");
  });

  it("matches free-text names, preferring the most specific alias", () => {
    expect(matchCatalogPart("Cambio de aceite", "motor", "car")?.id).toBe("aceite_motor");
    expect(matchCatalogPart("Filtro de aceite", "motor", "car")?.id).toBe("filtro_aceite");
    expect(matchCatalogPart("Cambio de Bujías NGK", "motor", "car")?.id).toBe("bujias");
    expect(matchCatalogPart("Aceite de caja", "motor", "car")?.id).toBe("aceite_caja");
    expect(matchCatalogPart("Pastillas traseras", "frenos", "car")?.id).toBe("pastillas_tras");
    expect(matchCatalogPart("Filtro de habitáculo", "motor", "car")?.id).toBe("filtro_habitaculo");
    expect(matchCatalogPart("Turbo", "motor", "car")).toBeNull();
  });
});

describe("component icons", () => {
  it("has artwork for every motorcycle section, catalog part and document type", () => {
    const type = "motorcycle";
    const keys = new Set([
      ...homeSectionsOf(type).map((section) => section.icon),
      ...CATALOGS[type].map((part) => part.icon),
      ...documentTypesOf(type).map((document) => documentIconKey(document.id, type)),
    ]);

    for (const key of keys) {
      const src = PART_ICONS[key]?.src;
      expect(src && existsSync(join(process.cwd(), "public", src)), key).toBe(true);
    }
  });

  it("uses the motorcycle artwork for a shared part with an older saved icon", () => {
    const component = comp({
      id: "cat_embrague",
      catalog_id: "embrague",
      name: "Embrague",
      icon: "embrague",
    });

    expect(iconKeyForComponent(component, "motorcycle")).toBe("embrague_moto");
    expect(iconKeyForComponent(component, "car")).toBe("embrague");
    expect(documentIconKey("seguro", "motorcycle")).toBe("seguro_moto");
    expect(documentIconKey("seguro", "car")).toBe("seguro_auto");
  });

  it("uses current artwork for stored catalog links and migrated names", () => {
    expect(iconKeyForComponent(comp({
      id: "cat_filtro_combustible",
      name: "Repuesto original",
      catalog_id: "filtro_combustible",
      icon: "fuel",
    }), "car")).toBe("filtro_combustible");
    expect(iconKeyForComponent(comp({
      id: "mig_1",
      name: "Cambio de bomba de agua",
      icon: "coolant",
    }), "car")).toBe("bomba_agua");
  });

  it("keeps the saved icon or section fallback for custom components", () => {
    const component = comp({ id: "custom_1", name: "Turbo", icon: "generic" });
    expect(iconKeyForComponent(component, "car")).toBe("generic");
    expect(iconKeyForComponent({ ...component, icon: null }, "car")).toBe("engine");
    expect(iconKeyForComponent({ ...component, icon: null }, "motorcycle")).toBe("motor_moto");
  });

  it("applies motorcycle name rules only to motorcycle components", () => {
    const component = comp({ id: "custom_chain", name: "Tensado de cadena", section: null });
    expect(iconKeyForComponent(component, "motorcycle")).toBe("tension_cadena");
    expect(iconKeyForComponent(component, "car")).toBe("generic");
  });
});

describe("buildSectionParts", () => {
  it("keeps Inicio's count consistent with the section for duplicate and custom parts", () => {
    const components = [
      comp({ id: "cat_aceite_motor", name: "Aceite", catalog_id: "aceite_motor" }),
      comp({ id: "mig_1", name: "Cambio de aceite" }),
      comp({ id: "custom", name: "Turbo" }),
      comp({ id: "elsewhere", name: "Pastillas", section: "frenos" }),
    ];
    const count = countSectionParts("motor", components, "car");
    expect(count).toBe(partsOfSection("motor", "car").length + 2);
    expect(buildSectionParts("motor", components, "car")).toHaveLength(count);
  });

  it("lists every catalog part, merging stored ones and keeping custom ones", () => {
    const parts = buildSectionParts(
      "motor",
      [
        comp({ id: "mig_1", name: "Cambio de aceite", last_service_date: "2026-01-01", last_service_km: 45000 }),
        comp({ id: "mig_2", name: "Turbo" }),
      ],
      "car"
    );
    expect(parts).toHaveLength(partsOfSection("motor", "car").length + 1);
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
    ], "car");
    expect(parts.slice(0, 4).map((p) => p.id)).toEqual(["c", "b", "a", "d"]);
    expect(parts.slice(4).every((p) => p.virtual)).toBe(true);
    expect(parts[4].id).toBe("cat_filtro_aceite"); // catalog order among unregistered parts
  });
});

describe("withInstalledPart", () => {
  const change = (id: string, component_id: string, date: string, brand: string | null, model: string | null): ServiceRecord => ({
    id, component_id, date, brand, model, section: "motor", km: null, cost: null, notes: null,
  });

  it("takes the brand and model from each component's last change", () => {
    const parts = withInstalledPart(
      [comp({ id: "a", name: "Bujías", brand: "Vieja", model: "X" }), comp({ id: "b", name: "Aceite" })],
      [
        change("1", "a", "2025-01-01", "Bosch", "FR7"),
        change("2", "a", "2026-01-01", "NGK", "IFR7G-9H"),
        change("3", "b", "2026-02-01", "Shell", null),
      ]
    );
    expect(parts[0]).toMatchObject({ brand: "NGK", model: "IFR7G-9H" });
    expect(parts[1]).toMatchObject({ brand: "Shell", model: null });
  });

  it("never mixes in older changes or values stored in the component", () => {
    const stored = comp({ id: "a", name: "Bujías", brand: "Vieja", model: "X" });
    const older = change("1", "a", "2025-01-01", "Bosch", "FR7");
    expect(withInstalledPart([stored], [older, change("2", "a", "2026-01-01", null, null)])[0]).toMatchObject({ brand: null, model: null });
    expect(withInstalledPart([stored], [])[0]).toMatchObject({ brand: null, model: null });
  });
});
