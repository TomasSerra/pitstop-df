"use client";

import { useState } from "react";
import { CalendarDays, Car as CarIcon, Gauge, MoreHorizontal, Pencil, Tag, Trash2 } from "lucide-react";
import { getVehicleType, vehicleTypeOf } from "@/lib/vehicle-types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import type { Car } from "@/lib/types";
import { formatKm } from "@/lib/utils/format";
import { CarFormDrawer, DeleteCarDialog, KmDrawer } from "./car-form-drawer";

function Row({ icon: Icon, label, value }: { icon: typeof Gauge; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-4" />
      </span>
      <span className="flex-1 text-sm text-muted-foreground">{label}</span>
      <span className="truncate font-semibold tabular-nums">{value}</span>
    </div>
  );
}

/**
 * Read-only sheet with the current car's data, opened from the home banner.
 * The main action updates the km; editing and deleting live in the "⋯" menu.
 */
export function CarDetailDrawer({
  open,
  onOpenChange,
  car,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
}) {
  const [kmOpen, setKmOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Close this sheet before opening the next one so they never stack.
  const openNext = (setter: (v: boolean) => void) => {
    onOpenChange(false);
    setter(true);
  };

  return (
    <>
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader className="lg:pr-28">
            <div className="flex items-start justify-between gap-2 text-left">
              <div className="min-w-0">
                <DrawerTitle className="truncate text-2xl font-bold">{car.name}</DrawerTitle>
                <DrawerDescription className="mt-1">Datos de tu {getVehicleType(vehicleTypeOf(car)).noun}</DrawerDescription>
              </div>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Más opciones" className="-mr-2 shrink-0 lg:absolute lg:top-5 lg:right-16 lg:m-0 lg:size-9 lg:bg-muted/70 lg:text-muted-foreground lg:hover:bg-muted lg:hover:text-foreground">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => openNext(setEditOpen)}>
                    <Pencil /> Editar datos
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => openNext(setDeleteOpen)}>
                    <Trash2 /> Eliminar vehículo
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </DrawerHeader>
          <DrawerBody>
            <div className="tile-3d divide-y divide-border/60 overflow-hidden rounded-[20px]">
              <Row icon={Tag} label="Marca" value={car.brand || "—"} />
              <Row icon={CarIcon} label="Modelo" value={car.model || "—"} />
              <Row icon={CalendarDays} label="Año" value={car.year ? String(car.year) : "—"} />
              <Row icon={Gauge} label="Kilometraje" value={formatKm(car.current_km ?? 0)} />
            </div>
          </DrawerBody>
          <DrawerFooter>
            <Button size="lg" onClick={() => openNext(setKmOpen)}>
              <Gauge className="size-5" /> Actualizar kilómetros
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <KmDrawer open={kmOpen} onOpenChange={setKmOpen} car={car} />
      <CarFormDrawer open={editOpen} onOpenChange={setEditOpen} car={car} />
      <DeleteCarDialog open={deleteOpen} onOpenChange={setDeleteOpen} car={car} />
    </>
  );
}
