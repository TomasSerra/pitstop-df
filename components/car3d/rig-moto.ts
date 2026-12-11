import * as THREE from "three";
import { addGroup, boxOf, makePivot, matches, type PartSpec } from "./rig-car";

export type MotoWheel = "F" | "R";
export const MOTO_WHEELS: MotoWheel[] = ["F", "R"];

/**
 * How a motorcycle model is rigged. Regexes match three.js node names (see `PartSpec`);
 * a mesh belongs to the first group, in the order below, whose regex matches it or one of
 * its ancestors. Front/rear is decided by position (the motorcycle faces +Z, left side +X).
 */
export interface MotoRigSpec {
  /** Meshes to hide. */
  hide?: RegExp;
  /** Discs + calipers: they turn with the steering but stay put when the wheel slides out. */
  brakeParts?: RegExp;
  /** Rim + tyre (+ spokes, hub): they roll and slide out. */
  wheelParts: RegExp;
  /** Lifts on a hinge at its rear edge, uncovering the battery. */
  seat?: PartSpec;
  /** Side panels / fairing halves: pulled outwards to their side (by position). */
  panels?: RegExp;
  /** Glows for Motor. */
  engine?: RegExp;
  /** Chain + sprockets: glow for Transmisión. */
  chain?: RegExp;
  /** Swingarm + rear shock: tapping them opens Tren trasero. */
  rearSuspension?: RegExp;
  /** Fork, triple clamps, handlebar, front fender…: turn with the front wheel. */
  steerParts: RegExp;
  /** Steering-axis rake from vertical, in radians (default 24°). */
  rake?: number;
}

export interface MotoRig {
  /** Steering pivot: on the steering axis through the front wheel centre, its local Y along the axis. */
  steer: THREE.Object3D | null;
  wheels: Record<MotoWheel, THREE.Object3D | null>;
  wheelCenters: Record<MotoWheel, THREE.Vector3 | null>;
  wheelRadius: number;
  seat: THREE.Object3D | null;
  panels: Array<{ object: THREE.Object3D; side: "L" | "R" }>;
  /** Names of spec entries that matched nothing (logged in development). */
  missing: string[];
}

const RIG_KEY = "pitstopRig";
const DEFAULT_RAKE = THREE.MathUtils.degToRad(24);

/**
 * Turns a loaded motorcycle scene into the node layout the app animates: pivot groups named
 * `steer`, `wheel_F`/`wheel_R`, `caliper_F`/`caliper_R`, `seat`, `panel_L`/`panel_R`, plus
 * static groups `engine`, `chain` and `rear_suspension` (glow + tap targets).
 * Runs once per (cached) scene; later calls return the same rig.
 */
export function rigMoto(scene: THREE.Object3D, spec: MotoRigSpec): MotoRig {
  if (scene.userData[RIG_KEY]) return scene.userData[RIG_KEY] as MotoRig;
  scene.updateMatrixWorld(true);
  const missing: string[] = [];

  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  if (spec.hide) for (const m of meshes) if (matches(m, spec.hide, scene)) m.visible = false;

  const claimed = new Set<THREE.Object3D>();
  const take = (name: string, re: RegExp | undefined) => {
    if (!re) return [];
    const found = meshes.filter((m) => !claimed.has(m) && m.visible && matches(m, re, scene));
    found.forEach((m) => claimed.add(m));
    if (!found.length) missing.push(name);
    return found;
  };

  // Brakes first, so discs inside a wheel group aren't taken as rolling parts.
  const brakeParts = take("brakes", spec.brakeParts);
  const wheelParts = take("wheels", spec.wheelParts);
  const wheelZs = wheelParts.map((p) => centerOf(p).z);
  const mid = wheelZs.length ? (Math.min(...wheelZs) + Math.max(...wheelZs)) / 2 : 0;
  const brakes = byAxle(brakeParts, mid);
  const rolling = byAxle(wheelParts, mid);

  const seatParts = take("seat", spec.seat?.match);
  const seat = seatParts.length ? makePivot(scene, "seat", seatParts, spec.seat?.pivot) : null;

  const panels: MotoRig["panels"] = [];
  const panelParts = take("panels", spec.panels);
  for (const side of ["L", "R"] as const) {
    // The motorcycle's left side is +X.
    const parts = panelParts.filter((p) => (centerOf(p).x > 0) === (side === "L"));
    if (parts.length) panels.push({ object: makePivot(scene, `panel_${side}`, parts), side });
  }

  for (const name of ["engine", "chain", "rear_suspension"] as const) {
    const re = name === "rear_suspension" ? spec.rearSuspension : spec[name];
    const parts = take(name, re);
    if (parts.length) makePivot(scene, name, parts);
  }

  const wheels: MotoRig["wheels"] = { F: null, R: null };
  const wheelCenters: MotoRig["wheelCenters"] = { F: null, R: null };
  let wheelRadius = 0;
  let steer: THREE.Object3D | null = null;

  for (const w of MOTO_WHEELS) {
    const parts = rolling[w];
    if (!parts.length) {
      missing.push(`wheel_${w}`);
      continue;
    }
    const box = boxOf(parts);
    const center = box.getCenter(new THREE.Vector3());
    wheelRadius = Math.max(wheelRadius, (box.max.y - box.min.y) / 2);
    wheelCenters[w] = center;

    let holder: THREE.Object3D = scene;
    let at = center;
    if (w === "F") {
      // Tilt the pivot so its local Y runs up the steering axis (top towards the rear, -Z).
      // Its local X stays the world X, so the wheel still rolls and slides out along X.
      steer = addGroup(scene, "steer", center);
      steer.rotation.x = -(spec.rake ?? DEFAULT_RAKE);
      steer.updateMatrixWorld(true);
      take("steer", spec.steerParts).forEach((p) => steer!.attach(p));
      holder = steer;
      at = new THREE.Vector3();
    }

    const wheel = addGroup(holder, `wheel_${w}`, at);
    parts.forEach((p) => wheel.attach(p));
    wheels[w] = wheel;

    if (brakes[w].length) {
      const caliper = addGroup(holder, `caliper_${w}`, at);
      brakes[w].forEach((p) => caliper.attach(p));
    }
  }

  const rig: MotoRig = { steer, wheels, wheelCenters, wheelRadius, seat, panels, missing };
  scene.userData[RIG_KEY] = rig;
  return rig;
}

function centerOf(o: THREE.Object3D) {
  return new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
}

/** Front/rear: everything ahead of `mid` (half-way between the wheels) is front. */
function byAxle(objects: THREE.Object3D[], mid: number) {
  const out: Record<MotoWheel, THREE.Object3D[]> = { F: [], R: [] };
  for (const o of objects) out[centerOf(o).z > mid ? "F" : "R"].push(o);
  return out;
}
