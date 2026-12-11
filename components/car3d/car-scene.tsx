"use client";

import React, { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useStore, useThree } from "@react-three/fiber";
import {
  CameraControls,
  CameraControlsImpl,
  ContactShadows,
  Environment,
  Lightformer,
} from "@react-three/drei";
import * as THREE from "three";
import type { CarBodyType } from "@/lib/car-body-types";
import type { ChassisColor } from "@/lib/chassis-colors";
import type { HomeSectionId } from "@/lib/sections";
import type { ComponentStatus } from "@/lib/utils/component-status";
import { homeSectionIdsOf, homeSectionsOf, type VehicleTypeId } from "@/lib/vehicle-types";
import { CarStageLoading } from "./car-stage-loading";
import { VehicleModel } from "./vehicle-model";
import { VEHICLE_MODELS } from "./vehicle-models";
import { getZone, overviewFor, poseFor } from "./zones";
import { cn } from "@/lib/utils";

export interface SectionLabel {
  status: ComponentStatus;
  subtitle: string | null;
}

export interface CarSceneProps {
  section: HomeSectionId | null;
  onSelect: (section: HomeSectionId) => void;
  labels?: Partial<Record<HomeSectionId, SectionLabel>>;
  /** Bumping this number restores the current view's framing. */
  resetKey?: number;
  onViewRotatedChange?: (rotated: boolean) => void;
  mobile?: boolean;
  chassisColor?: ChassisColor;
  bodyType: CarBodyType;
  className?: string;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/**
 * The canvas bleeds past the stage by these fractions of the stage size on each
 * side, so the car and its floor ring are not clipped at the stage edges when
 * rotated. The camera's FOV is widened to match, so the car keeps the exact
 * framing (size and position) it has inside the stage.
 */
const BLEED_X = 0.2;
const BLEED_Y = 0.35;
const BASE_FOV = 32;
const BLEED_FOV =
  (2 *
    Math.atan(
      Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * (1 + 2 * BLEED_Y),
    ) *
    180) /
  Math.PI;

/**
 * In the default 3/4 view the car's front is nearer the camera and takes more of
 * the frame's left side. On narrow (phone) stages, where the car fills the width,
 * the view is shifted by this fraction of the stage width so the car looks centred.
 */
const NARROW_STAGE_PX = 640;
const NARROW_OVERVIEW_SHIFT = 0.055;

const STATUS_DOT: Record<ComponentStatus, string> = {
  ok: "bg-status-ok",
  critical: "bg-status-critical",
  overdue: "bg-status-overdue",
  unknown: "bg-muted-foreground/40",
};

function Rig({
  section,
  bodyType,
  resetKey,
  onViewRotatedChange,
  reducedMotion,
  stageRef,
}: Pick<CarSceneProps, "section" | "bodyType" | "resetKey" | "onViewRotatedChange"> & {
  reducedMotion: boolean;
  stageRef: React.RefObject<HTMLDivElement | null>;
}) {
  const controls = useRef<CameraControls>(null);
  const size = useThree((s) => s.size);
  // Pull the camera back on narrow (portrait) stages so the car fits. The canvas
  // is larger than the stage (bleed), so measure the stage's own aspect.
  const stageW = size.width / (1 + 2 * BLEED_X);
  const stageH = size.height / (1 + 2 * BLEED_Y);
  const aspect = stageW / Math.max(1, stageH);
  const distanceScale = Math.round(Math.max(1, 1.15 / aspect) * 20) / 20;
  const { position, target, focalX } = useMemo(() => {
    const zone = section ? getZone(section, bodyType) : overviewFor(bodyType);
    const target = new THREE.Vector3(...zone.target);
    const position = new THREE.Vector3(...zone.camera)
      .sub(target)
      .multiplyScalar(distanceScale)
      .add(target);
    // Screen-space shift (focal offset): the car still orbits around its own centre.
    const focalX =
      !section && stageW < NARROW_STAGE_PX
        ? -NARROW_OVERVIEW_SHIFT *
          2 * position.distanceTo(target) * Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * aspect
        : 0;
    return { position, target, focalX };
  }, [section, bodyType, distanceScale, aspect, stageW]);
  const orbitPosition = useMemo(() => new THREE.Vector3(), []);
  const handleControl = useCallback(() => {
    const c = controls.current;
    if (!c || section) return;
    // Compare orbit destinations so damping and scripted animations don't count as a drag.
    c.getPosition(orbitPosition);
    onViewRotatedChange?.(orbitPosition.distanceTo(position) > 0.05 * distanceScale);
  }, [section, orbitPosition, position, distanceScale, onViewRotatedChange]);

  // Enable touch rotation only after a horizontal swipe. Vertical swipes
  // can then scroll the page or the garage sheet without moving the camera.
  useEffect(() => {
    const c = controls.current;
    const stage = stageRef.current;
    if (!c || !stage) return;
    const { ACTION } = CameraControlsImpl;
    c.mouseButtons.wheel = ACTION.NONE;
    c.mouseButtons.middle = ACTION.NONE;
    c.mouseButtons.right = ACTION.NONE;
    c.touches.one = ACTION.NONE;
    c.touches.two = ACTION.NONE;
    c.touches.three = ACTION.NONE;

    let touchStart: PointerEvent | null = null;
    function start(event: PointerEvent) {
      if (event.pointerType !== "touch" || !c) return;
      c.touches.one = ACTION.NONE;
      touchStart = event.isPrimary ? event : null;
    }
    function move(event: PointerEvent) {
      if (!c || !touchStart || event.pointerId !== touchStart.pointerId) return;
      const dx = Math.abs(event.clientX - touchStart.clientX);
      const dy = Math.abs(event.clientY - touchStart.clientY);
      if (Math.max(dx, dy) < 8) return;
      if (dx >= dy) c.touches.one = ACTION.TOUCH_ROTATE;
      touchStart = null;
    }
    function end(event: PointerEvent) {
      if (event.pointerType !== "touch" || !c) return;
      c.touches.one = ACTION.NONE;
      touchStart = null;
    }

    stage.addEventListener("pointerdown", start, true);
    stage.addEventListener("pointermove", move, true);
    stage.addEventListener("pointerup", end, true);
    stage.addEventListener("pointercancel", end, true);
    return () => {
      stage.removeEventListener("pointerdown", start, true);
      stage.removeEventListener("pointermove", move, true);
      stage.removeEventListener("pointerup", end, true);
      stage.removeEventListener("pointercancel", end, true);
    };
  }, [stageRef]);

  useLayoutEffect(() => {
    const c = controls.current;
    if (!c) return;
    c.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, !reducedMotion);
    c.setFocalOffset(focalX, 0, 0, !reducedMotion);
    c.normalizeRotations();
    onViewRotatedChange?.(false);
  }, [position, target, focalX, resetKey, reducedMotion, onViewRotatedChange]);

