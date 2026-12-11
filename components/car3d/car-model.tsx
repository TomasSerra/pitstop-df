"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { CarBodyType } from "@/lib/car-body-types";
import { getChassisColor, type ChassisColor } from "@/lib/chassis-colors";
import type { SectionId } from "@/lib/sections";
import { CAR_MODELS, type CarModelConfig } from "./car-models";
import { EngineBay } from "./engine-bay";
import { rigCar, WHEELS, type CarRig } from "./rig-car";
import type { CarPose } from "./zones";

/** Pointer travel (px) between down and up above which a click counts as a drag. */
const DRAG_THRESHOLD_PX = 6;

interface Base {
  rotation: THREE.Euler;
  position: THREE.Vector3;
}

/**
 * The canvas receives pointer events from the whole stage, including taps on the
 * HTML hotspot dots drawn over it. Those must not also select the mesh behind them.
 */
function isOverlayEvent(e: ThreeEvent<MouseEvent | PointerEvent>) {
  const target = e.nativeEvent.target as Element | null;
  return !!target?.closest?.("[data-car-hotspot]");
}

/** Maps a clicked mesh to the section it represents. */
function sectionFromHit(object: THREE.Object3D, point: THREE.Vector3, config: CarModelConfig): SectionId | null {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    const n = o.name;
    if (n.startsWith("caliper_")) return "frenos";
    if (n.startsWith("wheel_") || n.startsWith("steer_")) return "neumaticos";
    if (n === "bonnet" || n === "engine") return "motor";
    if (n.startsWith("door_") || n === "boot") return "carroceria";
  }
  return config.isEngineArea(point) ? "motor" : "carroceria";
}

