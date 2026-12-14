"use client";

import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Gauge, MoreHorizontal, Plus, Share, Trash2, XIcon } from "lucide-react";
import { CopyButton } from "@/components/garage/copy-button";
import { LicensePlate } from "@/components/garage/license-plate";
import { ShareVehicleDrawer } from "@/components/garage/share-vehicle-drawer";
import { VehicleDetailsDrawer } from "@/components/garage/vehicle-details-drawer";
import {
  DeleteCarDialog,
  KmDrawer,
  VehicleBasicsDrawer,
  VehicleLookDrawer,
} from "@/components/garage/vehicle-edit-drawers";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerBar, DrawerBody, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { bodyTypeHero, getCarBodyType } from "@/lib/car-body-types";
import { getChassisColor } from "@/lib/chassis-colors";
import type { Car } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/utils/format";
import { detailDef, vinBlocks, type VehicleDetailId } from "@/lib/vehicle-details";
import { getVehicleType, vehicleName, vehicleTypeOf } from "@/lib/vehicle-types";

const IDENTIFICATION: VehicleDetailId[] = ["plate", "vin"];

type Child = "km" | "basics" | "look" | "delete" | "share" | null;

const focusRing = "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** "Este año" / "1 año" / "7 años", or null for a model of next year. */
function ageLabel(year: number, now = new Date()): string | null {
  const age = now.getFullYear() - year;
  if (age < 0) return null;
  return age === 0 ? "Este año" : `${age} ${age === 1 ? "año" : "años"}`;
}

/**
 * The vehicle's general data, opened from the home banner: full screen on mobile,
 * a wide modal on desktop. The main data goes first (render, plate, km), then the
 * optional one. It stays open under the short sheets that edit each part. Data of
 * the engine, gearbox, brakes and paint is shown in those sections instead.
 */