  return (
    <CameraControls
      ref={controls}
      onControl={handleControl}
      makeDefault
      minDistance={2.2}
      maxDistance={11}
      minPolarAngle={0.25}
      maxPolarAngle={Math.PI / 2 - 0.04}
      polarRotateSpeed={0}
      smoothTime={0.55}
      draggingSmoothTime={0.12}
      truckSpeed={0}
    />
  );
}

/** A model that fails to load (network, missing file) leaves the stage empty instead of breaking the page. */
class ModelErrorBoundary extends React.Component<
  { onError: () => void; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("[car3d] model failed to load", error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function RedrawOnResize() {
  const store = useStore();

  // Fiber resizes the drawing buffer before the next animation frame. Paint
  // immediately so the browser cannot composite a cleared canvas in between.
  useLayoutEffect(
    () =>
      store.subscribe(({ size, gl, scene, camera }, previous) => {
        if (size.width !== previous.size.width || size.height !== previous.size.height) {
          gl.render(scene, camera);
        }
      }),
    [store],
  );
  return null;
}

type AnchorEls = React.RefObject<
  Partial<Record<HomeSectionId, HTMLDivElement | null>>
>;

// drei's <Html> creates a React root per instance and unmounts it synchronously
// inside a layout-effect cleanup, which triggers "Attempted to synchronously
// unmount a root while React was already rendering" (Canvas unmount, Suspense
// re-hide, StrictMode). Instead the hotspots are plain DOM rendered by the
// outer tree, and this component only projects their 3D anchors each frame.
function AnchorTracker({
  els,
  bodyType,
  section,
}: {
  els: AnchorEls;
  bodyType: CarBodyType;
  section: HomeSectionId | null;
}) {
  const v = useMemo(() => new THREE.Vector3(), []);
  const ids = useMemo(() => homeSectionIdsOf(VEHICLE_MODELS[bodyType].vehicleType), [bodyType]);
  useFrame(({ camera, size }) => {
    for (const id of ids) {
      const el = els.current?.[id];
      if (!el) continue;
      const zone = getZone(id, bodyType);
      // Overview: tappable dots (spread out). Focused: the section's label anchor.
      v.set(...(section ? zone.anchor : (zone.hotspot ?? zone.anchor))).project(camera);
      if (v.z < -1 || v.z > 1) {
        el.style.visibility = "hidden";
        continue;
      }
      // The hotspot layer covers only the stage, which sits centered in the bleed canvas.
      const x =
        ((v.x + 1) / 2) * size.width -
        (size.width * BLEED_X) / (1 + 2 * BLEED_X);
      const y =
        ((1 - v.y) / 2) * size.height -
        (size.height * BLEED_Y) / (1 + 2 * BLEED_Y);
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      el.style.visibility = "visible";
    }
  });
  // Hide again if the tracker goes away (e.g. model suspends).
  useEffect(
    () => () => {
      for (const id of ids) {
        const el = els.current?.[id];
        if (el) el.style.visibility = "hidden";
      }
    },
    [els, ids],
  );
  return null;
}

function Hotspots({
  section,
  labels,
  onSelect,
  els,
  vehicleType,
}: Pick<CarSceneProps, "section" | "labels" | "onSelect"> & {
  els: AnchorEls;
  vehicleType: VehicleTypeId;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {homeSectionsOf(vehicleType).map(({ id, label }) => (
        <div
          key={id}
          ref={(el) => {
            if (els.current) els.current[id] = el;
          }}
          className="absolute left-0 top-0"
          style={{ visibility: "hidden" }}
        >
          {section === id ? (
            <div className="pointer-events-none flex -translate-y-10 flex-col items-center">
              <div className="glass-strong whitespace-nowrap rounded-2xl px-3 py-2 text-left shadow-lg animate-in fade-in zoom-in-95">
                <p className="text-sm font-semibold text-primary">
                  {label}
                </p>
                {labels?.[id]?.subtitle && (
                  <p className="text-xs text-muted-foreground">
                    {labels[id]!.subtitle}
                  </p>
                )}
              </div>
              <div className="h-6 w-px bg-gradient-to-b from-primary/70 to-primary" />
              <span className="relative flex size-3">
                <span className="absolute inset-0 rounded-full bg-primary/50 animate-pulse-ring" />
                <span className="relative size-3 rounded-full border-2 border-white bg-primary shadow" />
              </span>
            </div>
          ) : section ? null : (
            <button
              type="button"
              aria-label={label}
              // The 3D model ignores taps on dots (see isOverlayEvent), so the mesh behind wins nothing.
              data-car-hotspot=""
              onClick={() => onSelect(id)}
              className="pointer-events-auto relative flex size-7 items-center justify-center transition-transform hover:scale-125"
            >
              <span className="absolute size-4 rounded-full bg-primary/40 animate-pulse-ring" />
              <span
                className={cn(
                  "relative size-3 rounded-full border-2 border-white shadow-md",
                  labels?.[id]?.status === "overdue" ||
                    labels?.[id]?.status === "critical"
                    ? STATUS_DOT[labels[id]!.status]
                    : "bg-primary",
                )}
              />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function Floor() {
  const texture = useMemo(() => {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.55, "rgba(255,236,239,0.75)");
    g.addColorStop(0.8, "rgba(255,200,208,0.35)");
    g.addColorStop(1, "rgba(255,200,208,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Thin red ring like the reference's platform
    ctx.strokeStyle = "rgba(224,22,43,0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2);
    ctx.stroke();
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
      <circleGeometry args={[3.6, 64]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

// Avoid both a filtered canvas texture and a shadow render target on mobile.
const mobileFloorUniforms = {
  blush: { value: new THREE.Color("#ffecef") },
  edge: { value: new THREE.Color("#ffc8d0") },
  ring: { value: new THREE.Color("#e0162b") },
  shadow: { value: new THREE.Color("#3a0a10") },
};

function MobileFloor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} renderOrder={-1}>
      <circleGeometry args={[3.6, 64]} />
      <shaderMaterial
        uniforms={mobileFloorUniforms}
        transparent
        depthWrite={false}
        toneMapped={false}
        vertexShader={`
          varying vec2 floorUv;

          void main() {
            floorUv = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          varying vec2 floorUv;
          uniform vec3 blush, edge, ring, shadow;

          void main() {
            float radius = length(floorUv);
            float inner = min(radius / 0.55, 1.0);
            float outer = clamp((radius - 0.55) / 0.25, 0.0, 1.0);
            vec3 color = mix(mix(vec3(1.0), blush, inner), edge, outer);
            float alpha = mix(mix(0.95, 0.75, inner), 0.35, outer);
            alpha *= clamp((1.0 - radius) / 0.2, 0.0, 1.0);

            float ringEdge = max(fwidth(radius), 0.001);
            float ringAlpha = 0.35 * (1.0 - smoothstep(0.005, 0.005 + ringEdge, abs(radius - 0.86)));
            float shadowAlpha = 0.38 * (1.0 - smoothstep(0.32, 1.0, length(floorUv / vec2(0.28, 0.69))));
            vec3 composite = mix(mix(color * alpha, ring, ringAlpha), shadow, shadowAlpha);
            alpha = 1.0 - (1.0 - alpha) * (1.0 - ringAlpha) * (1.0 - shadowAlpha);
            gl_FragColor = vec4(composite / max(alpha, 0.0001), alpha);
            #include <colorspace_fragment>
          }
        `}
      />
    </mesh>
  );
}

export default function CarScene({
  section,
  onSelect,
  labels,
  resetKey,
  onViewRotatedChange,
  mobile = false,
  chassisColor,
  bodyType,
  className,
}: CarSceneProps) {
  const reducedMotion = usePrefersReducedMotion();
  const pose = useMemo(() => poseFor(section, bodyType), [section, bodyType]);
  // The loading overlay shows again while a newly picked model downloads.
  const [readyModel, setReadyModel] = useState<CarBodyType | null>(null);
  const modelReady = readyModel === bodyType;
  const handleModelReady = useCallback(() => setReadyModel(bodyType), [bodyType]);
  const [failedModel, setFailedModel] = useState<CarBodyType | null>(null);
  const handleModelError = useCallback(() => setFailedModel(bodyType), [bodyType]);
  const anchorEls: AnchorEls = useRef({});
  // Pointer input comes from the stage only, not from the bleed around it.
  const stageRef = useRef<HTMLDivElement>(null!);

  return (
    <div
      ref={stageRef}
      className={cn(
        // CameraControls sets an inline touch-action when it connects.
        "relative h-full w-full touch-pan-y!",
        className,
      )}
    >
      {failedModel === bodyType ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
          No se pudo cargar el vehículo en 3D. Elegí una sección abajo.
        </div>
      ) : (
        !modelReady && <CarStageLoading />
      )}
      <div
        className="pointer-events-none absolute"
        style={{
          top: `${-BLEED_Y * 100}%`,
          bottom: `${-BLEED_Y * 100}%`,
          left: `${-BLEED_X * 100}%`,
          right: `${-BLEED_X * 100}%`,
        }}
      >
        <Canvas
          shadows={false}
          dpr={[1, 1.8]}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          }}
          camera={{
            position: overviewFor(bodyType).camera,
            fov: BLEED_FOV,
            near: 0.1,
            far: 60,
          }}
          eventSource={stageRef}
          fallback={
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
              Tu dispositivo no puede mostrar el vehículo en 3D. Elegí una sección
              abajo.
            </div>
          }
          onCreated={({ gl, setEvents }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            // Events come from the stage but rays are cast over the (larger) canvas.
            setEvents({
              compute: (event, state) => {
                const r = state.gl.domElement.getBoundingClientRect();
                state.pointer.set(
                  ((event.clientX - r.left) / r.width) * 2 - 1,
                  -((event.clientY - r.top) / r.height) * 2 + 1,
                );
                state.raycaster.setFromCamera(state.pointer, state.camera);
              },
            });
          }}
        >
          <ambientLight intensity={0.45} />
          <directionalLight position={[4, 6, 3]} intensity={1.6} />
          <directionalLight
            position={[-5, 3, -4]}
            intensity={0.6}
            color="#ffe4e8"
          />
          <Environment resolution={256}>
            <Lightformer
              form="rect"
              intensity={3}
              position={[0, 5, 0]}
              rotation-x={Math.PI / 2}
              scale={[10, 4, 1]}
            />
            <Lightformer
              form="rect"
              intensity={1.6}
              position={[-6, 2, 1]}
              rotation-y={Math.PI / 2}
              scale={[8, 2, 1]}
            />
            <Lightformer
              form="rect"
              intensity={1.6}
              position={[6, 2, -1]}
              rotation-y={-Math.PI / 2}
              scale={[8, 2, 1]}
            />
            <Lightformer
              form="ring"
              color="#ff5a6a"
              intensity={1.2}
              position={[0, 1, -8]}
              scale={4}
            />
          </Environment>
          <ModelErrorBoundary key={bodyType} onError={handleModelError}>
            <Suspense fallback={null}>
              <VehicleModel
                key={bodyType}
                bodyType={bodyType}
                pose={pose}
                onSelect={onSelect}
                chassisColor={chassisColor}
                onReady={handleModelReady}
              />
              <AnchorTracker els={anchorEls} bodyType={bodyType} section={section} />
            </Suspense>
          </ModelErrorBoundary>
          {mobile ? <MobileFloor /> : (
            <>
              <Floor />
              <ContactShadows
                position={[0, 0.005, 0]}
                scale={7}
                blur={2.4}
                far={2}
                opacity={0.55}
                resolution={512}
                color="#3a0a10"
              />
            </>
          )}
          <Rig
            section={section}
            bodyType={bodyType}
            resetKey={resetKey}
            onViewRotatedChange={onViewRotatedChange}
            reducedMotion={reducedMotion}
            stageRef={stageRef}
          />
          <RedrawOnResize />
        </Canvas>
      </div>
      <Hotspots
        section={section}
        labels={labels}
        onSelect={onSelect}
        els={anchorEls}
        vehicleType={VEHICLE_MODELS[bodyType].vehicleType}
      />
    </div>
  );
}
