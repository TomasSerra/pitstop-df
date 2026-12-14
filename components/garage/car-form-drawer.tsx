"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Gauge, MoreHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Drawer,
  DrawerBody,
  DrawerCancel,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BodyTypePicker, ChassisColorPicker, VehicleTypePicker } from "@/components/garage/vehicle-fields";
import { getCarBodyType, type CarBodyType } from "@/lib/car-body-types";
import { defaultVehicleName, toInt, validateCarBasics } from "@/lib/car-input";
import { CHASSIS_COLORS, getChassisColor, type ChassisColor } from "@/lib/chassis-colors";
import { useCarMutations, type CarInput } from "@/lib/hooks/use-car-mutations";
import { useDocuments } from "@/lib/hooks/use-documents";
import { useGarage } from "@/lib/hooks/use-garage";
import type { Car } from "@/lib/types";
import { formatKm } from "@/lib/utils/format";
import {
  DEFAULT_VEHICLE_TYPE,
  getVehicleType,
  vehicleTypeOf,
  type VehicleTypeId,
} from "@/lib/vehicle-types";
import { detailDef, detailPlaceholder } from "@/lib/vehicle-details";
import { itemsHiddenBySwitch, type HiddenItems } from "@/lib/vehicle-switch";

/**
 * Edit (and delete) a vehicle. New vehicles are added with the step-by-step
 * VehicleStepperDialog (components/garage/vehicle-stepper.tsx).
 */