export function VehicleSheet({
  open,
  onOpenChange,
  car,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
}) {
  const reduceMotion = useReducedMotion();
  const [child, setChild] = useState<Child>(null);
  // Kept apart from `open` so the fields don't change while the sheet closes.
  const [details, setDetails] = useState<{ open: boolean; fields: VehicleDetailId[]; focus?: VehicleDetailId }>({
    open: false,
    fields: IDENTIFICATION,
  });

  const type = vehicleTypeOf(car);
  const typeInfo = getVehicleType(type);
  const bodyType = getCarBodyType(car.body_type, type);
  const color = getChassisColor(car.chassis_color);
  const age = car.year ? ageLabel(car.year) : null;

  const childProps = (id: Exclude<Child, null>) => ({
    open: child === id,
    onOpenChange: (next: boolean) => setChild(next ? id : null),
    car,
  });
  const editDetails = (fields: VehicleDetailId[], focus?: VehicleDetailId) => setDetails({ open: true, fields, focus });
  const close = () => onOpenChange(false);

  const enter = (index: number) => ({
    initial: reduceMotion ? false : ({ opacity: 0, y: 14 } as const),
    animate: { opacity: 1, y: 0 },
    transition: { type: "spring" as const, stiffness: 300, damping: 32, delay: 0.06 + index * 0.05 },
  });

  return (
    <>
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent
          fullScreen
          {...(car.trim ? {} : { "aria-describedby": undefined })}
          className="bg-[radial-gradient(120%_46%_at_50%_0%,#ffd9de_0%,rgba(255,236,239,0.9)_45%,transparent_100%),linear-gradient(#fffafa,#fffafa)] lg:max-h-[min(90dvh,860px)] lg:max-w-2xl"
        >
          <DrawerBar>
            <Button type="button" variant="outline" size="icon" aria-label="Cerrar" onClick={close} className="lg:hidden">
              <XIcon className="size-5" />
            </Button>
            <Button type="button" variant="outline" onClick={() => setChild("share")} className="ml-auto lg:h-9">
              <Share /> Compartir
            </Button>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="icon" aria-label="Más opciones" className="lg:size-9">
                  <MoreHorizontal className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem variant="destructive" onSelect={() => setChild("delete")}>
                  <Trash2 /> Eliminar {typeInfo.noun}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </DrawerBar>

          <DrawerBody className="mx-auto w-full max-w-xl space-y-7 px-5 pt-0 pb-[max(2rem,calc(env(safe-area-inset-bottom)+1rem))] lg:max-w-none lg:px-8 lg:pb-8">
            <div className="lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-8">
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 220, damping: 28 }}
                className="-mx-5 sm:mx-0 lg:-ml-8"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- static render, already sized */}
                <img
                  src={bodyTypeHero(bodyType.id, color.id)}
                  alt=""
                  width={960}
                  height={540}
                  // The floor of the render melts into the background instead of ending in a straight edge.
                  className="aspect-video w-full object-contain [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,#000_84%,transparent_100%),linear-gradient(to_right,transparent_0%,#000_10%,#000_90%,transparent_100%)]"
                />
              </motion.div>

              <motion.div {...enter(0)} className="mt-1 lg:mt-0">
                <DrawerTitle className="text-[2rem] leading-[1.1] font-bold tracking-tight text-balance break-words">
                  {vehicleName(car)}
                </DrawerTitle>
                {car.trim && <DrawerDescription className="mt-1.5 text-base">{car.trim}</DrawerDescription>}
                <div className="mt-4 flex items-center gap-3">
                  {car.plate ? (
                    <>
                      <div className="min-w-0">
                        <span className="sr-only">Patente </span>
                        <LicensePlate plate={car.plate} />
                      </div>
                      <CopyButton value={car.plate} label="patente" />
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => editDetails(IDENTIFICATION, "plate")}
                      className={cn(
                        "flex h-[70px] w-60 max-w-full items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-primary/35 bg-white/50 text-sm font-semibold text-primary transition-colors hover:bg-white/80",
                        focusRing
                      )}
                    >
                      <Plus aria-hidden="true" className="size-4" /> Agregar patente
                    </button>
                  )}
                </div>
              </motion.div>
            </div>

            <motion.div {...enter(1)} className="grid grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] gap-3">
              <button
                type="button"
                onClick={() => setChild("km")}
                className={cn("tile-3d flex flex-col items-start rounded-[24px] p-4 text-left", focusRing)}
              >
                <span className="text-xs font-medium text-muted-foreground">Kilometraje</span>
                <span className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-[2.125rem] leading-none font-bold tracking-tight tabular-nums">
                    {formatNumber(car.current_km ?? 0)}
                  </span>
                  <span className="text-sm font-semibold text-muted-foreground">km</span>
                </span>
                <span className="mt-auto flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary">
                  <Gauge aria-hidden="true" className="size-4" /> Actualizar
                </span>
              </button>
              <button
                type="button"
                onClick={() => setChild("basics")}
                className={cn("tile-3d flex flex-col items-start rounded-[24px] p-4 text-left", focusRing)}
              >
                <span className="text-xs font-medium text-muted-foreground">Año</span>
                <span className="mt-1 text-[2.125rem] leading-none font-bold tracking-tight tabular-nums">
                  {car.year || "—"}
                </span>
                {age && <span className="mt-auto pt-4 text-sm font-medium text-muted-foreground">{age}</span>}
              </button>
            </motion.div>

            <motion.div {...enter(2)}>
              <Section title="Identificación" onEdit={() => editDetails(IDENTIFICATION)}>
                {car.vin ? (
                  <div className="tile-3d rounded-[24px] p-4 pl-5">
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="text-xs font-medium text-muted-foreground">Número de chasis</h4>
                      <CopyButton value={car.vin} label="número de chasis" variant="pill" />
                    </div>
                    {/* Read as one number; the gaps between its blocks are only visual. */}
                    <p className="mt-2 font-mono text-[clamp(1.0625rem,5.1vw,1.375rem)] leading-snug font-semibold tracking-tight break-all">
                      {vinBlocks(car.vin).map((block, i) => (
                        <span key={i} className={cn(i > 0 && "ml-[0.45em]")}>
                          {block}
                        </span>
                      ))}
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => editDetails(IDENTIFICATION, "vin")}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[24px] border-2 border-dashed border-primary/25 bg-white/50 p-4 text-left transition-colors hover:bg-white/80",
                      focusRing
                    )}
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Plus aria-hidden="true" className="size-5" />
                    </span>
                    <span>
                      <span className="block font-semibold">Agregar número de chasis</span>
                      <span className="block text-sm text-muted-foreground">Está en la cédula</span>
                    </span>
                  </button>
                )}
              </Section>
            </motion.div>

            <motion.div {...enter(3)}>
              <Section title="Vehículo" onEdit={() => setChild("basics")}>
                <dl className="tile-3d grid grid-cols-2 gap-x-4 gap-y-5 rounded-[24px] p-5">
                  <Datum label="Marca">{car.brand || "—"}</Datum>
                  <Datum label="Modelo">{car.model || "—"}</Datum>
                  <Datum label={detailDef("trim").label}>
                    {car.trim || (
                      <button
                        type="button"
                        onClick={() => editDetails(["trim"], "trim")}
                        aria-label="Agregar versión"
                        // Larger hit area than the text, without moving the grid.
                        className={cn("-m-2 inline-flex items-center gap-1 rounded-full p-2 text-primary", focusRing)}
                      >
                        <Plus aria-hidden="true" className="size-4" /> Agregar
                      </button>
                    )}
                  </Datum>
                  <Datum label="Tipo">{typeInfo.label}</Datum>
                </dl>
              </Section>
            </motion.div>

            <motion.div {...enter(4)}>
              <Section title="Apariencia" onEdit={() => setChild("look")}>
                <dl className="tile-3d grid grid-cols-2 gap-x-4 gap-y-5 rounded-[24px] p-5">
                  <Datum label="Modelo 3D">{bodyType.label}</Datum>
                  <Datum label="Color">
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-4 shrink-0 rounded-full border border-black/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.5)]"
                        style={{ backgroundColor: color.hex }}
                      />
                      {color.label}
                    </span>
                  </Datum>
                </dl>
              </Section>
            </motion.div>
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      <VehicleDetailsDrawer
        open={details.open}
        onOpenChange={(next) => setDetails((d) => ({ ...d, open: next }))}
        car={car}
        fields={details.fields.map(detailDef)}
        title={details.fields.length > 1 ? "Identificación" : detailDef(details.fields[0]).label}
        startEditing
        focusField={details.focus}
      />
      <ShareVehicleDrawer {...childProps("share")} />
      <KmDrawer {...childProps("km")} />
      <VehicleBasicsDrawer {...childProps("basics")} />
      <VehicleLookDrawer {...childProps("look")} />
      <DeleteCarDialog {...childProps("delete")} onDeleted={close} />
    </>
  );
}

function Section({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between pl-1">
        <h3 className="text-lg font-bold">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Editar ${title.toLowerCase()}`}
          className={cn(
            "-mr-1 inline-flex h-11 items-center rounded-full px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/10",
            focusRing
          )}
        >
          Editar
        </button>
      </div>
      {children}
    </section>
  );
}

function Datum({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-semibold break-words">{children}</dd>
    </div>
  );
}
