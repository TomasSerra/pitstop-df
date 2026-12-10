"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import * as THREE from "three";
import { getChassisColor, type ChassisColor } from "@/lib/chassis-colors";
import type { SectionId } from "@/lib/sections";
import { EngineBay } from "./engine-bay";
import type { CarPose } from "./zones";

export const MODEL_URL = "/models/coupe.glb";

type Wheel = "FL" | "FR" | "RL" | "RR";
const WHEELS: Wheel[] = ["FL", "FR", "RL", "RR"];
/** Pointer travel (px) between down and up above which a click counts as a drag. */
const DRAG_THRESHOLD_PX = 6;

interface Base {
  rotation: THREE.Euler;
  position: THREE.Vector3;
}

let ktx2: KTX2Loader | null = null;
function getKtx2(gl: THREE.WebGLRenderer) {
  if (!ktx2) ktx2 = new KTX2Loader().setTranscoderPath("/basis/").detectSupport(gl);
  return ktx2;
}

/** Maps a clicked mesh to the section it represents. */
function sectionFromHit(object: THREE.Object3D, point: THREE.Vector3): SectionId | null {
  let o: THREE.Object3D | null = object;
  while (o) {
    const n = o.name;
    if (n.startsWith("caliper")) return "frenos";
    if (n.startsWith("wheel_") || n.startsWith("steer_")) return "neumaticos";
    if (n === "bonnet" || n === "bays" || n === "engine") return "motor";
    if (n.startsWith("door_") || n === "boot" || n === "interior" || n.startsWith("glass")) return "carroceria";
    if (n === "body" || n === "bumpers") return point.z > 0.9 ? "motor" : "carroceria";
    o = o.parent;
  }
  return null;
}

