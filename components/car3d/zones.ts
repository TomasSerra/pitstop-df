import type { CarBodyType } from "@/lib/car-body-types";
import type { HomeSectionId } from "@/lib/sections";
import { CAR_MODELS } from "./car-models";

type Vec3 = [number, number, number];

/** What the model does when a section is focused. */
export interface CarPose {
  bonnet: number; // 0 closed … 1 open
  boot: number;
  doors: number;
  /** Wheels slide outwards (0 … 1) to show brakes/suspension */
  popFront: number;
  popRear: number;
  /** Front wheel steering angle in radians */
  steer: number;
  /** Wheels rolling (rad/s) */
  spin: number;
  highlight: "engine" | "battery" | "frontAxle" | "rearAxle" | "brakes" | null;
}

export interface Zone {
  camera: Vec3;
  target: Vec3;
  /** Where the floating label/hotspot sits on the car */
  anchor: Vec3;
  pose: Partial<CarPose>;
}

export const REST_POSE: CarPose = {
  bonnet: 0,
  boot: 0,
  doors: 0,
  popFront: 0,
  popRear: 0,
  steer: 0,
  spin: 0,
  highlight: null,
};

/** Free 360° view */
export const OVERVIEW: Pick<Zone, "camera" | "target"> = {
  camera: [4.6, 2.1, 5.4],
  target: [0, 0.45, 0],
};

/** Car faces +Z (front), left side is +X. Units are meters. */
export const ZONES: Record<HomeSectionId, Zone> = {
  motor: {
    camera: [0.01, 2.9, 4.9],
    target: [0, 0.55, 0.8],
    anchor: [0, 0.95, 1.05],
    pose: { bonnet: 1, highlight: "engine" },
  },
  tren_delantero: {
    camera: [3.6, 0.95, 3.9],
    target: [0.3, 0.35, 1.2],
    anchor: [0.74, 0.62, 1.45],
    pose: { steer: 0.42, popFront: 0.35, highlight: "frontAxle" },
  },
  tren_trasero: {
    camera: [3.6, 0.95, -3.9],
    target: [0.3, 0.35, -1.1],
    anchor: [0.74, 0.62, -1.17],
    pose: { popRear: 0.35, highlight: "rearAxle" },
  },
  frenos: {
    camera: [1.9, 0.85, 3.6],
    target: [0.75, 0.35, 1.4],
    anchor: [0.92, 0.55, 1.45],
    pose: { popFront: 1, highlight: "brakes" },
  },
  neumaticos: {
    camera: [4.3, 1.25, 3.1],
    target: [0.2, 0.35, 0],
    anchor: [0.8, 0.72, 1.45],
    pose: { spin: 3 },
  },
  electrico: {
    camera: [-2.1, 2.6, 4.3],
    target: [-0.3, 0.55, 1.05],
    anchor: [-0.45, 0.9, 1.25],
    pose: { bonnet: 1, highlight: "battery" },
  },
  carroceria: {
    // Centred and a bit further back so the open doors and boot stay in frame on narrow screens.
    camera: [5.0, 2.4, -3.4],
    target: [0, 0.65, 0],
    anchor: [0.9, 1.05, -0.3],
    pose: { doors: 1, boot: 1 },
  },
  // Glovebox, seen through the open passenger door (right side, -X).
  documentacion: {
    camera: [-3.1, 1.7, 1.9],
    target: [-0.25, 0.75, 0.35],
    anchor: [-0.35, 0.85, 0.5],
    pose: { doors: 1 },
  },
};

/** Zone for a section, with the car model's own framing/anchors applied. */
export function getZone(section: HomeSectionId, bodyType: CarBodyType): Zone {
  const base = ZONES[section];
  const override = CAR_MODELS[bodyType].zones[section];
  return override ? { ...base, ...override, pose: override.pose ?? base.pose } : base;
}

export function poseFor(section: HomeSectionId | null, bodyType: CarBodyType): CarPose {
  return section ? { ...REST_POSE, ...getZone(section, bodyType).pose } : REST_POSE;
}
