import type * as THREE from "three";
import type { CarBodyType } from "@/lib/car-body-types";
import type { HomeSectionId } from "@/lib/sections";
import type { RigSpec } from "./rig-car";
import type { Zone } from "./zones";

/**
 * How each 3D car is rigged and framed. Models are built by `pnpm models:build`
 * (scripts/build-car-models.mjs): 4.65 m long, wheels on y=0, centred, front towards +Z,
 * left side towards +X. Regexes match three.js node names (dots are stripped by GLTFLoader).
 */
export interface CarModelConfig {
  url: string;
  rig: RigSpec;
  /** Stylized engine + battery under the bonnet (`null`: the car has no opening bonnet). */
  engineBay: { position: [number, number, number] } | null;
  /** Meshes that pulse when the engine/battery is highlighted and there is no engine bay. */
  engineGlow?: RegExp;
  /** Clip scrubbed by `pose.bonnet` (closed → open time, in seconds) instead of a hinged bonnet. */
  bonnetClip?: { name: string; closedTime: number; openTime: number };
  /** Whether a tap on the plain body at `point` means the engine section. */
  isEngineArea: (point: THREE.Vector3) => boolean;
  zones: Partial<Record<HomeSectionId, Partial<Zone>>>;
}

export const CAR_MODELS: Record<CarBodyType, CarModelConfig> = {
  audi_a4: {
    url: "/models/audi-a4.glb",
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
    url: "/models/porsche-911.glb",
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
};
