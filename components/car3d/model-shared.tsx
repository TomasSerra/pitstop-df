"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { SectionId } from "@/lib/sections";
import type { VehiclePose } from "./zones";

/** Pointer travel (px) between down and up above which a click counts as a drag. */
export const DRAG_THRESHOLD_PX = 6;

/**
 * The canvas receives pointer events from the whole stage, including taps on the
 * HTML hotspot dots drawn over it. Those must not also select the mesh behind them.
 */
export function isOverlayEvent(e: ThreeEvent<MouseEvent | PointerEvent>) {
  const target = e.nativeEvent.target as Element | null;
  return !!target?.closest?.("[data-car-hotspot]");
}

/** Click (not drag) → section, plus a pointer cursor over the model on desktop. */
export function useSelectHandlers(
  onSelect: ((section: SectionId) => void) | undefined,
  resolve: (e: ThreeEvent<MouseEvent>) => SectionId | null,
) {
  const gl = useThree((s) => s.gl);
  useEffect(() => () => void (gl.domElement.style.cursor = ""), [gl]);
  const setCursor = (pointer: boolean) => {
    gl.domElement.style.cursor = pointer ? "pointer" : "";
  };
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (!onSelect) return;
      e.stopPropagation();
      if (e.delta > DRAG_THRESHOLD_PX || isOverlayEvent(e)) return; // a drag, or a tap on a dot
      const section = resolve(e);
      if (section) onSelect(section);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (!onSelect || e.pointerType !== "mouse") return;
      e.stopPropagation();
      setCursor(true);
    },
    onPointerOut: () => setCursor(false),
  };
}

export function hasAncestor(object: THREE.Object3D, re: RegExp, root: THREE.Object3D) {
  for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) if (re.test(o.name)) return true;
  return false;
}

export type GlowGroup = "brakes" | "engine" | "chain";

export interface PreparedMaterials {
  /** Colours to set to the chassis colour (paint materials and livery tints). */
  paintColors: Set<THREE.Color>;
  glowMaterials: Record<GlowGroup, Set<THREE.MeshStandardMaterial>>;
}

/**
 * Paint (`paint*` materials) gets a clear-coated physical material tinted with the chassis
 * colour, and `paint_livery*` materials (paint baked into a texture) tint their masked pixels;
 * `caliper`/`brake_rotor` materials and the meshes under the `nodeGlow` nodes get a red emissive
 * that pulses when their section is focused. Runs once per (cached) scene.
 */
export function prepareMaterials(
  scene: THREE.Object3D,
  nodeGlow: Partial<Record<GlowGroup, RegExp>> = {},
): PreparedMaterials {
  const key = "pitstopMaterials";
  if (scene.userData[key]) return scene.userData[key] as PreparedMaterials;

  const paintColors = new Set<THREE.Color>();
  const glowMaterials: PreparedMaterials["glowMaterials"] = {
    brakes: new Set(),
    engine: new Set(),
    chain: new Set(),
  };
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
    paintColors.add(paint.color);
    return paint;
  };

  const toLivery = (m: THREE.MeshStandardMaterial) => {
    const livery = m.clone();
    const tint = new THREE.Color();
    paintColors.add(tint);
    livery.onBeforeCompile = (shader) => {
      shader.uniforms.liveryTint = { value: tint };
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", "uniform vec3 liveryTint;\nvoid main() {")
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          #ifdef USE_MAP
            // The build script stores the paint mask in the (otherwise unused) alpha channel.
            diffuseColor.rgb *= mix(vec3(1.0), liveryTint, sampledDiffuseColor.a);
            diffuseColor.a = opacity;
          #endif`,
        );
    };
    livery.customProgramCacheKey = () => "pitstop-livery";
    return livery;
  };

  const glow = (m: THREE.MeshStandardMaterial, set: Set<THREE.MeshStandardMaterial>, tint?: string) => {
    if (tint) m.color.set(tint);
    m.emissive = new THREE.Color("#ff2a3a");
    m.emissiveIntensity = 0;
    set.add(m);
    return m;
  };

  const nodeGlows = (Object.entries(nodeGlow) as Array<[GlowGroup, RegExp | undefined]>).filter(
    (entry): entry is [GlowGroup, RegExp] => !!entry[1],
  );

  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const glowGroup = nodeGlows.find(([, re]) => hasAncestor(mesh, re, scene))?.[0];
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
    const next = mats.map((m) => {
      // Shared materials are cloned so only this part glows.
      if (glowGroup) return glow(m.clone(), glowMaterials[glowGroup]);
      const done = replaced.get(m);
      if (done) return done;
      let out: THREE.Material = m;
      if (m.name.startsWith("paint_livery")) out = toLivery(m);
      else if (m.name.startsWith("paint")) out = toPaint(m);
      else if (m.name === "glass") prepareGlass(m);
      else if (m.name === "caliper") glow(m, glowMaterials.brakes, "#e0162b");
      else if (m.name === "brake_rotor") glow(m, glowMaterials.brakes);
      replaced.set(m, out);
      return out;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });

  const result = { paintColors, glowMaterials };
  scene.userData[key] = result;
  return result;
}

function prepareGlass(m: THREE.MeshStandardMaterial) {
  // Plain alpha-blended glass: transmission (screen-copy refraction) looks broken on
  // double-sided glass and costs an extra pass.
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

/** Pulses each glow group while its highlight is on. Call inside useFrame. */
export interface RestTransform {
  rotation: THREE.Euler;
  position: THREE.Vector3;
}

// Kept per object, not per mount: the GLTF scene is cached and can remount mid-animation
// (e.g. switching models while a door or the seat is open).
const REST = new WeakMap<THREE.Object3D, RestTransform>();

/** Rest transform of each moving part, captured the first time the part is seen. */
export function restTransforms(objects: Array<THREE.Object3D | null | undefined>) {
  const base = new Map<THREE.Object3D, RestTransform>();
  for (const o of objects) {
    if (!o) continue;
    let rest = REST.get(o);
    if (!rest) {
      rest = { rotation: o.rotation.clone(), position: o.position.clone() };
      REST.set(o, rest);
    }
    base.set(o, rest);
  }
  return base;
}

export function pulseGlow(
  glowMaterials: PreparedMaterials["glowMaterials"],
  on: Record<GlowGroup, boolean>,
  elapsed: number,
  delta: number,
) {
  const pulse = 0.5 + Math.sin(elapsed * 3) * 0.35;
  for (const group of Object.keys(glowMaterials) as GlowGroup[]) {
    glowMaterials[group].forEach((m) => {
      m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, on[group] ? pulse : 0, 6, delta);
    });
  }
}

export interface AxleRing {
  key: string;
  center: THREE.Vector3;
  axle: "front" | "rear";
  /** Side the ring is pushed towards (+1: +X, the vehicle's left). */
  side: 1 | -1;
}

/** Soft red rings around the wheels of the focused axle. */
export function AxleGlow({
  pose,
  rings,
  radius,
  offset = 0.2,
}: {
  pose: VehiclePose;
  rings: AxleRing[];
  radius: number;
  offset?: number;
}) {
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
  return (
    <group>
      {rings.map((r) => (
        <mesh
          key={r.key}
          position={[r.center.x + r.side * offset, r.center.y, r.center.z]}
          rotation={[0, Math.PI / 2, 0]}
          material={r.axle === "front" ? mats.front : mats.rear}
        >
          <torusGeometry args={[radius, 0.025, 12, 48]} />
        </mesh>
      ))}
    </group>
  );
}
