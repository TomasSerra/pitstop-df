"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { ServiceFormDrawer } from "@/components/garage/service-form-drawer";
import { buildSectionParts } from "@/lib/garage-parts";
import { useCar } from "@/lib/hooks/use-car";
import { useGarage, type GaragePart } from "@/lib/hooks/use-garage";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import type { SectionId } from "@/lib/sections";
import { cn } from "@/lib/utils";
import { VEHICLE_TYPES, vehicleTypeOf } from "@/lib/vehicle-types";

/** Navigation action: register a change for any part. */
export function RegisterServiceButton({ variant = "mobile" }: { variant?: "mobile" | "desktop" }) {
  const desktop = variant === "desktop";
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

  return (
    <>
      <button
        type="button"
        disabled={!currentCar}
        onClick={() => setOpen(true)}
        aria-label="Registrar mantenimiento"
        className={cn(
          "btn-red flex items-center justify-center transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50",
          desktop
            ? "size-11 gap-2 whitespace-nowrap rounded-xl text-sm font-semibold xl:w-auto xl:px-4"
            : "size-12 rounded-full",
        )}
      >
        <Plus aria-hidden="true" className={desktop ? "size-5" : "size-7"} strokeWidth={2.5} />
        {desktop && <span className="hidden xl:inline">Registrar mantenimiento</span>}
      </button>
      {currentCar && (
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
      )}
    </>
  );
}
