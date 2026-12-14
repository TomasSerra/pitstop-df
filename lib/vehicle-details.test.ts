import { describe, expect, it } from "vitest";
import { buildCarInput } from "@/lib/car-input";
import {
  VEHICLE_DETAILS,
  buildShareText,
  detailDef,
  detailOptions,
  detailToText,
  detailsOf,
  formatDetail,
  formatPlate,
  loadedDetails,
  parseDetail,
  plateStyle,
  shareItems,
  vinBlocks,
} from "@/lib/vehicle-details";
import { VEHICLE_TYPE_IDS, hasSection } from "@/lib/vehicle-types";

const ids = (...args: Parameters<typeof detailsOf>) => detailsOf(...args).map((d) => d.id);

describe("detailsOf", () => {
  it("keeps only identification data in the general sheet", () => {
    expect(ids("general", "car")).toEqual(["trim", "plate", "vin"]);
    expect(ids("general", "motorcycle")).toEqual(["trim", "plate", "vin"]);
  });

  it("puts the gearbox in Motor for cars and in Transmisión for motorcycles", () => {
    expect(ids("motor", "car")).toContain("gearbox");
    expect(ids("motor", "motorcycle")).not.toContain("gearbox");
    expect(ids("transmision", "motorcycle")).toEqual(["gearbox", "final_drive"]);
    expect(ids("transmision", "car")).toEqual([]);
  });

  it("has data only in the sections that need it", () => {
    expect(ids("frenos", "car")).toEqual(["front_brake", "rear_brake", "abs"]);
    expect(ids("carroceria", "car")).toEqual(["paint_code"]);
    for (const section of ["tren_delantero", "tren_trasero", "neumaticos", "electrico"] as const) {
      expect(ids(section, "car")).toEqual([]);
    }
  });

  it("only uses sections the vehicle type has", () => {
    for (const type of VEHICLE_TYPE_IDS) {
      for (const def of VEHICLE_DETAILS) {
        const group = typeof def.group === "string" ? def.group : def.group[type];
        if (group && group !== "general") expect(hasSection(type, group)).toBe(true);
      }
    }
  });
});

describe("plates", () => {
  it.each([
    ["ab 123 cd", "AB 123 CD", "mercosur"],
    ["A123BCD", "A 123 BCD", "mercosur"],
    ["abc-123", "ABC 123", "classic"],
    ["123abc", "123 ABC", "classic"],
    ["SBX 1234", "SBX1234", "mercosur"],
  ])("formats %s", (typed, formatted, style) => {
    expect(formatPlate(typed)).toBe(formatted);
    expect(plateStyle(typed)).toBe(style);
  });

  it("stores it without spaces and edits it formatted", () => {
    expect(parseDetail(detailDef("plate"), " ab 123-cd ")).toBe("AB123CD");
    expect(detailToText(detailDef("plate"), { plate: "AB123CD" })).toBe("AB 123 CD");
  });
});

