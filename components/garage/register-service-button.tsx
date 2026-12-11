"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Wrench } from "lucide-react";
import { ServiceFormDrawer } from "@/components/garage/service-form-drawer";
import { buildSectionParts } from "@/lib/garage-parts";
import { useCar } from "@/lib/hooks/use-car";
import { useGarage, type GaragePart } from "@/lib/hooks/use-garage";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import type { SectionId } from "@/lib/sections";
import { VEHICLE_TYPES, vehicleTypeOf } from "@/lib/vehicle-types";

/** Header action: register a change for any part, picking section and part in the drawer. */
export function RegisterServiceButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { currentCar } = useCar();
  const { settings } = useUserSettings();
  const { components } = useGarage(currentCar, settings);
  const vehicleType = vehicleTypeOf(currentCar);
  const sectionIds = VEHICLE_TYPES[vehicleType].sections;

  const partsBySection = useMemo(
    () =>
      Object.fromEntries(
        sectionIds.map((id) => [id, buildSectionParts(id, components, vehicleType, settings)])
      ) as Partial<Record<SectionId, GaragePart[]>>,
    [components, settings, sectionIds, vehicleType]
  );

  if (!currentCar) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Registrar mantenimiento"
        className="btn-red flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition active:scale-95"
      >
        <Wrench className="size-5 shrink-0" />
        <span className="lg:hidden">Registrar</span>
        <span className="hidden lg:inline">Registrar mantenimiento</span>
      </button>
      <ServiceFormDrawer
        open={open}
        onOpenChange={setOpen}
        car={currentCar}
        partsBySection={partsBySection}
        onSaved={(id) => {
          const section = sectionIds.find((s) => partsBySection[s]?.some((p) => p.id === id));
          router.push(section ? `/?s=${section}&c=${id}` : `/?c=${id}`, { scroll: false });
        }}
      />
    </>
  );
}
