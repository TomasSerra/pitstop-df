"use client";

import { PartIcon } from "@/lib/part-icons";
import type { SectionId } from "@/lib/sections";
import { cn } from "@/lib/utils";
import { sectionsOf, type VehicleTypeId } from "@/lib/vehicle-types";

export function SectionPicker({
  vehicleType,
  value,
  onChange,
}: {
  vehicleType: VehicleTypeId;
  value: SectionId | null;
  onChange: (s: SectionId) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Sección">
      {sectionsOf(vehicleType).map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={value === s.id}
          onClick={() => onChange(s.id)}
          className={cn(
            "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-all",
            value === s.id
              ? "border-primary bg-primary text-white shadow-[0_6px_14px_-6px_rgba(224,22,43,0.6)]"
              : "border-border bg-white/70 text-foreground hover:bg-white"
          )}
        >
          <PartIcon iconKey={s.icon} size="sm" className="size-5 rounded-md [&_svg]:size-3" />
          {s.label}
        </button>
      ))}
    </div>
  );
}