describe("parseDetail", () => {
  it("turns empty values into null", () => {
    for (const def of VEHICLE_DETAILS) expect(parseDetail(def, "   ")).toBeNull();
    expect(parseDetail(detailDef("vin"), " - ")).toBeNull();
  });

  it("accepts the displacement in cc or in liters", () => {
    const def = detailDef("displacement_cc");
    expect(parseDetail(def, "1798")).toBe(1798);
    expect(parseDetail(def, "1.798")).toBe(1798);
    expect(parseDetail(def, "1.8")).toBe(1800);
    expect(parseDetail(def, "2,0")).toBe(2000);
    expect(() => parseDetail(def, "mucha")).toThrow(/cilindrada/);
    expect(() => parseDetail(def, "0")).toThrow(/cilindrada/);
  });

  it("doesn't take decimals for thousands", () => {
    const cc = detailDef("displacement_cc");
    expect(parseDetail(cc, "1.25")).toBe(1250);
    expect(parseDetail(cc, "292.4")).toBe(292);
    expect(parseDetail(cc, "149,2")).toBe(149);
    const hp = detailDef("power_hp");
    for (const typed of ["22.1", "22,1"]) expect(parseDetail(hp, typed)).toBe(22.1);
    expect(parseDetail(hp, "8.5")).toBe(8.5);
    expect(parseDetail(hp, "1.020,5")).toBe(1020.5);
    expect(() => parseDetail(hp, "1.2.3")).toThrow(/potencia/);
  });

  it("shows and edits decimals without changing them", () => {
    const hp = detailDef("power_hp");
    expect(formatDetail(hp, { power_hp: 22.1 })).toBe("22,1 CV");
    expect(formatDetail(hp, { power_hp: 140 })).toBe("140 CV");
    expect(parseDetail(hp, detailToText(hp, { power_hp: 22.1 }))).toBe(22.1);
  });

  it("keeps the separators of engine numbers and paint codes", () => {
    expect(parseDetail(detailDef("engine_number"), " jc79e-1234567 ")).toBe("JC79E-1234567");
    expect(parseDetail(detailDef("paint_code"), "ly9b/b9a")).toBe("LY9B/B9A");
    expect(parseDetail(detailDef("paint_code"), " - ")).toBeNull();
  });

  it("normalizes identifiers and keeps free text as typed", () => {
    expect(parseDetail(detailDef("vin"), "8aj ba3cd1 k1234567")).toBe("8AJBA3CD1K1234567");
    expect(parseDetail(detailDef("engine"), " 1.8 16v ")).toBe("1.8 16v");
  });
});

describe("formatDetail", () => {
  it("formats units, options and empty values", () => {
    expect(formatDetail(detailDef("displacement_cc"), { displacement_cc: 1798 })).toBe("1.798 cc");
    expect(formatDetail(detailDef("gearbox"), { gearbox: "automatica" })).toBe("Automática");
    expect(formatDetail(detailDef("engine"), { engine: null })).toBeNull();
    expect(formatDetail(detailDef("engine"), {})).toBeNull();
  });

  it("returns only the loaded fields of a group", () => {
    const loaded = loadedDetails("motor", "car", { engine: "1.8 16v", fuel: "nafta", plate: "AB123CD" });
    expect(loaded.map(({ def, text }) => [def.id, text])).toEqual([
      ["engine", "1.8 16v"],
      ["fuel", "Nafta"],
    ]);
  });

  it("keeps an option of another vehicle type once chosen", () => {
    const fuel = detailDef("fuel");
    expect(detailOptions(fuel, "motorcycle").map((o) => o.id)).toEqual(["nafta", "electrico"]);
    expect(detailOptions(fuel, "motorcycle", "diesel").map((o) => o.id)).toContain("diesel");
  });
});

describe("vinBlocks", () => {
  it("splits only standard numbers", () => {
    expect(vinBlocks("8AJBA3CD1K1234567")).toEqual(["8AJ", "BA3CD1", "K1234567"]);
    expect(vinBlocks("147A0012345")).toEqual(["147A0012345"]);
  });
});

describe("sharing", () => {
  const car = {
    brand: "Toyota",
    model: "Corolla",
    year: 2019,
    plate: "AB123CD",
    vin: "8AJBA3CD1K1234567",
    engine: "1.8 16v",
    engine_number: "2ZR123",
    final_drive: "cadena",
  };

  it("offers what is loaded for the type, with plate and engine number off", () => {
    const items = shareItems(car, "car");
    expect(items.filter((i) => i.selected).map((i) => i.id)).toEqual(["vehicle", "vin", "engine"]);
    expect(items.filter((i) => !i.selected).map((i) => i.id)).toEqual(["plate", "engine_number"]);
  });

  it("builds one line per item", () => {
    expect(buildShareText(shareItems(car, "car").filter((i) => i.selected))).toBe(
      "Vehículo: Toyota Corolla 2019\nNúmero de chasis: 8AJBA3CD1K1234567\nMotor: 1.8 16v",
    );
  });
});

describe("onboarding", () => {
  it("doesn't ask for or store any of the optional data", () => {
    const input = buildCarInput({
      vehicle_type: "car",
      name: "",
      brand: "Toyota",
      model: "Corolla",
      year: "2019",
      km: "",
      chassis_color: "red",
      body_type: "audi_a4",
    });
    for (const def of VEHICLE_DETAILS) expect(input).not.toHaveProperty(def.id);
  });
});
