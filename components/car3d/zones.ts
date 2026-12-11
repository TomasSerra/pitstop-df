import type { CarBodyType } from "@/lib/car-body-types";
import type { HomeSectionId } from "@/lib/sections";
import type { VehicleTypeId } from "@/lib/vehicle-types";
import { VEHICLE_MODELS } from "./vehicle-models";

type Vec3 = [number, number, number];

/**
 * What the model does when a section is focused. Each vehicle type animates the
 * fields that apply to it (cars: bonnet/boot/doors; motorcycles: seat/panels).
 */
export interface VehiclePose {
  bonnet: number; // 0 closed … 1 open
  boot: number;
  doors: number;
  /** Motorcycle seat lifted (0 … 1), uncovering the battery */
  seat: number;
  /** Motorcycle side panels/fairing pulled outwards (0 … 1), uncovering the engine */
  panels: number;
  /** Wheels slide outwards (0 … 1) to show brakes/suspension */
  popFront: number;
  popRear: number;
  /** Steering angle in radians */
  steer: number;
  /** Wheels rolling (rad/s) */
  spin: number;
  highlight: "engine" | "battery" | "chain" | "frontAxle" | "rearAxle" | "brakes" | null;
}

export interface Zone {
  camera: Vec3;
  target: Vec3;
  /** Where the floating label sits on the car while the section is focused */
  anchor: Vec3;
  /**
   * Where the tappable dot sits in the overview (default: `anchor`). Spread over the
   * parts visible from the default front-left view so dots don't crowd each other.
   */
  hotspot?: Vec3;
  pose: Partial<VehiclePose>;
}

export const REST_POSE: VehiclePose = {
  bonnet: 0,
  boot: 0,
  doors: 0,
  seat: 0,
  panels: 0,
  popFront: 0,
  popRear: 0,
  steer: 0,
  spin: 0,
  highlight: null,
};

type Overview = Pick<Zone, "camera" | "target">;

/** Free 360° view, per vehicle type */
export const OVERVIEW_BY_TYPE: Record<VehicleTypeId, Overview> = {
  car: { camera: [4.6, 2.1, 5.4], target: [0, 0.45, 0] },
  motorcycle: { camera: [3.5, 1.9, 3.85], target: [0, 0.75, 0] },
};

export function overviewFor(bodyType: CarBodyType): Overview {
  return OVERVIEW_BY_TYPE[VEHICLE_MODELS[bodyType].vehicleType];
}

/** Car faces +Z (front), left side is +X. Units are meters. */
const CAR_ZONES: Partial<Record<HomeSectionId, Zone>> = {
  motor: {
    camera: [0.01, 2.9, 4.9],
    target: [0, 0.55, 0.8],
    anchor: [0, 0.95, 1.05],
    hotspot: [0, 0.95, 1.5], // middle of the bonnet
    pose: { bonnet: 1, highlight: "engine" },
  },
  tren_delantero: {
    camera: [3.6, 0.95, 3.9],
    target: [0.3, 0.35, 1.2],
    anchor: [0.74, 0.62, 1.45],
    hotspot: [0.85, 0.85, 1.4], // above the front wheel arch
    pose: { steer: 0.42, popFront: 0.35, highlight: "frontAxle" },
  },
  tren_trasero: {
    camera: [3.6, 0.95, -3.9],
    target: [0.3, 0.35, -1.1],
    anchor: [0.74, 0.62, -1.17],
    hotspot: [0.85, 0.85, -1.32], // above the rear wheel arch
    pose: { popRear: 0.35, highlight: "rearAxle" },
  },
  frenos: {
    camera: [1.9, 0.85, 3.6],
    target: [0.75, 0.35, 1.4],
    anchor: [0.92, 0.55, 1.45],
    hotspot: [0.92, 0.35, 1.4], // front wheel hub (brake)
    pose: { popFront: 1, highlight: "brakes" },
  },
  neumaticos: {
    camera: [4.3, 1.25, 3.1],
    target: [0.2, 0.35, 0],
    anchor: [0.8, 0.72, 1.45],
    hotspot: [0.92, 0.35, -1.32], // rear wheel hub
    pose: { spin: 3 },
  },
  electrico: {
    camera: [-2.1, 2.6, 4.3],
    target: [-0.3, 0.55, 1.05],
    anchor: [-0.45, 0.9, 1.25],
    hotspot: [0.62, 0.66, 2.2], // front-left headlight
    pose: { bonnet: 1, highlight: "battery" },
  },
  carroceria: {
    // Centred and a bit further back so the open doors and boot stay in frame on narrow screens.
    camera: [5.0, 2.4, -3.4],
    target: [0, 0.65, 0],
    anchor: [0.9, 1.05, -0.3],
    hotspot: [0.25, 1.45, -0.45], // roof
    pose: { doors: 1, boot: 1 },
  },
  // Glovebox, seen through the open passenger door (right side, -X).
  documentacion: {
    camera: [-3.1, 1.7, 1.9],
    target: [-0.25, 0.75, 0.35],
    anchor: [-0.35, 0.85, 0.5],
    hotspot: [0.78, 1.05, 0.35], // front door window (glovebox behind it)
    pose: { doors: 1 },
  },
};

