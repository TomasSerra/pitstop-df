import * as THREE from "three";
import { getVehicleModelUrl, type CarBodyType } from "@/lib/car-body-types";
import type { HomeSectionId } from "@/lib/sections";
import type { RigSpec } from "./rig-car";
import type { MotoRigSpec } from "./rig-moto";
import type { Zone } from "./zones";

/**
 * How each 3D model is rigged and framed. Models are built by `pnpm models:build`
 * (scripts/build-car-models.mjs): cars 4.65 m long, motorcycles 3.4 units (display size),
 * wheels on y=0, centred, front towards +Z, left side towards +X. Regexes match three.js
 * node names (dots are stripped by GLTFLoader).
 */
interface ModelConfigBase {
  url: string;
  /** Per-section framing/anchors/pose on top of the vehicle type's zones (zones.ts). */
  zones: Partial<Record<HomeSectionId, Partial<Zone>>>;
}

export interface CarModelConfig extends ModelConfigBase {
  vehicleType: "car";
  rig: RigSpec;
  /** Stylized parts under the bonnet. A model with its own engine can use just the battery. */
  engineBay: { position: [number, number, number]; batteryOnly?: boolean } | null;
  /** Meshes of the original model that pulse when its engine is highlighted. */
  engineGlow?: RegExp;
  /** Textured brake meshes highlighted by name without tinting their base material. */
  brakeGlow?: RegExp;
  /** A pickup's tailgate hinges at the bottom and folds out towards the rear. */
  bootAngle?: number;
  /** Clip scrubbed by `pose.bonnet` (closed → open time, in seconds) instead of a hinged bonnet. */
  bonnetClip?: { name: string; closedTime: number; openTime: number };
  /** Whether a tap on the plain body at `point` means the engine section. */
  isEngineArea: (point: THREE.Vector3) => boolean;
}

export interface MotoModelConfig extends ModelConfigBase {
  vehicleType: "motorcycle";
  rig: MotoRigSpec;
  /** Stylized battery shown under the lifted seat. */
  battery: { position: [number, number, number] };
}

export type VehicleModelConfig = CarModelConfig | MotoModelConfig;

/**
 * Part nodes written by the build script (`parts` in scripts/build-car-models.mjs), the same
 * for every motorcycle whatever the source's own node names.
 */
const MOTO_PARTS = {
  brakeParts: /^pit_brake/,
  wheelParts: /^pit_wheel/,
  seat: { match: /^pit_seat/, pivot: { y: "max", z: "min" } },
  panels: /^pit_panel/,
  engine: /^pit_engine/,
  chain: /^pit_chain/,
  rearSuspension: /^pit_rear/,
  steerParts: /^pit_steer/,
} satisfies MotoRigSpec;

