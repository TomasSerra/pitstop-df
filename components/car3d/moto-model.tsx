"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getChassisColor } from "@/lib/chassis-colors";
import type { SectionId } from "@/lib/sections";
import type { VehicleModelProps } from "./car-model";
import { AxleGlow, prepareMaterials, pulseGlow, restTransforms, useSelectHandlers, type AxleRing } from "./model-shared";
import { MOTO_WHEELS, rigMoto } from "./rig-moto";
import { useVehicleGLTF } from "./use-vehicle-gltf";
import type { MotoModelConfig } from "./vehicle-models";
import type { VehiclePose } from "./zones";

/** Maps a clicked mesh to the section it represents (group names come from rigMoto). */
function sectionFromHit(object: THREE.Object3D): SectionId {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    const n = o.name;
    if (n.startsWith("caliper_")) return "frenos";
    if (n.startsWith("wheel_")) return "neumaticos";
    if (n === "chain") return "transmision";
    if (n === "engine" || n.startsWith("panel_")) return "motor";
    if (n === "rear_suspension") return "tren_trasero";
    if (n === "steer") return "tren_delantero";
    if (n === "seat" || n === "battery") return "electrico";
  }
  return "carroceria";
}

export function MotoModel({ bodyType, config, pose, onSelect, chassisColor, onReady }: VehicleModelProps<MotoModelConfig>) {
  const { scene } = useVehicleGLTF(config.url);

  const rig = useMemo(() => {
    const rig = rigMoto(scene, config.rig);
    if (process.env.NODE_ENV !== "production" && rig.missing.length) {
      console.warn(`[car3d] ${bodyType}: no meshes for`, rig.missing);
    }
    return rig;
  }, [scene, config, bodyType]);

  // Remember the rest transform of everything that moves.
  const base = useMemo(
    () =>
      restTransforms([
        rig.steer,
        rig.seat,
        ...rig.panels.map((p) => p.object),
        ...MOTO_WHEELS.map((w) => rig.wheels[w]),
      ]),
    [rig],
  );

  const { paintColors, glowMaterials } = useMemo(
    () => prepareMaterials(scene, { engine: /^engine$/, chain: /^chain$/, brakes: /^caliper_/ }),
    [scene],
  );

  useLayoutEffect(() => {
    const { hex } = getChassisColor(chassisColor);
    paintColors.forEach((color) => color.set(hex));
  }, [chassisColor, paintColors]);

  const wheelSpin = useRef(0);
  const ready = useRef(false);

  useFrame(({ clock }, delta) => {
    if (!ready.current) {
      ready.current = true;
      onReady();
    }

    const k = 5; // damping speed
    const damp = (o: THREE.Object3D | null | undefined, kind: "rotation" | "position", axis: "x" | "y", offset: number, speed = k) => {
      if (!o) return;
      const b = base.get(o)!;
      o[kind][axis] = THREE.MathUtils.damp(o[kind][axis], b[kind][axis] + offset, speed, delta);
    };

    // The steer pivot's local Y is the (raked) steering axis.
    damp(rig.steer, "rotation", "y", pose.steer);
    // Hinge on the seat's rear edge: the front lifts.
    damp(rig.seat, "rotation", "x", -0.6 * pose.seat);
    for (const p of rig.panels) damp(p.object, "position", "x", (p.side === "L" ? 1 : -1) * 0.3 * pose.panels);

    wheelSpin.current += pose.spin * delta;
    for (const w of MOTO_WHEELS) {
      const o = rig.wheels[w];
      // Wheels slide out towards the camera side (+X, the left) to show brakes and suspension.
      damp(o, "position", "x", 0.45 * (w === "F" ? pose.popFront : pose.popRear));
      // Rolling: around X (the steer pivot keeps its local X on the world X).
      damp(o, "rotation", "x", pose.spin ? wheelSpin.current : 0, pose.spin ? 50 : k);
    }

    pulseGlow(
      glowMaterials,
      { brakes: pose.highlight === "brakes", engine: pose.highlight === "engine", chain: pose.highlight === "chain" },
      clock.elapsedTime,
      delta,
    );
  });

  useEffect(() => {
    // Return to rest pose when unmounting so the cached scene is reusable.
    return () => {
      base.forEach((b, o) => {
        o.rotation.copy(b.rotation);
        o.position.copy(b.position);
      });
    };
  }, [base]);

  const handlers = useSelectHandlers(onSelect, (e) => sectionFromHit(e.object));
  const batteryHandlers = useSelectHandlers(onSelect, () => "electrico");

  const rings = useMemo<AxleRing[]>(
    () =>
      MOTO_WHEELS.flatMap((w) => {
        const center = rig.wheelCenters[w];
        return center ? [{ key: w, center, axle: w === "F" ? "front" : "rear", side: 1 } as const] : [];
      }),
    [rig],
  );

  return (
    <group>
      <primitive object={scene} {...handlers} />
      <group {...batteryHandlers} name="battery">
        <MotoBattery position={config.battery.position} highlight={pose.highlight} visible={pose.seat > 0} />
      </group>
      <AxleGlow pose={pose} rings={rings} radius={rig.wheelRadius} offset={0.15} />
    </group>
  );
}

/**
 * Stylized battery under the seat (motorcycle exports rarely model one). Same look as
 * the car's engine-bay battery; it only shows while the seat is lifted.
 */
function MotoBattery({
  position,
  highlight,
  visible,
}: {
  position: [number, number, number];
  highlight: VehiclePose["highlight"];
  visible: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const openness = useRef(0);
  const mats = useMemo(
    () => ({
      battery: new THREE.MeshStandardMaterial({
        color: "#1c1d21",
        emissive: "#ff2a3a",
        emissiveIntensity: 0,
        roughness: 0.5,
      }),
      accent: new THREE.MeshStandardMaterial({ color: "#e0162b", metalness: 0.5, roughness: 0.25 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#c9ccd1", metalness: 0.9, roughness: 0.2 }),
    }),
    [],
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  useFrame(({ clock }, delta) => {
    // Follows the seat so the battery doesn't vanish while the seat is still closing.
    openness.current = THREE.MathUtils.damp(openness.current, visible ? 1 : 0, 4, delta);
    if (group.current) group.current.visible = visible || openness.current > 0.05;
    const pulse = 0.45 + Math.sin(clock.elapsedTime * 3) * 0.3;
    mats.battery.emissiveIntensity = THREE.MathUtils.damp(
      mats.battery.emissiveIntensity,
      highlight === "battery" ? pulse : 0,
      6,
      delta,
    );
  });

  return (
    <group ref={group} position={position}>
      <mesh material={mats.battery}>
        <boxGeometry args={[0.2, 0.17, 0.3]} />
      </mesh>
      <mesh position={[0, 0.09, 0]} material={mats.accent}>
        <boxGeometry args={[0.205, 0.02, 0.305]} />
      </mesh>
      {[-0.09, 0.09].map((z, i) => (
        <mesh key={z} position={[0.04, 0.12, z]} material={i ? mats.chrome : mats.accent}>
          <cylinderGeometry args={[0.017, 0.017, 0.04, 12]} />
        </mesh>
      ))}
    </group>
  );
}
