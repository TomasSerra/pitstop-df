"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { CarBodyType } from "@/lib/car-body-types";
import { getChassisColor, type ChassisColor } from "@/lib/chassis-colors";
import type { SectionId } from "@/lib/sections";
import { EngineBay } from "./engine-bay";
import { AxleGlow, prepareMaterials, pulseGlow, restTransforms, useSelectHandlers, type AxleRing } from "./model-shared";
import { rigCar, WHEELS } from "./rig-car";
import { useVehicleGLTF } from "./use-vehicle-gltf";
import type { CarModelConfig } from "./vehicle-models";
import type { VehiclePose } from "./zones";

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

export interface VehicleModelProps<Config> {
  bodyType: CarBodyType;
  config: Config;
  pose: VehiclePose;
  onSelect?: (section: SectionId) => void;
  chassisColor?: ChassisColor;
  onReady: () => void;
}

export function CarModel({ bodyType, config, pose, onSelect, chassisColor, onReady }: VehicleModelProps<CarModelConfig>) {
  const { scene, animations } = useVehicleGLTF(config.url);

  const rig = useMemo(() => {
    const rig = rigCar(scene, config.rig);
    if (process.env.NODE_ENV !== "production" && rig.missing.length) {
      console.warn(`[car3d] ${bodyType}: no meshes for`, rig.missing);
    }
    return rig;
  }, [scene, config, bodyType]);

  // Remember the rest transform of everything that moves.
  const base = useMemo(
    () =>
      restTransforms([
        rig.bonnet,
        rig.boot,
        ...rig.doors.map((d) => d.object),
        rig.steer.FL,
        rig.steer.FR,
        ...WHEELS.map((w) => rig.wheels[w]),
      ]),
    [rig],
  );

  const { paintColors, glowMaterials } = useMemo(
    () => prepareMaterials(scene, { engine: config.engineGlow, brakes: config.brakeGlow }),
    [scene, config],
  );

  useLayoutEffect(() => {
    const { hex } = getChassisColor(chassisColor);
    paintColors.forEach((color) => color.set(hex));
  }, [chassisColor, paintColors]);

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
    dampRot(rig.boot, "x", (config.bootAngle ?? 1) * pose.boot);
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

    const engineOn = pose.highlight === "engine" || (pose.highlight === "battery" && !config.engineBay?.batteryOnly);
    pulseGlow(glowMaterials, { brakes: pose.highlight === "brakes", engine: engineOn, chain: false }, clock.elapsedTime, delta);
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

  const handlers = useSelectHandlers(onSelect, (e) => sectionFromHit(e.object, e.point, config));
  const engineHandlers = useSelectHandlers(onSelect, () => "motor");

  const rings = useMemo<AxleRing[]>(
    () =>
      WHEELS.flatMap((w) => {
        const center = rig.wheelCenters[w];
        return center
          ? [{ key: w, center, axle: w.startsWith("F") ? "front" : "rear", side: w.endsWith("L") ? 1 : -1 } as const]
          : [];
      }),
    [rig],
  );

  return (
    <group>
      <primitive object={scene} {...handlers} />
      {config.engineBay && (
        <group {...engineHandlers} name="engine">
          <EngineBay
            position={config.engineBay.position}
            batteryOnly={config.engineBay.batteryOnly}
            highlight={pose.highlight}
            visible={pose.bonnet > 0}
          />
        </group>
      )}
      <AxleGlow pose={pose} rings={rings} radius={rig.wheelRadius * 1.15} />
    </group>
  );
}