/**
 * Motorcycle faces +Z (front), left side (chain side) is +X. Motorcycles are built 3.4 units
 * long (scripts/build-car-models.mjs) so they fill the stage like a car does; the values are
 * tuned per model in vehicle-models.ts.
 */
const MOTORCYCLE_ZONES: Record<HomeSectionId, Zone> = {
  motor: {
    camera: [3.3, 1.4, 1.3],
    target: [0, 0.75, 0.2],
    anchor: [0.4, 0.95, 0.2],
    hotspot: [0.35, 0.8, 0.3], // engine, left side
    pose: { panels: 1, highlight: "engine" },
  },
  transmision: {
    camera: [2.8, 0.75, -1.3],
    target: [0.2, 0.5, -0.6],
    anchor: [0.35, 0.6, -0.65],
    hotspot: [0.3, 0.45, -0.75], // chain run
    pose: { spin: 1.5, highlight: "chain" },
  },
  tren_delantero: {
    camera: [2.9, 1.4, 3.3],
    target: [0, 0.85, 1.0],
    anchor: [0.25, 1.3, 0.95],
    hotspot: [0.2, 1.2, 0.95], // top of the fork
    pose: { steer: 0.45, highlight: "frontAxle" },
  },
  tren_trasero: {
    camera: [3.3, 1.0, -2.7],
    target: [0.2, 0.5, -1.1],
    anchor: [0.35, 0.85, -1.1],
    hotspot: [0.3, 0.85, -0.85], // rear shock
    pose: { popRear: 0.6, highlight: "rearAxle" },
  },
  frenos: {
    camera: [2.6, 0.8, 2.7],
    target: [0.3, 0.5, 1.2],
    anchor: [0.35, 0.7, 1.25],
    hotspot: [0.25, 0.5, 1.25], // front disc
    pose: { popFront: 1, highlight: "brakes" },
  },
  neumaticos: {
    camera: [4.0, 1.2, 0.8],
    target: [0, 0.5, 0],
    anchor: [0.3, 1.0, -1.15],
    hotspot: [0.25, 0.5, -1.15], // rear hub
    pose: { spin: 3 },
  },
  electrico: {
    camera: [2.4, 2.5, -2.1],
    target: [0, 1.15, -0.5],
    anchor: [0.15, 1.35, -0.5],
    hotspot: [0, 1.2, 1.5], // headlight
    pose: { seat: 1, highlight: "battery" },
  },
  carroceria: {
    camera: [3.4, 2.1, -2.9],
    target: [0, 0.85, 0],
    anchor: [0.35, 1.3, -0.5],
    hotspot: [0, 1.35, 0.35], // tank
    pose: {},
  },
  // Papers under the seat, seen from the right side.
  documentacion: {
    camera: [-2.5, 2.2, -1.8],
    target: [0, 1.0, -0.4],
    anchor: [0, 1.25, -0.5],
    hotspot: [0.3, 1.15, -0.6], // seat
    pose: { seat: 1 },
  },
};

const ZONES_BY_TYPE: Record<VehicleTypeId, Partial<Record<HomeSectionId, Zone>>> = {
  car: CAR_ZONES,
  motorcycle: MOTORCYCLE_ZONES,
};

/** Whether the vehicle type defines a camera/pose for the section. */
export function hasZone(type: VehicleTypeId, section: HomeSectionId) {
  return !!ZONES_BY_TYPE[type][section];
}

/** Zone for a section, with the vehicle model's own framing/anchors applied. */
export function getZone(section: HomeSectionId, bodyType: CarBodyType): Zone {
  const model = VEHICLE_MODELS[bodyType];
  // A section the type doesn't have (stale URL) falls back to the overview.
  const base = ZONES_BY_TYPE[model.vehicleType][section] ?? {
    ...OVERVIEW_BY_TYPE[model.vehicleType],
    anchor: [0, 1, 0],
    pose: {},
  };
  const override = model.zones[section];
  return override ? { ...base, ...override, pose: override.pose ?? base.pose } : base;
}

export function poseFor(section: HomeSectionId | null, bodyType: CarBodyType): VehiclePose {
  return section ? { ...REST_POSE, ...getZone(section, bodyType).pose } : REST_POSE;
}
