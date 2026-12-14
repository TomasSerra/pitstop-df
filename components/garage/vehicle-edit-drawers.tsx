"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Gauge } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BodyTypePicker, ChassisColorPicker, VehicleTypePicker } from "@/components/garage/vehicle-fields";
import { getCarBodyType, type CarBodyType } from "@/lib/car-body-types";
import { toInt, validateCarBasics } from "@/lib/car-input";
import { CHASSIS_COLORS, getChassisColor, type ChassisColor } from "@/lib/chassis-colors";
import { useCarMutations, type CarInput } from "@/lib/hooks/use-car-mutations";
import { useDocuments } from "@/lib/hooks/use-documents";
import { useGarage } from "@/lib/hooks/use-garage";
import type { Car } from "@/lib/types";
import { formatKm } from "@/lib/utils/format";
import {
  getVehicleType,
  vehicleName,
  vehicleTypeOf,
  type VehicleTypeId,
} from "@/lib/vehicle-types";
import { detailDef, detailPlaceholder } from "@/lib/vehicle-details";
import { itemsHiddenBySwitch, type HiddenItems } from "@/lib/vehicle-switch";

type BasicsUpdates = Pick<CarInput, "vehicle_type" | "brand" | "model" | "trim" | "year">;

interface VehicleDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
}

/** What the vehicle is: type, brand, model, trim and year. */
export function VehicleBasicsDrawer({ open, onOpenChange, car }: VehicleDrawerProps) {
  const { updateCar, isSaving } = useCarMutations();
  const [vehicleType, setVehicleType] = useState(() => vehicleTypeOf(car));
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [trim, setTrim] = useState("");
  const [year, setYear] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingSwitch, setPendingSwitch] = useState<{ updates: BasicsUpdates; hidden: HiddenItems } | null>(null);
  // Only a change of type needs to check which registered items it hides.
  const changingType = open && vehicleType !== vehicleTypeOf(car);
  const garage = useGarage(car, undefined, changingType);
  const records = useDocuments(car, undefined, changingType);

  useEffect(() => {
    if (!open) return;
    setVehicleType(vehicleTypeOf(car));
    setBrand(car.brand ?? "");
    setModel(car.model ?? "");
    setTrim(car.trim ?? "");
    setYear(car.year ? String(car.year) : "");
    setError(null);
    setPendingSwitch(null);
    // Only when it opens: a background refetch must not discard what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const save = async (updates: BasicsUpdates) => {
    try {
      await updateCar({ carId: car.id, updates });
      toast.success("Datos guardados");
      setPendingSwitch(null);
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      setPendingSwitch(null);
      setError("No se pudo guardar. Intentá de nuevo.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const basicsError = validateCarBasics({ brand, model, year });
    if (basicsError) {
      setError(basicsError);
      return;
    }
    // `body_type` stays: one of another type falls back to the new type's first 3D model,
    // and comes back if the type is changed back.
    const updates: BasicsUpdates = {
      vehicle_type: vehicleType,
      brand: brand.trim(),
      model: model.trim(),
      trim: trim.trim() || null,
      year: toInt(year)!,
    };
    if (changingType && (garage.isLoading || records.isLoading)) {
      setError("Estamos revisando los datos del vehículo. Volvé a intentar en un momento.");
      return;
    }
    if (changingType && (garage.error || records.error)) {
      setError("No se pudo revisar qué datos oculta el cambio de tipo.");
      return;
    }
    // Changing the type hides the registered items the new type doesn't have: confirm first.
    const hidden = itemsHiddenBySwitch(garage.components, garage.services, records.documents, vehicleTypeOf(car), vehicleType);
    if (hidden.components.length || hidden.documents.length) {
      setPendingSwitch({ updates, hidden });
      return;
    }
    await save(updates);
  };

  return (
    <>
      <EditDrawer open={open} onOpenChange={onOpenChange} title="Vehículo" formId="vehicle-basics-form" saving={isSaving}>
        <form id="vehicle-basics-form" onSubmit={handleSubmit} noValidate className="space-y-4">
          <VehicleTypePicker value={vehicleType} onChange={setVehicleType} />
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="car-brand">Marca</Label>
              <Input
                id="car-brand"
                autoComplete="off"
                placeholder={vehicleType === "motorcycle" ? "Honda" : "Toyota"}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="car-model">Modelo</Label>
              <Input
                id="car-model"
                autoComplete="off"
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
              autoComplete="off"
              maxLength={60}
              placeholder={detailPlaceholder(detailDef("trim"), vehicleType)}
              value={trim}
              onChange={(e) => setTrim(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="car-year">Año</Label>
            <Input id="car-year" inputMode="numeric" placeholder="2020" value={year} onChange={(e) => setYear(e.target.value)} />
          </div>
          <FormError>{error}</FormError>
        </form>
      </EditDrawer>

      {pendingSwitch && (
        <SwitchTypeDialog
          from={vehicleTypeOf(car)}
          to={pendingSwitch.updates.vehicle_type}
          hidden={pendingSwitch.hidden}
          saving={isSaving}
          onCancel={() => setPendingSwitch(null)}
          onConfirm={() => save(pendingSwitch.updates)}
        />
      )}
    </>
  );
}

/** How the vehicle looks in the app: 3D model and chassis color. */
export function VehicleLookDrawer({ open, onOpenChange, car }: VehicleDrawerProps) {
  const { updateCar, isSaving } = useCarMutations();
  const type = vehicleTypeOf(car);
  const [chassisColor, setChassisColor] = useState<ChassisColor>(CHASSIS_COLORS[0].id);
  const [bodyType, setBodyType] = useState<CarBodyType>(getCarBodyType(null).id);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setChassisColor(getChassisColor(car.chassis_color).id);
    setBodyType(getCarBodyType(car.body_type, type).id);
    setError(null);
    // Only when it opens: a background refetch must not discard what is being chosen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    try {
      await updateCar({ carId: car.id, updates: { chassis_color: chassisColor, body_type: bodyType } });
      toast.success("Datos guardados");
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      setError("No se pudo guardar. Intentá de nuevo.");
    }
  };

  return (
    <EditDrawer open={open} onOpenChange={onOpenChange} title="Apariencia" formId="vehicle-look-form" saving={isSaving}>
      <form id="vehicle-look-form" onSubmit={handleSubmit} className="space-y-5">
        <BodyTypePicker vehicleType={type} value={bodyType} color={chassisColor} onChange={setBodyType} />
        <ChassisColorPicker value={chassisColor} onChange={setChassisColor} />
        <FormError>{error}</FormError>
      </form>
    </EditDrawer>
  );
}

/** Short sheet that holds one form of the vehicle. */
function EditDrawer({
  open,
  onOpenChange,
  title,
  formId,
  saving,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  formId: string;
  saving: boolean;
  children: ReactNode;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent aria-describedby={undefined}>
        <DrawerHeader className="text-left">
          <DrawerTitle className="text-xl font-bold">{title}</DrawerTitle>
        </DrawerHeader>
        <DrawerBody>{children}</DrawerBody>
        <DrawerFooter>
          <DrawerCancel />
          <Button type="submit" form={formId} size="lg" disabled={saving}>
            {saving ? "Guardando…" : "Guardar"}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

function FormError({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm font-medium text-destructive">
      {children}
    </p>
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
          <AlertDialogTitle>¿Eliminar {vehicleName(car)}?</AlertDialogTitle>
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
export function KmDrawer({ open, onOpenChange, car }: VehicleDrawerProps) {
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