export function CarModel({
  bodyType,
  pose,
  onSelect,
  chassisColor,
  onReady,
}: {
  bodyType: CarBodyType;
  pose: CarPose;
  onSelect?: (section: SectionId) => void;
  chassisColor?: ChassisColor;
  onReady: () => void;
}) {
  const config = CAR_MODELS[bodyType];
  const gl = useThree((s) => s.gl);
  const { scene, animations } = useGLTF(config.url, false, true);

  const rig = useMemo(() => {
    const rig = rigCar(scene, config.rig);
    if (process.env.NODE_ENV !== "production" && rig.missing.length) {
      console.warn(`[car3d] ${bodyType}: no meshes for`, rig.missing);
    }
    return rig;
  }, [scene, config, bodyType]);

  // Remember the rest transform of everything that moves.
  const base = useMemo(() => {
    const base = new Map<THREE.Object3D, Base>();
    const remember = (o: THREE.Object3D | null | undefined) => {
      if (o) base.set(o, { rotation: o.rotation.clone(), position: o.position.clone() });
    };
    remember(rig.bonnet);
    remember(rig.boot);
    rig.doors.forEach((d) => remember(d.object));
    remember(rig.steer.FL);
    remember(rig.steer.FR);
    WHEELS.forEach((w) => remember(rig.wheels[w]));
    return base;
  }, [rig]);

  const { paintMaterials, glowMaterials } = useMemo(() => prepareMaterials(scene, config), [scene, config]);

  useLayoutEffect(() => {
    const { hex } = getChassisColor(chassisColor);
    paintMaterials.forEach((material) => material.color.set(hex));
  }, [chassisColor, paintMaterials]);

  // Car models whose "bonnet" is an animation (Porsche: rear spoiler + engine grille).
  const mixer = useMemo(() => {
    const clip = config.bonnetClip && animations.find((a) => a.name === config.bonnetClip!.name);
    if (!clip) return null;
    const mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(clip).play();
    mixer.setTime(config.bonnetClip!.closedTime);
    return mixer;
  }, [animations, config, scene]);

  const wheelSpin = useRef(0);
  const bonnetOpen = useRef(0);
  const ready = useRef(false);

  useFrame(({ clock }, delta) => {
    if (!ready.current) {
      ready.current = true;
      onReady();
    }

    const k = 5; // damping speed
    const dampRot = (o: THREE.Object3D | null | undefined, axis: "x" | "y", target: number) => {
      if (!o) return;
      const b = base.get(o)!;
      o.rotation[axis] = THREE.MathUtils.damp(o.rotation[axis], b.rotation[axis] + target, k, delta);
    };

    dampRot(rig.bonnet, "x", -0.95 * pose.bonnet);
    dampRot(rig.boot, "x", 1.0 * pose.boot);
    for (const door of rig.doors) dampRot(door.object, "y", (door.side === "L" ? -1.05 : 1.05) * pose.doors);
    dampRot(rig.steer.FL, "y", pose.steer);
    dampRot(rig.steer.FR, "y", pose.steer);

    if (mixer && config.bonnetClip) {
      const { closedTime, openTime } = config.bonnetClip;
      bonnetOpen.current = THREE.MathUtils.damp(bonnetOpen.current, pose.bonnet, 3, delta);
      mixer.setTime(closedTime + (openTime - closedTime) * bonnetOpen.current);
    }

    wheelSpin.current += pose.spin * delta;
    for (const w of WHEELS) {
      const o = rig.wheels[w];
      if (!o) continue;
      const b = base.get(o)!;
      // Wheels slide outwards along X (sign = side of the car).
      const pop = w.startsWith("F") ? pose.popFront : pose.popRear;
      const side = w.endsWith("L") ? 1 : -1;
      o.position.x = THREE.MathUtils.damp(o.position.x, b.position.x + side * 0.45 * pop, k, delta);
      // Rolling: wheels rotate around X.
      const roll = pose.spin ? wheelSpin.current : 0;
      o.rotation.x = THREE.MathUtils.damp(o.rotation.x, b.rotation.x + roll, pose.spin ? 50 : k, delta);
    }

    const pulse = 0.5 + Math.sin(clock.elapsedTime * 3) * 0.35;
    const brakesOn = pose.highlight === "brakes";
    glowMaterials.brakes.forEach((m) => {
      m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, brakesOn ? pulse : 0, 6, delta);
    });
    const engineOn = pose.highlight === "engine" || pose.highlight === "battery";
    glowMaterials.engine.forEach((m) => {
      m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, engineOn ? pulse : 0, 6, delta);
    });
  });

  useEffect(() => {
    // Return to rest pose when unmounting so the cached scene is reusable.
    return () => {
      base.forEach((b, o) => {
        o.rotation.copy(b.rotation);
        o.position.copy(b.position);
      });
      // Keep the action running: StrictMode remounts reuse this memoized mixer.
      if (mixer && config.bonnetClip) mixer.setTime(config.bonnetClip.closedTime);
    };
  }, [base, mixer, config]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onSelect) return;
    e.stopPropagation();
    if (e.delta > DRAG_THRESHOLD_PX || isOverlayEvent(e)) return; // a drag, or a tap on a dot
    const section = sectionFromHit(e.object, e.point, config);
    if (section) onSelect(section);
  };

  // Desktop affordance: pointer cursor over parts that open a section.
  const setCursor = (pointer: boolean) => {
    gl.domElement.style.cursor = pointer ? "pointer" : "";
  };
  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    if (!onSelect || e.pointerType !== "mouse") return;
    e.stopPropagation();
    setCursor(true);
  };
  const handleOut = () => setCursor(false);
  useEffect(() => () => void (gl.domElement.style.cursor = ""), [gl]);

  return (
    <group>
      <primitive object={scene} onClick={handleClick} onPointerOver={handleOver} onPointerOut={handleOut} />
      {config.engineBay && (
        <group
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            if (e.delta <= DRAG_THRESHOLD_PX && !isOverlayEvent(e)) onSelect?.("motor");
          }}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
          name="engine"
        >
          <EngineBay
            position={config.engineBay.position}
            highlight={pose.highlight}
            visible={pose.bonnet > 0}
          />
        </group>
      )}
      <AxleGlow pose={pose} rig={rig} />
    </group>
  );
}

