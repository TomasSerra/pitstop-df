"use client";

import { motion } from "motion/react";
import { ChevronRight, Gauge } from "lucide-react";
import type { Car } from "@/lib/types";
import { formatNumber } from "@/lib/utils/format";

/** Compact summary of the current car shown alongside the 3D stage; tapping it opens the full car data. */
export function CarBanner({ car, onOpen }: { car: Car; onOpen: () => void }) {
  const detail = [car.brand, car.model, car.year].filter(Boolean).join(" · ");
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      aria-label={`Ver los datos de ${car.name}`}
      className="glass-strong pointer-events-auto flex w-full items-center gap-3 rounded-[24px] py-2.5 pl-4 pr-3 text-left shadow-lg motion-safe:active:scale-[0.98]"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold leading-tight">{car.name}</p>
        <p className="truncate text-sm text-muted-foreground">{detail}</p>
      </div>
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-sm font-bold tabular-nums text-primary">
        <Gauge className="size-4" />
        {formatNumber(car.current_km ?? 0)} km
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </motion.button>
  );
}