export function CarFormDrawer({
  open,
  onOpenChange,
  car,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  onDeleted?: () => void;
}) {
  const { updateCar, isSaving } = useCarMutations();
  // Registered items of the vehicle, to warn about the ones a type change hides.
  const { components, services } = useGarage(car);
  const { documents } = useDocuments(car);
  const [vehicleType, setVehicleType] = useState<VehicleTypeId>(DEFAULT_VEHICLE_TYPE);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [trim, setTrim] = useState("");
  const [year, setYear] = useState("");
  const [km, setKm] = useState("");
  const [chassisColor, setChassisColor] = useState<ChassisColor>(CHASSIS_COLORS[0].id);
  const [bodyType, setBodyType] = useState<CarBodyType>(getCarBodyType(null).id);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingSwitch, setPendingSwitch] = useState<{ input: CarInput; hidden: HiddenItems } | null>(null);
  const typeInfo = getVehicleType(vehicleType);

  useEffect(() => {
    if (!open) return;
    const type = vehicleTypeOf(car);
    setVehicleType(type);
    setName(car.name ?? "");
    setBrand(car.brand ?? "");
    setModel(car.model ?? "");
    setTrim(car.trim ?? "");
    setYear(car.year ? String(car.year) : "");
    setKm(String(car.current_km ?? 0));
    setChassisColor(getChassisColor(car.chassis_color).id);
    setBodyType(getCarBodyType(car.body_type, type).id);
    setError(null);
    setPendingSwitch(null);
  }, [open, car]);

  const pickType = (type: VehicleTypeId) => {
    setVehicleType(type);
    setBodyType(getCarBodyType(bodyType, type).id);
  };

  const save = async (input: CarInput) => {
    try {
      await updateCar({ carId: car.id, updates: input });
      toast.success(input.vehicle_type === "motorcycle" ? "Moto actualizada" : "Auto actualizado");
      setPendingSwitch(null);
      onOpenChange(false);
    } catch (err) {
      setPendingSwitch(null);
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const basicsError = validateCarBasics({ brand, model, year });
    if (basicsError) {
      setError(basicsError);
      return;
    }
    const k = toInt(km);
    if (k === null) {
      setError("Ingresá el kilometraje actual.");
      return;
    }
    const input: CarInput = {
      vehicle_type: vehicleType,
      name: name.trim() || defaultVehicleName(brand, model, vehicleType),
      brand: brand.trim(),
      model: model.trim(),
      trim: trim.trim() || null,
      year: toInt(year)!,
      current_km: k,
      chassis_color: chassisColor,
      body_type: getCarBodyType(bodyType, vehicleType).id,
    };
    // Changing the type hides the registered items the new type doesn't have: confirm first.
    const hidden = itemsHiddenBySwitch(components, services, documents, vehicleTypeOf(car), vehicleType);
    if (hidden.components.length || hidden.documents.length) {
      setPendingSwitch({ input, hidden });
      return;
    }
    await save(input);
  };

  return (
    <>
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader className="relative pr-16 text-left lg:pr-28">
            <DrawerTitle>Editar {typeInfo.noun}</DrawerTitle>
            <DrawerDescription>Actualizá los datos de tu {typeInfo.noun}.</DrawerDescription>
            <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Más opciones"
                    className="absolute top-2 right-4 text-muted-foreground lg:top-3 lg:right-16 lg:size-9 lg:bg-muted/70"
                  >
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  onCloseAutoFocus={(event) => {
                    if (confirmDelete) event.preventDefault();
                  }}
                >
                  <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                    <Trash2 /> Eliminar {typeInfo.noun}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
          </DrawerHeader>
          <DrawerBody>
            <form id="car-form" onSubmit={handleSubmit} className="space-y-4">
              <VehicleTypePicker value={vehicleType} onChange={pickType} />
              <div className="grid gap-2">
                <Label htmlFor="car-name">Nombre</Label>
                <Input
                  id="car-name"
                  placeholder={defaultVehicleName(brand, model, vehicleType)}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="car-brand">Marca</Label>
                  <Input
                    id="car-brand"
                    placeholder={vehicleType === "motorcycle" ? "Honda" : "Toyota"}
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="car-model">Modelo</Label>
                  <Input
                    id="car-model"
                    placeholder={vehicleType === "motorcycle" ? "CB 300F Twister" : "Corolla"}
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="car-trim">
                  Versión <span className="font-normal text-muted-foreground">(opcional)</span>
                </Label>
                <Input
                  id="car-trim"
                  placeholder={detailPlaceholder(detailDef("trim"), vehicleType)}
                  value={trim}
                  onChange={(e) => setTrim(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="car-year">Año</Label>
                  <Input id="car-year" inputMode="numeric" placeholder="2020" value={year} onChange={(e) => setYear(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="car-km">Kilometraje</Label>
                  <Input id="car-km" inputMode="numeric" placeholder="50000" value={km} onChange={(e) => setKm(e.target.value)} />
                </div>
              </div>
              <BodyTypePicker
                vehicleType={vehicleType}
                value={bodyType}
                color={chassisColor}
                onChange={setBodyType}
              />
              <ChassisColorPicker value={chassisColor} onChange={setChassisColor} />
              {error && <p className="text-sm font-medium text-destructive">{error}</p>}
            </form>
          </DrawerBody>
          <DrawerFooter>
            <DrawerCancel />
            <Button type="submit" form="car-form" size="lg" disabled={isSaving} className="lg:order-last">
              {isSaving ? "Guardando…" : "Guardar cambios"}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {pendingSwitch && (
        <SwitchTypeDialog
          from={vehicleTypeOf(car)}
          to={pendingSwitch.input.vehicle_type}
          hidden={pendingSwitch.hidden}
          saving={isSaving}
          onCancel={() => setPendingSwitch(null)}
          onConfirm={() => save(pendingSwitch.input)}
        />
      )}

      <DeleteCarDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        car={car}
        onDeleted={() => {
          onOpenChange(false);
          onDeleted?.();
        }}
      />
    </>
  );
}

/**
 * Warning before changing a vehicle's type: lists the registered items the new
 * type doesn't have. They are hidden, not deleted, and come back if the type
 * is changed back.
 */
function SwitchTypeDialog({
  from,
  to,
  hidden,
  saving,
  onCancel,
  onConfirm,
}: {
  from: VehicleTypeId;
  to: VehicleTypeId;
  hidden: HiddenItems;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const fromInfo = getVehicleType(from);
  const toInfo = getVehicleType(to);
  const bySection = new Map<string, HiddenItems["components"]>();
  for (const c of hidden.components) bySection.set(c.sectionLabel, [...(bySection.get(c.sectionLabel) ?? []), c]);

  return (
    <AlertDialog open onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancelRef.current?.focus({ preventScroll: true });
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>¿Cambiar a {toInfo.noun}?</AlertDialogTitle>
          <AlertDialogDescription>
            Estos ítems registrados no existen en {toInfo.article === "el" ? "un" : "una"} {toInfo.noun} y se van a dejar de
            mostrar. Quedan guardados: si volvés a {fromInfo.noun}, aparecen de nuevo.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="-mx-1 max-h-[45dvh] space-y-3 overflow-y-auto px-1 text-sm">
          {[...bySection].map(([section, items]) => (
            <div key={section}>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{section}</p>
              <ul className="space-y-1">
                {items.map((c) => (
                  <li key={c.id} className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-medium">{c.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {c.serviceCount
                        ? `${c.serviceCount} ${c.serviceCount === 1 ? "cambio" : "cambios"}`
                        : "Sin cambios"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {hidden.documents.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Documentación</p>
              <ul className="space-y-1">
                {hidden.documents.map((d) => (
                  <li key={d.id} className="truncate font-medium">
                    {d.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            disabled={saving}
          >
            {saving ? "Guardando…" : `Cambiar a ${toInfo.noun}`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Confirmation before removing a vehicle and everything under it. */
export function DeleteCarDialog({
  open,
  onOpenChange,
  car,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  onDeleted?: () => void;
}) {
  const { deleteCar, isDeleting } = useCarMutations();
  const typeInfo = getVehicleType(vehicleTypeOf(car));
  const cancelRef = useRef<HTMLButtonElement>(null);

  const handleDelete = async () => {
    try {
      await deleteCar(car.id);
      toast.success(typeInfo.id === "motorcycle" ? "Moto eliminada" : "Auto eliminado");
      onOpenChange(false);
      onDeleted?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `No se pudo eliminar ${typeInfo.article} ${typeInfo.noun}.`);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancelRef.current?.focus({ preventScroll: true });
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar {car.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Se borran {typeInfo.article} {typeInfo.noun}, sus componentes, su historial y su wishlist. No se puede
            deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              handleDelete();
            }}
            disabled={isDeleting}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {isDeleting ? "Eliminando…" : "Eliminar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Quick "Actualizar km" sheet: everything else depends on the current km. */
export function KmDrawer({
  open,
  onOpenChange,
  car,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
}) {
  const { updateCar, isSaving } = useCarMutations();
  const [km, setKm] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setKm(String(car.current_km ?? 0));
      setError(null);
    }
  }, [open, car.current_km]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const k = toInt(km);
    if (k === null) {
      setError("Ingresá un kilometraje válido.");
      return;
    }
    try {
      await updateCar({ carId: car.id, updates: { current_km: k } });
      toast.success(`Kilometraje actualizado a ${formatKm(k)}`);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    }
  };

  const lower = toInt(km) !== null && (toInt(km) as number) < (car.current_km ?? 0);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Actualizar kilometraje</DrawerTitle>
          <DrawerDescription>Último registro: {formatKm(car.current_km ?? 0)}</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <form id="km-form" onSubmit={handleSubmit} className="space-y-3">
            <div className="relative">
              <Gauge className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-primary" />
              <Input
                autoFocus
                inputMode="numeric"
                aria-label="Kilometraje actual"
                className="h-16 pl-12 text-2xl font-bold tabular-nums"
                value={km}
                onChange={(e) => setKm(e.target.value)}
              />
            </div>
            {lower && !error && (
              <p className="text-sm text-muted-foreground">
                Es menor al último registro. Guardalo solo si estás corrigiendo un error.
              </p>
            )}
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
          </form>
        </DrawerBody>
        <DrawerFooter>
          <DrawerCancel />
          <Button type="submit" form="km-form" size="lg" disabled={isSaving}>
            {isSaving ? "Guardando…" : "Guardar"}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
