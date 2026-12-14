import * as THREE from "three";

export type Wheel = "FL" | "FR" | "RL" | "RR";
export const WHEELS: Wheel[] = ["FL", "FR", "RL", "RR"];

type Edge = "min" | "center" | "max";

/**
 * A movable part. Node names are three.js names (GLTFLoader drops `.`, `[`, `]`, `:` and `/`,
 * and turns spaces into `_`). A mesh belongs to the part when its own name or the name of one
 * of its ancestors matches `match`.
 */
export interface PartSpec {
  match: RegExp;
  /** Hinge position on the part's world bounding box (default: center). */
  pivot?: { x?: Edge; y?: Edge; z?: Edge };
  /** Mechanical hinge in model space when trim extends past the door itself. */
  hinge?: readonly [number, number, number];
}

export interface DoorSpec extends PartSpec {
  side: "L" | "R";
}

export interface RigSpec {
  bonnet?: PartSpec;
  boot?: PartSpec;
  doors: DoorSpec[];
  /** Rim + tyre: they roll and slide out. Assigned to a corner by position. */
  wheelParts: RegExp;
  /** Calipers/discs: they steer with the wheel but stay put when it slides out. */
  brakeParts: RegExp;
  /** Meshes to hide. */
  hide?: RegExp;
}

export interface CarRig {
  bonnet: THREE.Object3D | null;
  boot: THREE.Object3D | null;
  doors: Array<{ object: THREE.Object3D; side: "L" | "R" }>;
  steer: Partial<Record<"FL" | "FR", THREE.Object3D>>;
  wheels: Record<Wheel, THREE.Object3D | null>;
  /** Wheel centers (world, model space) and tyre radius, for the axle glow. */
  wheelCenters: Record<Wheel, THREE.Vector3 | null>;
  wheelRadius: number;
  /** Names of spec entries that matched nothing (logged in development). */
  missing: string[];
}

const RIG_KEY = "pitstopRig";

/**
 * Turns a loaded car scene into the node layout the app animates: pivot groups named
 * `bonnet`, `boot`, `door_*`, `steer_F*`, `wheel_*` and `caliper_*`, each placed on its hinge.
 * Runs once per (cached) scene; later calls return the same rig.
 */
export function rigCar(scene: THREE.Object3D, spec: RigSpec): CarRig {
  if (scene.userData[RIG_KEY]) return scene.userData[RIG_KEY] as CarRig;
  scene.updateMatrixWorld(true);
  const missing: string[] = [];

  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });

  if (spec.hide) for (const m of meshes) if (matches(m, spec.hide, scene)) m.visible = false;

  const claimed = new Set<THREE.Object3D>();
  const take = (re: RegExp) => {
    const found = meshes.filter((m) => !claimed.has(m) && matches(m, re, scene));
    found.forEach((m) => claimed.add(m));
    return found;
  };

  const part = (name: string, s: PartSpec | undefined): THREE.Object3D | null => {
    if (!s) return null;
    const nodes = take(s.match);
    if (!nodes.length) {
      missing.push(name);
      return null;
    }
    return makePivot(scene, name, nodes, s.pivot, s.hinge);
  };

  const bonnet = part("bonnet", spec.bonnet);
  const boot = part("boot", spec.boot);
  const doors = spec.doors
    .map((d, i) => {
      const object = part(i < 2 ? `door_${d.side}` : `door_R${d.side}`, d);
      return object ? { object, side: d.side } : null;
    })
    .filter((d): d is { object: THREE.Object3D; side: "L" | "R" } => !!d);

  // Wheels: brakes first, so discs inside a wheel group aren't taken as rolling parts.
  const brakes = byCorner(take(spec.brakeParts));
  const rolling = byCorner(take(spec.wheelParts));

  const wheels = { FL: null, FR: null, RL: null, RR: null } as CarRig["wheels"];
  const wheelCenters = { FL: null, FR: null, RL: null, RR: null } as CarRig["wheelCenters"];
  const steer: CarRig["steer"] = {};
  let wheelRadius = 0;

  for (const w of WHEELS) {
    const parts = rolling[w];
    if (!parts.length) {
      missing.push(`wheel_${w}`);
      continue;
    }
    const box = boxOf(parts);
    const center = box.getCenter(new THREE.Vector3());
    wheelRadius = Math.max(wheelRadius, (box.max.y - box.min.y) / 2);
    wheelCenters[w] = center;

    const holder = w.startsWith("F") ? addGroup(scene, `steer_${w}`, center) : scene;
    if (holder !== scene) steer[w as "FL" | "FR"] = holder;
    const at = holder === scene ? center : new THREE.Vector3();

    const wheel = addGroup(holder, `wheel_${w}`, at);
    parts.forEach((p) => wheel.attach(p));
    wheels[w] = wheel;

    if (brakes[w].length) {
      const caliper = addGroup(holder, `caliper_${w}`, at);
      brakes[w].forEach((p) => caliper.attach(p));
    }
  }

  const rig: CarRig = { bonnet, boot, doors, steer, wheels, wheelCenters, wheelRadius, missing };
  scene.userData[RIG_KEY] = rig;
  return rig;
}

export function matches(mesh: THREE.Object3D, re: RegExp, root: THREE.Object3D) {
  for (let o: THREE.Object3D | null = mesh; o && o !== root; o = o.parent) {
    if (re.test(o.name)) return true;
  }
  return false;
}

export function boxOf(objects: THREE.Object3D[]) {
  const box = new THREE.Box3();
  objects.forEach((o) => box.expandByObject(o));
  return box;
}

function byCorner(objects: THREE.Object3D[]) {
  const out: Record<Wheel, THREE.Object3D[]> = { FL: [], FR: [], RL: [], RR: [] };
  const c = new THREE.Vector3();
  for (const o of objects) {
    new THREE.Box3().setFromObject(o).getCenter(c);
    // Car faces +Z; its left side is +X.
    out[`${c.z > 0 ? "F" : "R"}${c.x > 0 ? "L" : "R"}` as Wheel].push(o);
  }
  return out;
}

export function addGroup(parent: THREE.Object3D, name: string, position: THREE.Vector3) {
  const g = new THREE.Group();
  g.name = name;
  g.position.copy(position);
  parent.add(g);
  g.updateMatrixWorld(true);
  return g;
}

export function makePivot(
  scene: THREE.Object3D,
  name: string,
  nodes: THREE.Object3D[],
  pivot: PartSpec["pivot"] = {},
  hinge?: PartSpec["hinge"],
) {
  const box = boxOf(nodes);
  const pick = (axis: "x" | "y" | "z") => {
    const edge = pivot[axis] ?? "center";
    if (edge === "min") return box.min[axis];
    if (edge === "max") return box.max[axis];
    return (box.min[axis] + box.max[axis]) / 2;
  };
  const group = addGroup(
    scene,
    name,
    hinge ? new THREE.Vector3(...hinge) : new THREE.Vector3(pick("x"), pick("y"), pick("z")),
  );
  nodes.forEach((n) => group.attach(n));
  return group;
}
