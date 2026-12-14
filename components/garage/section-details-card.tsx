"use client";

import { useState } from "react";
import { StageCard } from "@/components/garage/stage-card";
import { VehicleDetailsDrawer } from "@/components/garage/vehicle-details-drawer";
import { getChassisColor } from "@/lib/chassis-colors";
import type { SectionId } from "@/lib/sections";
import type { Car } from "@/lib/types";
import { detailsOf, loadedDetails } from "@/lib/vehicle-details";
import { ofTheVehicle, sectionConfig, vehicleTypeOf } from "@/lib/vehicle-types";

/**
 * Data of a section that doesn't belong to any of its parts (engine, gearbox,
 * brake type, paint code), shown over the 3D stage in the home banner's place.
 * Render it only for sections with fields (`detailsOf(section, type).length`).
 */
export function SectionDetailsCard({ car, section }: { car: Car; section: SectionId }) {
  const [open, setOpen] = useState(false);
  const type = vehicleTypeOf(car);
  const fields = detailsOf(section, type);
  const loaded = loadedDetails(section, type, car);
  const label = sectionConfig(section, type).label;
  const addLabel = fields.length === 1 ? fields[0].label.toLowerCase() : `datos de ${label.toLowerCase()}`;

  return (
    <>
      <StageCard
        values={loaded.map(({ def, text }) => ({
          id: def.id,
          label: def.shortLabel ?? def.label,
          text,
          short: def.kind === "number" || def.kind === "select",
          leading: def.id === "paint_code" && (
            <span
              aria-hidden="true"
              className="size-3.5 shrink-0 rounded-full border border-black/15"
              style={{ backgroundColor: getChassisColor(car.chassis_color).hex }}
            />
          ),
        }))}
        addLabel={`Agregar ${addLabel}`}
        onOpen={() => setOpen(true)}
      />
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
