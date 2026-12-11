"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Car as CarIcon, Gauge, MoreHorizontal, Trash2 } from "lucide-react";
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
import { Motorbike } from "@/components/icons/motorbike";
import { bodyTypesOf, getCarBodyType, type CarBodyType } from "@/lib/car-body-types";
import { CHASSIS_COLORS, getChassisColor, type ChassisColor } from "@/lib/chassis-colors";
import { useCarMutations, type CarInput } from "@/lib/hooks/use-car-mutations";
import { useDocuments } from "@/lib/hooks/use-documents";
import { useGarage } from "@/lib/hooks/use-garage";
import type { Car } from "@/lib/types";
import { formatKm } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import {
  DEFAULT_VEHICLE_TYPE,
  VEHICLE_TYPE_LIST,
  getVehicleType,
  vehicleTypeOf,
  type VehicleTypeId,
} from "@/lib/vehicle-types";
import { itemsHiddenBySwitch, type HiddenItems } from "@/lib/vehicle-switch";

function toInt(v: string): number | null {
  const n = parseInt(v.replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

/** Add a new vehicle (car, motorcycle…), or edit (and delete) an existing one. */
export function CarFormDrawer({
  open,
  onOpenChange,
  car,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car?: Car | null;
  onDone?: () => void;
}) {
  const { addCar, updateCar, isSaving } = useCarMutations();
  // Registered items of the vehicle, to warn about the ones a type change hides.
  const { components, services } = useGarage(car ?? null);
  const { documents } = useDocuments(car ?? null);
  const [vehicleType, setVehicleType] = useState<VehicleTypeId>(DEFAULT_VEHICLE_TYPE);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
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
    setName(car?.name ?? "");
    setBrand(car?.brand ?? "");
    setModel(car?.model ?? "");
    setYear(car?.year ? String(car.year) : "");
    setKm(car ? String(car.current_km ?? 0) : "");
    setChassisColor(getChassisColor(car?.chassis_color).id);
    setBodyType(getCarBodyType(car?.body_type, type).id);
    setError(null);
    setPendingSwitch(null);
  }, [open, car]);

  const pickType = (type: VehicleTypeId) => {
    setVehicleType(type);
    setBodyType(getCarBodyType(bodyType, type).id);
  };

  const save = async (input: CarInput) => {
    try {
      if (car) {
        await updateCar({ carId: car.id, updates: input });
        toast.success(input.vehicle_type === "motorcycle" ? "Moto actualizada" : "Auto actualizado");
      } else {
        await addCar(input);
        toast.success(input.vehicle_type === "motorcycle" ? "¡Moto agregada!" : "¡Auto agregado!");
      }
      setPendingSwitch(null);
      onOpenChange(false);
      onDone?.();
    } catch (err) {
      setPendingSwitch(null);
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const y = toInt(year);
    const k = toInt(km);
    const currentYear = new Date().getFullYear();
    if (!name.trim() || !brand.trim() || !model.trim()) {
      setError("Completá nombre, marca y modelo.");
      return;
    }
    if (!y || y < 1900 || y > currentYear + 1) {
      setError(`El año tiene que estar entre 1900 y ${currentYear + 1}.`);
      return;
    }
    if (k === null) {
      setError("Ingresá el kilometraje actual.");
      return;
    }
    const input: CarInput = {
      vehicle_type: vehicleType,
      name: name.trim(),
      brand: brand.trim(),
      model: model.trim(),
      year: y,
      current_km: k,
      chassis_color: chassisColor,
      body_type: getCarBodyType(bodyType, vehicleType).id,
    };
    // Changing the type hides the registered items the new type doesn't have: confirm first.
    if (car) {
      const hidden = itemsHiddenBySwitch(components, services, documents, vehicleTypeOf(car), vehicleType);
      if (hidden.components.length || hidden.documents.length) {
        setPendingSwitch({ input, hidden });
        return;
      }
    }
    await save(input);
  };

  return (
    <>
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader className={car ? "relative pr-16 text-left lg:pr-28" : undefined}>
            <DrawerTitle>{car ? `Editar ${typeInfo.noun}` : "Agregar vehículo"}</DrawerTitle>
            <DrawerDescription>
              {car ? `Actualizá los datos de tu ${typeInfo.noun}.` : "Contanos qué manejás."}
            </DrawerDescription>
            {car && (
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
            )}
          </DrawerHeader>
          <DrawerBody>
            <form id="car-form" onSubmit={handleSubmit} className="space-y-4">
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium">Tipo de vehículo</legend>
                <div className="grid grid-cols-2 gap-1 rounded-full bg-muted/70 p-1">
                  {VEHICLE_TYPE_LIST.map((type) => {
                    const Icon = type.id === "motorcycle" ? Motorbike : CarIcon;
                    return (
                      <label key={type.id} className="relative cursor-pointer">
                        <input
                          type="radio"
                          name="vehicle_type"
                          value={type.id}
                          checked={vehicleType === type.id}
                          onChange={() => pickType(type.id)}
                          className="peer sr-only"
                        />
                        <span
                          className={cn(
                            "flex h-10 items-center justify-center gap-2 rounded-full text-sm font-semibold text-muted-foreground transition-colors",
                            "peer-checked:bg-white peer-checked:text-primary peer-checked:shadow-sm",
                            "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
                          )}
                        >
                          <Icon className="size-4" />
                          {type.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <div className="grid gap-2">
                <Label htmlFor="car-name">Nombre</Label>
                <Input
                  id="car-name"
                  placeholder={`Mi ${typeInfo.noun}`}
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
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium">Modelo 3D</legend>
                <div className="grid grid-cols-2 gap-2">
                  {bodyTypesOf(vehicleType).map((type) => (
                    <label key={type.id} className="relative cursor-pointer">
                      <input
                        type="radio"
                        name="body_type"
                        value={type.id}
                        checked={bodyType === type.id}
                        onChange={() => setBodyType(type.id)}
                        className="peer sr-only"
                      />
                      <span className="flex flex-col items-center gap-1 rounded-2xl border border-input bg-white/70 px-2 pt-1 pb-2.5 text-center peer-checked:border-primary peer-checked:bg-primary/5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                        {/* eslint-disable-next-line @next/next/no-img-element -- small static thumbnail */}
                        <img
                          src={`/models/thumbs/${type.id}.webp`}
                          alt=""
                          width={240}
                          height={135}
                          className="aspect-video w-full object-contain"
                        />
                        <span className="text-sm font-medium">{type.label}</span>
                        <span className="text-xs text-muted-foreground">{type.description}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium">Color del chasis</legend>
                <div className="grid grid-cols-4 gap-2">
                  {CHASSIS_COLORS.map((color) => (
                    <label key={color.id} className="relative cursor-pointer">
                      <input
                        type="radio"
                        name="chassis_color"
                        value={color.id}
                        checked={chassisColor === color.id}
                        onChange={() => setChassisColor(color.id)}
                        className="peer sr-only"
                      />
                      <span className="flex min-h-12 flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-2xl border border-input bg-white/70 px-1 py-2 text-xs font-medium peer-checked:border-primary peer-checked:bg-primary/5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                        <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: color.hex }} />
                        {color.label}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {error && <p className="text-sm font-medium text-destructive">{error}</p>}
            </form>
          </DrawerBody>
          <DrawerFooter>
            <DrawerCancel />
            <Button type="submit" form="car-form" size="lg" disabled={isSaving} className="lg:order-last">
              {isSaving ? "Guardando…" : car ? "Guardar cambios" : `Agregar ${typeInfo.noun}`}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {car && pendingSwitch && (
        <SwitchTypeDialog
          from={vehicleTypeOf(car)}
          to={pendingSwitch.input.vehicle_type}
          hidden={pendingSwitch.hidden}
          saving={isSaving}
          onCancel={() => setPendingSwitch(null)}
          onConfirm={() => save(pendingSwitch.input)}
        />
      )}

      {car && (
        <DeleteCarDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          car={car}
          onDeleted={() => {
            onOpenChange(false);
            onDone?.();
          }}
        />
      )}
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
