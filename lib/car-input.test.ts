import { describe, expect, it } from "vitest";
import { buildCarInput, defaultVehicleName, parseOptionalKm, validateCarBasics, type VehicleDraft } from "./car-input";

const now = new Date(2026, 11, 11);

describe("validateCarBasics", () => {
  it("requires brand and model", () => {
    expect(validateCarBasics({ brand: " ", model: "Corolla", year: "2020" }, now)).toMatch(/marca y modelo/);
    expect(validateCarBasics({ brand: "Toyota", model: "", year: "2020" }, now)).toMatch(/marca y modelo/);
  });

  it("checks the year range", () => {
    expect(validateCarBasics({ brand: "Toyota", model: "Corolla", year: "" }, now)).toMatch(/1900 y 2027/);
    expect(validateCarBasics({ brand: "Toyota", model: "Corolla", year: "1899" }, now)).toMatch(/1900/);
    expect(validateCarBasics({ brand: "Toyota", model: "Corolla", year: "2028" }, now)).toMatch(/2027/);
    expect(validateCarBasics({ brand: "Toyota", model: "Corolla", year: "2027" }, now)).toBeNull();
  });
});

describe("parseOptionalKm", () => {
  it("treats empty as 0 and rejects text without digits", () => {
    expect(parseOptionalKm("")).toBe(0);
    expect(parseOptionalKm("  ")).toBe(0);
    expect(parseOptionalKm("50.000 km")).toBe(50000);
    expect(parseOptionalKm("abc")).toBeNull();
  });
});

describe("defaultVehicleName", () => {
  it("joins brand and model, or falls back to the type", () => {
    expect(defaultVehicleName(" Toyota ", "Corolla", "car")).toBe("Toyota Corolla");
    expect(defaultVehicleName("Honda", "", "motorcycle")).toBe("Honda");
    expect(defaultVehicleName("", "", "motorcycle")).toBe("Mi moto");
  });
});

describe("buildCarInput", () => {
  const draft: VehicleDraft = {
    vehicle_type: "motorcycle",
    name: "",
    brand: "Honda",
    model: "Twister",
    year: "2021",
    km: "",
    chassis_color: "blue",
    body_type: "porsche_911",
  };

  it("fills defaults and keeps the body type within the vehicle type", () => {
    expect(buildCarInput(draft)).toEqual({
      vehicle_type: "motorcycle",
      name: "Honda Twister",
      brand: "Honda",
      model: "Twister",
      year: 2021,
      current_km: 0,
      chassis_color: "blue",
      body_type: "honda_twister_300",
    });
    expect(buildCarInput({ ...draft, name: " La negra ", km: "12000" })).toMatchObject({ name: "La negra", current_km: 12000 });
  });

  it("throws on invalid data", () => {
    expect(() => buildCarInput({ ...draft, brand: "" })).toThrow(/marca/);
    expect(() => buildCarInput({ ...draft, km: "mucho" })).toThrow(/kilometraje/);
  });
});
