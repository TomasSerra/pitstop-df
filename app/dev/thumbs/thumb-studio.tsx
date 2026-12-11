"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { CAR_BODY_TYPES, type CarBodyType } from "@/lib/car-body-types";
import { CHASSIS_COLORS, type ChassisColor } from "@/lib/chassis-colors";

const CarScene = dynamic(() => import("@/components/car3d/car-scene"), { ssr: false });

/**
 * One model/color at a time on a 960×540 stage. `window.captureThumb(zoom, cx, cy)`
 * returns a 480×270 PNG data URL of the stage, zoomed in `zoom` times around
 * (cx, cy) (fractions of the stage), read right after a frame is drawn.
 * `?model=<bodyType>&color=<color>` picks what to show.
 */
export function ThumbStudio() {
  const params = typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
  const [bodyType] = useState<CarBodyType>(
    (CAR_BODY_TYPES.find((t) => t.id === params?.get("model"))?.id ?? CAR_BODY_TYPES[0].id) as CarBodyType,
  );
  const [color] = useState<ChassisColor>(
    CHASSIS_COLORS.find((c) => c.id === params?.get("color"))?.id ?? CHASSIS_COLORS[0].id,
  );
  const [ready, setReady] = useState(false);

  if (typeof window !== "undefined") {
    (window as unknown as { captureThumb: (zoom?: number, cx?: number, cy?: number) => Promise<string> }).captureThumb = (
      zoom = 1,
      cx = 0.5,
      cy = 0.5,
    ) =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const stage = document.getElementById("thumb-stage")!;
          const canvas = stage.querySelector("canvas")!;
          const s = stage.getBoundingClientRect();
          const c = canvas.getBoundingClientRect();
          const k = canvas.width / c.width;
          const w = s.width / zoom;
          const h = s.height / zoom;
          const x = s.left + s.width * cx - w / 2;
          const y = s.top + s.height * cy - h / 2;
          const out = document.createElement("canvas");
          out.width = 480;
          out.height = 270;
          out.getContext("2d")!.drawImage(
            canvas,
            (x - c.left) * k,
            (y - c.top) * k,
            w * k,
            h * k,
            0,
            0,
            480,
            270,
          );
          resolve(out.toDataURL("image/png"));
        });
      });
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-white">
      <div id="thumb-stage" data-ready={ready} className="relative h-[540px] w-[960px] overflow-hidden bg-white">
        <CarScene section={null} onSelect={() => {}} onReady={() => setReady(true)} mobile bodyType={bodyType} chassisColor={color} />
      </div>
    </div>
  );
}
