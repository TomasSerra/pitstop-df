"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { CarSceneProps } from "./car-scene";
import { CarStageBoundary, CarStageLoading } from "./car-stage-loading";

export const loadCarScene = () => import("./car-scene");
const CarScene = dynamic(loadCarScene, { ssr: false });

type SceneProps = Pick<CarSceneProps, "section" | "mobile" | "topCard" | "chassisColor" | "labels" | "onSelect" | "bodyType">;

const GarageStageContext = createContext<{
  setSlot: (slot: HTMLDivElement | null) => void;
  updateScene: (props: SceneProps | null) => void;
  readyBodyType: CarSceneProps["bodyType"] | null;
  viewRotated: boolean;
  resetView: () => void;
} | null>(null);

export function GarageStageProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const [scene, setScene] = useState<{ props: SceneProps | null; ready: boolean }>({ props: null, ready: false });
  const [resetKey, setResetKey] = useState(0);
  const [viewRotated, setViewRotated] = useState(false);
  const visibleSlot = pathname === "/" ? slot : null;

  useLayoutEffect(() => {
    const element = document.createElement("div");
    element.className = "absolute inset-0";
    setHost(element);
  }, []);

  // The home route supplies the position in its layout. Keeping the same portal
  // container also keeps the canvas and WebGL context alive when that slot goes away.
  useLayoutEffect(() => {
    if (!host || !visibleSlot) return;
    visibleSlot.append(host);
    return () => host.remove();
  }, [host, visibleSlot]);

  const updateScene = useCallback((props: SceneProps | null) => {
    setScene((current) => ({ props, ready: current.props?.bodyType === props?.bodyType && current.ready }));
  }, []);

  const bodyType = scene.props?.bodyType ?? null;
  const handleReady = useCallback(() => {
    setScene((current) => current.props?.bodyType === bodyType ? { ...current, ready: true } : current);
  }, [bodyType]);
  const handleError = useCallback(() => {
    setScene((current) => current.props?.bodyType === bodyType && current.ready ? { ...current, ready: false } : current);
  }, [bodyType]);

  return (
    <GarageStageContext.Provider value={{
      setSlot,
      updateScene,
      readyBodyType: scene.ready ? bodyType : null,
      viewRotated,
      resetView: () => setResetKey((key) => key + 1),
    }}>
      {children}
      {host && scene.props && createPortal(
        <CarStageBoundary bodyType={bodyType} onError={handleError}>
          <div inert={!visibleSlot || !scene.ready} className={cn("absolute inset-0", !scene.ready && "opacity-0")}>
            <CarScene
              {...scene.props}
              active={!!visibleSlot}
              onReady={handleReady}
              resetKey={resetKey}
              onViewRotatedChange={setViewRotated}
            />
          </div>
          {visibleSlot && !scene.ready && <CarStageLoading key={scene.props.bodyType} bodyType={scene.props.bodyType} />}
        </CarStageBoundary>,
        host,
      )}
    </GarageStageContext.Provider>
  );
}

export function useGarageStage(props: SceneProps | null) {
  const stage = useContext(GarageStageContext);
  if (!stage) throw new Error("Garage stage requires GarageStageProvider");
  const { updateScene } = stage;
  useLayoutEffect(() => {
    updateScene(props);
  }, [props, updateScene]);
  return stage;
}