/** Paint gets a clear-coated physical material; brake/engine-glow materials get a red emissive. */
function prepareMaterials(scene: THREE.Object3D, config: CarModelConfig) {
  const key = "pitstopMaterials";
  if (scene.userData[key]) return scene.userData[key] as ReturnType<typeof build>;
  const result = build();
  scene.userData[key] = result;
  return result;

  function build() {
    const paintMaterials = new Set<THREE.MeshPhysicalMaterial>();
    const glowMaterials = { brakes: new Set<THREE.MeshStandardMaterial>(), engine: new Set<THREE.MeshStandardMaterial>() };
    const replaced = new Map<THREE.Material, THREE.Material>();

    const toPaint = (m: THREE.MeshStandardMaterial) => {
      const paint = new THREE.MeshPhysicalMaterial({
        name: m.name,
        color: m.color,
        normalMap: m.normalMap,
        normalScale: m.normalScale,
        metalness: 0.35,
        roughness: 0.28,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        side: m.side,
      });
      paintMaterials.add(paint);
      return paint;
    };

    const glow = (m: THREE.MeshStandardMaterial, set: Set<THREE.MeshStandardMaterial>, tint?: string) => {
      if (tint) m.color.set(tint);
      m.emissive = new THREE.Color("#ff2a3a");
      m.emissiveIntensity = 0;
      set.add(m);
      return m;
    };

    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const inEngineGlow = !!config.engineGlow && hasAncestor(mesh, config.engineGlow, scene);
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
      const next = mats.map((m) => {
        if (inEngineGlow) return glow(m.clone(), glowMaterials.engine);
        const done = replaced.get(m);
        if (done) return done;
        let out: THREE.Material = m;
        if (m.name.startsWith("paint")) out = toPaint(m);
        else if (m.name === "glass") prepareGlass(m);
        else if (m.name === "caliper") glow(m, glowMaterials.brakes, "#e0162b");
        else if (m.name === "brake_rotor") glow(m, glowMaterials.brakes);
        replaced.set(m, out);
        return out;
      });
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    });
    return { paintMaterials, glowMaterials };
  }
}

function prepareGlass(m: THREE.MeshStandardMaterial) {
  // Plain alpha-blended glass: transmission (screen-copy refraction) looks broken on
  // double-sided car glass and costs an extra pass.
  const physical = m as THREE.MeshPhysicalMaterial;
  if ("transmission" in physical) physical.transmission = 0;
  m.color.set("#1a1d22");
  m.map = null;
  m.metalness = 0;
  m.roughness = 0.04;
  m.envMapIntensity = 1.4;
  m.transparent = true;
  m.opacity = 0.32;
  m.depthWrite = false;
  m.needsUpdate = true;
}

function hasAncestor(object: THREE.Object3D, re: RegExp, root: THREE.Object3D) {
  for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) if (re.test(o.name)) return true;
  return false;
}

/** Soft red rings around the wheels of the focused axle. */
function AxleGlow({ pose, rig }: { pose: CarPose; rig: CarRig }) {
  const mats = useMemo(() => {
    const make = () =>
      new THREE.MeshBasicMaterial({
        color: "#ff2a3a",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      });
    return { front: make(), rear: make() };
  }, []);
  useEffect(() => () => (mats.front.dispose(), mats.rear.dispose()), [mats]);
  useFrame(({ clock }, delta) => {
    const pulse = 0.35 + Math.sin(clock.elapsedTime * 3) * 0.2;
    mats.front.opacity = THREE.MathUtils.damp(mats.front.opacity, pose.highlight === "frontAxle" ? pulse : 0, 6, delta);
    mats.rear.opacity = THREE.MathUtils.damp(mats.rear.opacity, pose.highlight === "rearAxle" ? pulse : 0, 6, delta);
  });
  const radius = rig.wheelRadius * 1.15;
  return (
    <group>
      {WHEELS.map((w) => {
        const c = rig.wheelCenters[w];
        if (!c) return null;
        const side = w.endsWith("L") ? 1 : -1;
        return (
          <mesh
            key={w}
            position={[c.x + side * 0.2, c.y, c.z]}
            rotation={[0, Math.PI / 2, 0]}
            material={w.startsWith("F") ? mats.front : mats.rear}
          >
            <torusGeometry args={[radius, 0.025, 12, 48]} />
          </mesh>
        );
      })}
    </group>
  );
}
