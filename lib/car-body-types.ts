import type { ChassisColor } from "@/lib/chassis-colors";
import type { VehicleTypeId } from "@/lib/vehicle-types";

/**
 * 3D models the user can pick for their vehicle (home screen), per vehicle type.
 * The first model of each type is that type's default. Keep the credits shown in
 * Configuración → Créditos.
 */
export const CAR_BODY_TYPES = [
  {
    id: "audi_a4",
    vehicleType: "car",
    label: "Sedán",
    credit: {
      title: "Audi A4 (B5)",
      author: "Márcio Meireles",
      url: "https://sketchfab.com/3d-models/audi-a4-b5-b5861ddefcb8478b858b3150aa44cd7f",
      license: "CC BY 4.0",
    },
  },
  {
    id: "porsche_911",
    vehicleType: "car",
    label: "Deportivo",
    credit: {
      title: "2015 - Porsche 911 Carrera S | Mid-Poly",
      author: "chiwei",
      url: "https://sketchfab.com/3d-models/2015-porsche-911-carrera-s-mid-poly-4cef7c1e22ab40fd937507eae9a62cd8",
      license: "CC BY 4.0",
    },
  },
  {
    id: "volkswagen_amarok_v6_2017",
    vehicleType: "car",
    label: "Pickup",
    credit: {
      title: "2017 Volkswagen Amarok V6",
      author: "Ddiaz Design",
      url: "https://sketchfab.com/3d-models/2017-volkswagen-amarok-v6-3272be01e2f946c4bda1c1b5ed73d3a4",
      license: "CC BY-NC-SA 4.0",
      adaptation: "Geometría, animaciones y materiales adaptados para Pitstop.",
    },
  },
  {
    id: "volkswagen_polo_170_tsi_2024",
    vehicleType: "car",
    label: "Hatchback",
    credit: {
      title: "2024 Volkswagen Polo 170 TSI",
      author: "Ddiaz Design",
      url: "https://sketchfab.com/3d-models/2024-volkswagen-polo-170-tsi-ec0f4dfd1ca84a859725e4002e9cf120",
      license: "CC BY-NC-SA 4.0",
      adaptation: "Conversión web de F2W Custom. Capó, animaciones y pintura adaptados para Pitstop.",
    },
  },
  {
    id: "honda_twister_300",
    vehicleType: "motorcycle",
    label: "Urbana",
    description: "Naked de todos los días",
    credit: {
      title: "Honda Twister 300",
      author: "DevanirGrau",
      url: "https://sketchfab.com/3d-models/honda-twister-300-00113e0c1e724703ab14ebaaeb9aa1c5",
      license: "Sketchfab Standard",
    },
  },
  {
    id: "yamaha_r1",
    vehicleType: "motorcycle",
    label: "Deportiva",
    description: "Carenada y rápida",
    credit: {
      title: "2022 Yamaha R1",
      author: "Hari Prasath R",
      url: "https://sketchfab.com/3d-models/2022-yamaha-r1-9caf5493d79d47aeacdec415b312fd5e",
      license: "Sketchfab Standard",
    },
  },
] as const satisfies ReadonlyArray<{
  id: string;
  vehicleType: VehicleTypeId;
  label: string;
  description?: string;
  credit: {
    title: string;
    author: string;
    url: string;
    license: "CC BY 4.0" | "CC BY-NC-SA 4.0" | "Sketchfab Standard";
    adaptation?: string;
  };
}>;

export type CarBodyTypeDef = (typeof CAR_BODY_TYPES)[number];
export type CarBodyType = CarBodyTypeDef["id"];

export function getVehicleModelUrl(bodyType: CarBodyType): string {
  return `/models/${bodyType.replaceAll("_", "-")}.glb`;
}

/** Thumbnail of a model painted in a chassis color (480×270, transparent). */
export function bodyTypeThumb(bodyType: CarBodyType, color: ChassisColor): string {
  return `/models/thumbs/${bodyType}/${color}.webp`;
}

/** Large render of a model in a chassis color, for the vehicle sheet (960×540, transparent). */
export function bodyTypeHero(bodyType: CarBodyType, color: ChassisColor): string {
  return `/models/heroes/${bodyType}/${color}.webp`;
}

export function bodyTypesOf(type: VehicleTypeId): CarBodyTypeDef[] {
  return CAR_BODY_TYPES.filter((t) => t.vehicleType === type);
}

/**
 * Model `id` if it belongs to the vehicle type, else the type's default. A
 * vehicle never shows a model of another type (e.g. a car turned into a motorcycle).
 */
export function getCarBodyType(id: string | null | undefined, type: VehicleTypeId = "car"): CarBodyTypeDef {
  const models = bodyTypesOf(type);
  const modelId = id === "peugeot_208_2021" ? "volkswagen_polo_170_tsi_2024" : id;
  return models.find((t) => t.id === modelId) ?? models[0];
}