export function CoupeModel({
  pose,
  onSelect,
  chassisColor,
  onReady,
}: {
  pose: CarPose;
  onSelect?: (section: SectionId) => void;
  chassisColor?: ChassisColor;
  onReady: () => void;
}) {
  const gl = useThree((s) => s.gl);
  const { scene } = useGLTF(MODEL_URL, false, true, (loader) => {
    (loader as unknown as { setKTX2Loader: (l: KTX2Loader) => void }).setKTX2Loader(getKtx2(gl));
  });

  // Look up animated nodes once and remember their rest transform.
  const parts = useMemo(() => {
    const get = (name: string) => scene.getObjectByName(name) ?? null;
    const base = new Map<THREE.Object3D, Base>();
    const remember = (o: THREE.Object3D | null) => {
      if (o && !base.has(o)) base.set(o, { rotation: o.rotation.clone(), position: o.position.clone() });
      return o;
    };
    return {
      base,
      bonnet: remember(get("bonnet")),
      boot: remember(get("boot")),
      doorL: remember(get("door_L")),
      doorR: remember(get("door_R")),
      steerFL: remember(get("steer_FL")),
      steerFR: remember(get("steer_FR")),
      wheels: Object.fromEntries(WHEELS.map((w) => [w, remember(get(`wheel_${w}`))])) as Record<
        Wheel,
        THREE.Object3D | null
      >,
      calipers: WHEELS.map((w) => get(`caliper_${w}`)).filter(Boolean) as THREE.Object3D[],
    };
  }, [scene]);

  // Seat the windshield along its outward normal to clear the uneven opening
  // at the A-pillars. Keep the trim close to the original width and height.
  useMemo(() => {
    const windshield = scene.getObjectByName("glass_windshield");
    if (!windshield || windshield.userData.fitted) return;

    windshield.position.y += 0.018;
    windshield.position.z += 0.024;
    windshield.scale.x *= 1.015;

    // The chrome material is shared with the rest of the car.
    windshield.traverse((object) => {
      const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (!mesh.isMesh || mesh.material.name !== "chrome") return;
      mesh.material = new THREE.MeshStandardMaterial({
        color: "#1a1d22",
        roughness: 0.8,
        side: mesh.material.side,
      });
    });

    // useGLTF reuses the scene across mounts.
    windshield.userData.fitted = true;
  }, [scene]);

  const { paintMaterials, caliperMaterial } = useMemo(() => {
    const paintMaterials = new Set<THREE.MeshStandardMaterial>();
    let caliper: THREE.MeshStandardMaterial | null = null;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats as THREE.MeshPhysicalMaterial[]) {
        if (m.name.startsWith("paint")) {
          paintMaterials.add(m);
          m.metalness = 0.35;
          m.roughness = 0.28;
          if ("clearcoat" in m) {
            m.clearcoat = 1;
            m.clearcoatRoughness = 0.08;
          }
        }
        if (m.name === "glass") {
          // The GLB uses KHR_materials_transmission; three's transmission pass
          // (low-res screen copy refracted through double-sided glass) shows up as
          // dark, shattered shards. Plain alpha-blended glass is stable and cheaper.
          m.transmission = 0;
          m.color.set("#1a1d22");
          m.metalness = 0;
          m.roughness = 0.04;
          m.envMapIntensity = 1.4;
          m.transparent = true;
          m.opacity = 0.32;
          m.depthWrite = false;
          m.needsUpdate = true;
        }
        if (m.name === "caliper") {
          m.color.set("#e0162b");
          m.emissive = new THREE.Color("#ff2a3a");
          caliper = m;
        }
      }
    });
    return { paintMaterials, caliperMaterial: caliper as THREE.MeshStandardMaterial | null };
  }, [scene]);

  useLayoutEffect(() => {
    const { hex } = getChassisColor(chassisColor);
    paintMaterials.forEach((material) => material.color.set(hex));
  }, [chassisColor, paintMaterials]);

  const wheelSpin = useRef(0);
  const ready = useRef(false);

  useFrame(({ clock }, delta) => {
    if (!ready.current) {
      ready.current = true;
      onReady();
    }

    const k = 5; // damping speed
    const dampRot = (o: THREE.Object3D | null, axis: "x" | "y", target: number) => {
      if (!o) return;
      const b = parts.base.get(o)!;
      o.rotation[axis] = THREE.MathUtils.damp(o.rotation[axis], b.rotation[axis] + target, k, delta);
    };

    dampRot(parts.bonnet, "x", -0.95 * pose.bonnet);
    dampRot(parts.boot, "x", 1.0 * pose.boot);
    dampRot(parts.doorL, "y", -1.05 * pose.doors);
    dampRot(parts.doorR, "y", 1.05 * pose.doors);
    dampRot(parts.steerFL, "y", pose.steer);
    dampRot(parts.steerFR, "y", pose.steer);

    wheelSpin.current += pose.spin * delta;
    for (const w of WHEELS) {
      const o = parts.wheels[w];
      if (!o) continue;
      const b = parts.base.get(o)!;
      // Wheels slide outwards along their parent's X (sign = side of the car).
      const pop = w.startsWith("F") ? pose.popFront : pose.popRear;
      const side = Math.sign(o.parent?.position.x || b.position.x || (w.endsWith("L") ? 1 : -1));
      const targetX = b.position.x + side * 0.45 * pop;
      o.position.x = THREE.MathUtils.damp(o.position.x, targetX, k, delta);
      // Rolling: wheels rotate around their local X.
      const roll = pose.spin ? wheelSpin.current : 0;
      o.rotation.x = THREE.MathUtils.damp(o.rotation.x, b.rotation.x + (w.endsWith("R") ? -roll : roll), pose.spin ? 50 : k, delta);
    }

    if (caliperMaterial) {
      const on = pose.highlight === "brakes";
      caliperMaterial.emissiveIntensity = THREE.MathUtils.damp(
        caliperMaterial.emissiveIntensity,
        on ? 0.5 + Math.sin(clock.elapsedTime * 3) * 0.35 : 0,
        6,
        delta
      );
    }
  });

  useEffect(() => {
    // Return to rest pose when unmounting so the cached scene is reusable.
    return () => {
      parts.base.forEach((b, o) => {
        o.rotation.copy(b.rotation);
        o.position.copy(b.position);
      });
    };
  }, [parts]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onSelect) return;
    e.stopPropagation();
    if (e.delta > DRAG_THRESHOLD_PX) return; // end of a rotate drag, not a tap
    const section = sectionFromHit(e.object, e.point);
    if (section) onSelect(section);
  };

  // Desktop affordance: pointer cursor over parts that open a section.
  const setCursor = (pointer: boolean) => {
    gl.domElement.style.cursor = pointer ? "pointer" : "";
  };
  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    if (!onSelect || e.pointerType !== "mouse") return;
    e.stopPropagation();
    setCursor(!!sectionFromHit(e.object, e.point));
  };
  const handleOut = () => setCursor(false);
  useEffect(() => () => void (gl.domElement.style.cursor = ""), [gl]);

  return (
    <group>
      <primitive object={scene} onClick={handleClick} onPointerOver={handleOver} onPointerOut={handleOut} />
      <group
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta <= DRAG_THRESHOLD_PX) onSelect?.("motor");
        }}
        onPointerOver={handleOver}
        onPointerOut={handleOut}
        name="engine"
      >
        <EngineBay highlight={pose.highlight} visible={pose.bonnet > 0} />
      </group>
      <AxleGlow pose={pose} />
    </group>
  );
}

/** Soft red rings around the wheels of the focused axle. */
function AxleGlow({ pose }: { pose: CarPose }) {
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
  const rings: Array<[number, number, THREE.Material]> = [
    [0.95, 1.45, mats.front],
    [-0.95, 1.45, mats.front],
    [0.95, -1.17, mats.rear],
    [-0.95, -1.17, mats.rear],
  ];
  return (
    <group>
      {rings.map(([x, z, mat]) => (
        <mesh key={`${x}${z}`} position={[x, 0.305, z]} rotation={[0, Math.PI / 2, 0]} material={mat}>
          <torusGeometry args={[0.36, 0.025, 12, 48]} />
        </mesh>
      ))}
    </group>
  );
}
