"use client";

import { CarModel, type VehicleModelProps } from "./car-model";
import { MotoModel } from "./moto-model";
import { VEHICLE_MODELS } from "./vehicle-models";

/** Renders the body type's 3D model with the rig/animations of its vehicle type. */
export function VehicleModel(props: Omit<VehicleModelProps<never>, "config">) {
  const config = VEHICLE_MODELS[props.bodyType];
  return config.vehicleType === "car" ? (
    <CarModel {...props} config={config} />
  ) : (
    <MotoModel {...props} config={config} />
  );
}