export const VEHICLE_MODELS: Record<CarBodyType, VehicleModelConfig> = {
  audi_a4: {
    vehicleType: "car",
    url: getVehicleModelUrl("audi_a4"),
    rig: {
      bonnet: { match: /^(hood|grill-hood|hood-grill)_\d+$/, pivot: { y: "max", z: "min" } },
      boot: { match: /^trunk(-lid)?_\d+$/, pivot: { y: "max", z: "max" } },
      doors: [
        {
          side: "L",
          match:
            /^(front-door|door-knob-front|side-glass001|side-glass-trim001|side-trim-doors-front|door-front-panel-internal|side-mirror|side-mirror-trim)_L$/,
          pivot: { x: "max", z: "max" },
        },
        {
          side: "R",
          match:
            /^(front-door|door-knob-front|side-glass001|side-glass-trim001|side-trim-doors-front|door-front-panel-internal|side-mirror|side-mirror-trim)_R$/,
          pivot: { x: "min", z: "max" },
        },
        {
          side: "L",
          match: /^(rear-door|door-knob-rear|side-glass002|side-glass-trim002|side-trim-doors-rear|door-rear-panel-internal)_L$/,
          pivot: { x: "max", z: "max" },
        },
        {
          side: "R",
          match: /^(rear-door|door-knob-rear|side-glass002|side-glass-trim002|side-trim-doors-rear|door-rear-panel-internal)_R$/,
          pivot: { x: "min", z: "max" },
        },
      ],
      wheelParts: /^(rotiform-wheel|tire-low-v1-02|wheel-center-cap)/,
      brakeParts: /^brake-(caliper|disc|hub)/,
      // A rough placeholder block that would cover the engine bay's illustrated engine.
      hide: /^engine-rough/,
    },
    engineBay: { position: [0, 0.45, 1.55] },
    isEngineArea: (p) => p.z > 1.05 && p.y > 0.45,
    zones: {
      motor: { camera: [0.01, 3.0, 5.2], target: [0, 0.6, 1.2], anchor: [0, 1.0, 1.6] },
      tren_delantero: { target: [0.3, 0.35, 1.2], anchor: [0.78, 0.75, 1.4] },
      tren_trasero: { target: [0.3, 0.35, -1.25], anchor: [0.78, 0.75, -1.32] },
      frenos: { target: [0.75, 0.35, 1.4], anchor: [0.95, 0.55, 1.4] },
      neumaticos: { anchor: [0.85, 0.78, 1.4] },
      electrico: { camera: [-2.1, 2.8, 4.6], target: [-0.3, 0.6, 1.5], anchor: [-0.4, 0.95, 1.75] },
      carroceria: { anchor: [0.95, 1.1, -0.3] },
    },
  },
  porsche_911: {
    vehicleType: "car",
    url: getVehicleModelUrl("porsche_911"),
    rig: {
      doors: [
        { side: "L", match: /^Left_door$/, pivot: { x: "max", z: "max" } },
        { side: "R", match: /^Right_door$/, pivot: { x: "min", z: "max" } },
      ],
      wheelParts: /^(wheel_(Ft|Bk)_[LR]|Rim_)/,
      brakeParts: /^wheelbrake_Rotor_/,
    },
    // Rear engine: "opening the bonnet" raises the rear spoiler and the engine grille lights up.
    engineBay: null,
    engineGlow: /^Engine_grid/,
    // The source clip starts with the spoiler raised, retracts it by 2.5 s and raises it again.
    bonnetClip: { name: "spoiler", closedTime: 2.5, openTime: 0 },
    isEngineArea: (p) => p.z < -1.7 && p.y > 0.6,
    zones: {
      // Rear engine: its dot sits on the engine grille.
      motor: {
        camera: [1.6, 1.9, -4.6],
        target: [0, 0.8, -1.7],
        anchor: [0, 1.15, -1.95],
        hotspot: [0, 0.95, -1.85],
      },
      tren_delantero: { target: [0.3, 0.35, 1.1], anchor: [0.8, 0.75, 1.29], hotspot: [0.88, 0.78, 1.29] },
      tren_trasero: { target: [0.3, 0.35, -1.15], anchor: [0.8, 0.75, -1.24], hotspot: [0.9, 0.8, -1.24] },
      frenos: {
        camera: [1.9, 0.85, 3.5],
        target: [0.75, 0.35, 1.29],
        anchor: [0.95, 0.55, 1.29],
        hotspot: [0.92, 0.35, 1.29],
      },
      neumaticos: { anchor: [0.85, 0.78, 1.29], hotspot: [0.94, 0.35, -1.24] },
      electrico: {
        camera: [-2.3, 2.3, -4.6],
        target: [-0.2, 0.7, -1.5],
        anchor: [-0.3, 1.0, -1.9],
        hotspot: [0.6, 0.72, 1.95],
      },
      carroceria: { pose: { doors: 1 }, hotspot: [0.25, 1.3, -0.35] },
      documentacion: { hotspot: [0.78, 0.95, 0.3] },
    },
  },
  volkswagen_amarok_v6_2017: {
    vehicleType: "car",
    url: getVehicleModelUrl("volkswagen_amarok_v6_2017"),
    rig: {
      bonnet: { match: /bonnet_ok$/, pivot: { y: "max", z: "min" } },
      boot: { match: /boot_ok$/, pivot: { y: "min", z: "max" } },
      doors: [
        { side: "L", match: /door_lf_ok$/, pivot: { x: "max", z: "max" } },
        { side: "R", match: /door_rf_ok$/, pivot: { x: "min", z: "max" } },
        { side: "L", match: /door_lr_ok$/, pivot: { x: "max", z: "max" } },
        { side: "R", match: /door_rr_ok$/, pivot: { x: "min", z: "max" } },
      ],
      wheelParts: /^(vw_amorak_2018)?wheel[12]?$/,
      brakeParts: /^pit_brake|hub_[lr][fb]$/,
    },
    bootAngle: -Math.PI / 2,
    engineGlow: /v6tdi$/,
    engineBay: { position: [-0.54, 0.94, 1.28], batteryOnly: true },
    isEngineArea: (p) => p.z > 1.08 && p.y > 0.65,
    zones: {
      motor: { target: [0, 0.94, 1.55], anchor: [0, 1.23, 1.62], hotspot: [0, 1.15, 1.6] },
      tren_delantero: { target: [0.3, 0.35, 1.54], hotspot: [0.86, 0.75, 1.54] },
      tren_trasero: { target: [0.3, 0.35, -1.2], hotspot: [0.86, 0.75, -1.2] },
      frenos: { target: [0.72, 0.34, 1.54], hotspot: [0.87, 0.34, 1.54] },
      neumaticos: { hotspot: [0.87, 0.34, -1.2] },
      electrico: { target: [-0.4, 0.85, 1.41], anchor: [-0.75, 1.21, 1.53] },
      carroceria: { camera: [5.2, 2.7, -3.9], hotspot: [0.25, 1.55, -0.25] },
      documentacion: { target: [-0.28, 1.05, 0.53], hotspot: [0.85, 1.28, 0.53] },
    },
  },
  volkswagen_polo_170_tsi_2024: {
    vehicleType: "car",
    url: getVehicleModelUrl("volkswagen_polo_170_tsi_2024"),
    rig: {
      bonnet: { match: /^pit_bonnet/, hinge: [-0.013, 1.085, 1.19] },
      boot: { match: /^(EXT|INT)_TRUNK_LID$/, hinge: [-0.013, 1.52, -1.64] },
      doors: [
        { side: "L", match: /^(EXT|INT)_DOOR_FL$/, hinge: [0.89, 0.76, 0.81] },
        { side: "R", match: /^(EXT|INT)_DOOR_FR$/, hinge: [-0.916, 0.76, 0.81] },
        { side: "L", match: /^(EXT|INT)_DOOR_RL$/, hinge: [0.92, 0.76, -0.36] },
        { side: "R", match: /^(EXT|INT)_DOOR_RR$/, hinge: [-0.946, 0.76, -0.36] },
      ],
      wheelParts: /^WHEELS$/,
      brakeParts: /^(BRAKE_F[LR]$|pit_brake_rear_)/,
    },
    brakeGlow: /^caliper_/,
    engineBay: { position: [-0.013, 0.49, 1.61] },
    isEngineArea: (p) => p.z > 1.13 && p.y > 0.62,
    zones: {
      motor: { target: [0, 0.76, 1.55], anchor: [0, 1.1, 1.65] },
      tren_delantero: { hotspot: [0.91, 0.68, 1.38] },
      tren_trasero: { target: [0.3, 0.34, -1.54], hotspot: [0.91, 0.68, -1.54] },
      frenos: { target: [0.76, 0.34, 1.38], hotspot: [0.88, 0.34, 1.38] },
      neumaticos: { hotspot: [0.93, 0.34, -1.54] },
      electrico: { target: [-0.37, 0.7, 1.61], anchor: [-0.4, 1.02, 1.73] },
      carroceria: { hotspot: [0.25, 1.61, -0.38] },
      documentacion: { hotspot: [0.82, 1.18, 0.37] },
    },
  },
  honda_twister_300: {
    vehicleType: "motorcycle",
    url: getVehicleModelUrl("honda_twister_300"),
    rig: { ...MOTO_PARTS, rake: THREE.MathUtils.degToRad(25) },
    battery: { position: [0, 1.3, -0.28] },
    // The seat hinges at its back, so the battery only shows from the side/front.
    zones: {
      electrico: { camera: [3.1, 2.5, 1.0], target: [0, 1.2, -0.35], anchor: [0.15, 1.45, -0.3] },
      documentacion: { camera: [-3.1, 2.5, 1.0], target: [0, 1.15, -0.35], anchor: [0, 1.45, -0.3] },
    },
  },
  yamaha_r1: {
    vehicleType: "motorcycle",
    url: getVehicleModelUrl("yamaha_r1"),
    rig: { ...MOTO_PARTS, rake: THREE.MathUtils.degToRad(24) },
    battery: { position: [0, 1.24, -0.5] },
    zones: {},
  },
};
