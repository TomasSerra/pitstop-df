"use client";

import { Car as CarIcon } from "lucide-react";
import { Motorbike } from "@/components/icons/motorbike";
import { bodyTypesOf, bodyTypeThumb, type CarBodyType } from "@/lib/car-body-types";
import { CHASSIS_COLORS, type ChassisColor } from "@/lib/chassis-colors";
import { cn } from "@/lib/utils";
import { VEHICLE_TYPE_LIST, type VehicleTypeId } from "@/lib/vehicle-types";

const focusRing = "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring";

/** Auto / Moto segmented control. `size="lg"` is the big version used by the stepper. */
export function VehicleTypePicker({
  value,
  onChange,
  size = "md",
  legend = "Tipo de vehículo",
}: {
  value: VehicleTypeId;
  onChange: (type: VehicleTypeId) => void;
  size?: "md" | "lg";
  legend?: string | null;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={legend ? "mb-2 text-sm font-medium" : "sr-only"}>{legend ?? "Tipo de vehículo"}</legend>
      {size === "lg" ? (
        <div className="grid grid-cols-2 gap-3">
          {VEHICLE_TYPE_LIST.map((type) => {
            const Icon = type.id === "motorcycle" ? Motorbike : CarIcon;
            return (
              <label key={type.id} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="vehicle_type"
                  value={type.id}
                  checked={value === type.id}
                  onChange={() => onChange(type.id)}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "tile-3d flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-[28px] border-2 border-transparent text-base font-semibold text-muted-foreground transition-colors",
                    "peer-checked:border-primary peer-checked:text-primary",
                    focusRing
                  )}
                >
                  <Icon className="size-12" />
                  {type.label}
                </span>
              </label>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1 rounded-full bg-muted/70 p-1">
          {VEHICLE_TYPE_LIST.map((type) => {
            const Icon = type.id === "motorcycle" ? Motorbike : CarIcon;
            return (
              <label key={type.id} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="vehicle_type"
                  value={type.id}
                  checked={value === type.id}
                  onChange={() => onChange(type.id)}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "flex h-10 items-center justify-center gap-2 rounded-full text-sm font-semibold text-muted-foreground transition-colors",
                    "peer-checked:bg-white peer-checked:text-primary peer-checked:shadow-sm",
                    focusRing
                  )}
                >
                  <Icon className="size-4" />
                  {type.label}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

/** 3D model tiles of a vehicle type, showing each model in the chosen chassis color. */
export function BodyTypePicker({
  vehicleType,
  value,
  color,
  onChange,
}: {
  vehicleType: VehicleTypeId;
  value: CarBodyType;
  color: ChassisColor;
  onChange: (bodyType: CarBodyType) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">Modelo 3D</legend>
      <div className="grid grid-cols-2 gap-2">
        {bodyTypesOf(vehicleType).map((type) => (
          <label key={type.id} className="relative cursor-pointer">
            <input
              type="radio"
              name="body_type"
              value={type.id}
              checked={value === type.id}
              onChange={() => onChange(type.id)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl border border-input bg-white/70 px-2 pt-1 pb-2.5 text-center peer-checked:border-primary peer-checked:bg-primary/5",
                focusRing
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small static thumbnail */}
              <img
                src={bodyTypeThumb(type.id, color)}
                alt=""
                width={240}
                height={135}
                className="aspect-video w-full object-contain"
              />
              <span className="text-sm font-medium">{type.label}</span>
              {type.vehicleType === "motorcycle" && (
                <span className="text-xs text-muted-foreground">{type.description}</span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ChassisColorPicker({
  value,
  onChange,
}: {
  value: ChassisColor;
  onChange: (color: ChassisColor) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">Color del chasis</legend>
      <div className="grid grid-cols-4 gap-2">
        {CHASSIS_COLORS.map((color) => (
          <label key={color.id} className="relative cursor-pointer">
            <input
              type="radio"
              name="chassis_color"
              value={color.id}
              checked={value === color.id}
              onChange={() => onChange(color.id)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex min-h-12 flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-2xl border border-input bg-white/70 px-1 py-2 text-xs font-medium peer-checked:border-primary peer-checked:bg-primary/5",
                focusRing
              )}
            >
              <span
                aria-hidden="true"
                className="size-3.5 shrink-0 rounded-full border border-black/20"
                style={{ backgroundColor: color.hex }}
              />
              {color.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
