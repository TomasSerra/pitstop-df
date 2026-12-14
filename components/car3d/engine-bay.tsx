"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { VehiclePose } from "./zones";

/**
 * Stylized engine + battery placed under the bonnet. The car models ship
 * without a usable engine, so this is built from primitives that read as "engine"
 * at a glance (block, red valve covers, intake runners, air filter, battery).
 */
export function EngineBay({
  position,
  batteryOnly = false,
  highlight,
  visible,
}: {
  position: [number, number, number];
  batteryOnly?: boolean;
  highlight: VehiclePose["highlight"];
  visible: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  // Follows the bonnet animation so the engine doesn't vanish while the bonnet is still closing.
  const openness = useRef(0);
  const mats = useMemo(
    () => ({
      block: new THREE.MeshStandardMaterial({ color: "#3a3d42", metalness: 0.6, roughness: 0.45 }),
      red: new THREE.MeshStandardMaterial({
        color: "#d0101f",
        emissive: "#ff2a3a",
        emissiveIntensity: 0,
        metalness: 0.35,
        roughness: 0.3,
      }),
      chrome: new THREE.MeshStandardMaterial({ color: "#c9ccd1", metalness: 0.9, roughness: 0.2 }),
      dark: new THREE.MeshStandardMaterial({ color: "#17181b", metalness: 0.4, roughness: 0.5 }),
      accent: new THREE.MeshStandardMaterial({ color: "#e0162b", metalness: 0.5, roughness: 0.25 }),
      battery: new THREE.MeshStandardMaterial({
        color: "#1c1d21",
        emissive: "#ff2a3a",
        emissiveIntensity: 0,
        roughness: 0.5,
      }),
      coolant: new THREE.MeshStandardMaterial({ color: "#ffc2c9", roughness: 0.25, transparent: true, opacity: 0.85 }),
    }),
    []
  );

  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  useFrame(({ clock }, delta) => {
    openness.current = THREE.MathUtils.damp(openness.current, visible ? 1 : 0, 4, delta);
    if (group.current) group.current.visible = visible || openness.current > 0.05;
    const pulse = 0.45 + Math.sin(clock.elapsedTime * 3) * 0.3;
    mats.red.emissiveIntensity = THREE.MathUtils.damp(
      mats.red.emissiveIntensity,
      highlight === "engine" ? pulse : 0,
      6,
      delta
    );
    mats.battery.emissiveIntensity = THREE.MathUtils.damp(
      mats.battery.emissiveIntensity,
      highlight === "battery" ? pulse : 0,
      6,
      delta
    );
  });

  return (
    // Sits below the closed bonnet line and only shows while the bonnet is open.
    <group ref={group} position={position}>
      {!batteryOnly && (
        <>
          <mesh position={[0, 0.05, 0]} material={mats.block}>
            <boxGeometry args={[0.5, 0.22, 0.6]} />
          </mesh>
          {[-0.16, 0.16].map((x) => (
            <mesh key={x} position={[x, 0.2, 0]} rotation={[0, 0, x > 0 ? -0.35 : 0.35]} material={mats.red}>
              <boxGeometry args={[0.13, 0.08, 0.56]} />
            </mesh>
          ))}
          {[-0.18, -0.06, 0.06, 0.18].map((z) => (
            <mesh key={z} position={[0, 0.27, z]} rotation={[0, 0, Math.PI / 2]} material={mats.chrome}>
              <cylinderGeometry args={[0.025, 0.025, 0.3, 12]} />
            </mesh>
          ))}
          <mesh position={[0, 0.33, 0.02]} material={mats.dark}>
            <cylinderGeometry args={[0.13, 0.13, 0.07, 28]} />
          </mesh>
          <mesh position={[0, 0.375, 0.02]} material={mats.accent}>
            <cylinderGeometry args={[0.1, 0.12, 0.02, 28]} />
          </mesh>
          {/* Radiator */}
          <mesh position={[0, 0.05, 0.42]} material={mats.block}>
            <boxGeometry args={[0.7, 0.3, 0.05]} />
          </mesh>
          {/* Coolant reservoir */}
          <mesh position={[0.34, 0.12, 0.2]} material={mats.coolant}>
            <boxGeometry args={[0.1, 0.12, 0.14]} />
          </mesh>
        </>
      )}
      {/* Battery */}
      <group position={batteryOnly ? [0, 0, 0] : [-0.38, 0.06, 0.18]}>
        <mesh material={mats.battery}>
          <boxGeometry args={[0.16, 0.14, 0.24]} />
        </mesh>
        <mesh position={[0, 0.075, 0]} material={mats.accent}>
          <boxGeometry args={[0.165, 0.02, 0.245]} />
        </mesh>
        {[-0.07, 0.07].map((z, i) => (
          <mesh key={z} position={[0.03, 0.1, z]} material={i ? mats.chrome : mats.accent}>
            <cylinderGeometry args={[0.014, 0.014, 0.03, 12]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
