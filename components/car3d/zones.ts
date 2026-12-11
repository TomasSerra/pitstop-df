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
  /** Where the floating label sits on the car while the section is focused */
  anchor: Vec3;
  /**
   * Where the tappable dot sits in the overview (default: `anchor`). Spread over the
   * parts visible from the default front-left view so dots don't crowd each other.
   */
  hotspot?: Vec3;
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

/** Zone for a section, with the car model's own framing/anchors applied. */
export function getZone(section: HomeSectionId, bodyType: CarBodyType): Zone {
  const base = ZONES[section];
  const override = CAR_MODELS[bodyType].zones[section];
  return override ? { ...base, ...override, pose: override.pose ?? base.pose } : base;
}

export function poseFor(section: HomeSectionId | null, bodyType: CarBodyType): CarPose {
  return section ? { ...REST_POSE, ...getZone(section, bodyType).pose } : REST_POSE;
}
