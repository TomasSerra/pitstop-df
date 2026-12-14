"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ChevronRight, Plus } from "lucide-react";
import { VehicleDetailsDrawer } from "@/components/garage/vehicle-details-drawer";
import { getChassisColor } from "@/lib/chassis-colors";
import type { SectionId } from "@/lib/sections";
import type { Car } from "@/lib/types";
import { cn } from "@/lib/utils";
import { detailsOf, loadedDetails } from "@/lib/vehicle-details";
import { ofTheVehicle, sectionConfig, vehicleTypeOf } from "@/lib/vehicle-types";

const MAX_VALUES = 3;

/**
 * Data of a section that doesn't belong to any of its parts (engine, gearbox,
 * brake type, paint code), shown over the 3D stage in the home banner's place.
 * Render it only for sections with fields (`detailsOf(section, type).length`).
 */
export function SectionDetailsCard({ car, section }: { car: Car; section: SectionId }) {
  const [open, setOpen] = useState(false);
  const type = vehicleTypeOf(car);
  const fields = detailsOf(section, type);
  const loaded = loadedDetails(section, type, car).slice(0, MAX_VALUES);
  const label = sectionConfig(section, type).label;
  const addLabel = fields.length === 1 ? fields[0].label.toLowerCase() : `datos de ${label.toLowerCase()}`;

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
        className="flex justify-center"
      >
        {loaded.length > 0 ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            // More opaque than the other glass: it sits on the model, which can be dark.
            className="glass-strong bg-white/90 pointer-events-auto flex w-full items-center gap-2 rounded-[24px] py-2.5 pr-3 pl-4 text-left shadow-lg motion-safe:active:scale-[0.98]"
          >
            <span className="flex min-w-0 flex-1 divide-x divide-border">
              {loaded.map(({ def, text }) => (
                <span
                  key={def.id}
                  className={cn(
                    "grow basis-auto px-3 first:pl-0 last:pr-0",
                    // Free text gives way; numbers and options are short and always read whole.
                    def.kind === "number" || def.kind === "select" ? "shrink-0" : "min-w-0"
                  )}
                >
                  <span className="block truncate text-xs text-muted-foreground">{def.shortLabel ?? def.label}</span>
                  <span className="flex items-center gap-1.5">
                    {def.id === "paint_code" && (
                      <span
                        aria-hidden="true"
                        className="size-3.5 shrink-0 rounded-full border border-black/15"
                        style={{ backgroundColor: getChassisColor(car.chassis_color).hex }}
                      />
                    )}
                    <span className="truncate leading-tight font-bold">{text}</span>
                  </span>
                </span>
              ))}
            </span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="glass-strong bg-white/90 pointer-events-auto flex h-11 items-center gap-1.5 rounded-full pr-5 pl-4 text-sm font-semibold text-primary motion-safe:active:scale-[0.98]"
          >
            <Plus aria-hidden="true" className="size-4" /> Agregar {addLabel}
          </button>
        )}
      </motion.div>
      <VehicleDetailsDrawer
        open={open}
        onOpenChange={setOpen}
        car={car}
        fields={fields}
        title={label}
        description={`Datos generales ${ofTheVehicle(type)}, para tenerlos siempre a mano.`}
      />
    </>
  );
}
