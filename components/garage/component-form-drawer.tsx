"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import {
  Drawer,
  DrawerBody,
  DrawerCancel,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SectionId } from "@/lib/sections";
import { ofTheVehicle, sectionsOf, vehicleTypeOf, type VehicleTypeId } from "@/lib/vehicle-types";
import type { Car, CarComponent, ChangeIntervalUnit, SpecProperty } from "@/lib/types";
import { useGarageMutations } from "@/lib/hooks/use-garage";
import { PartIcon } from "@/lib/part-icons";
import { cn } from "@/lib/utils";
import { CHANGE_INTERVAL_LABELS } from "@/lib/utils/change-interval";

interface FormState {
  name: string;
  section: SectionId | null;
  brand: string;
  model: string;
  interval_km: string;
  interval_amount: string;
  interval_unit: ChangeIntervalUnit;
  next_due_km: string;
  next_due_date: string;
  specs: SpecProperty[];
}

const toInt = (v: string) => {
  const n = parseInt(v.replace(/\D/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const intervalUnits: ChangeIntervalUnit[] = ["day", "week", "month", "year"];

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

/** Create or edit a component (name, section, part model, intervals, specs). */
export function ComponentFormDrawer({
  open,
  onOpenChange,
  car,
  component,
  defaultSection,
  hasHistory,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  /** `virtual` = catalog part without a document yet (saving creates it). */
  component?: (CarComponent & { virtual?: boolean }) | null;
  defaultSection?: SectionId | null;
  hasHistory?: boolean;
  onCreated?: (id: string) => void;
}) {
  const { addComponent, updateComponent, isSaving } = useGarageMutations(car);
  const [form, setForm] = useState<FormState>(() => initial());
  const [error, setError] = useState<string | null>(null);
  const isCatalog = !!component?.catalog_id;

  function initial(): FormState {
    return {
      name: component?.name ?? "",
      section: component?.section ?? defaultSection ?? null,
      brand: component?.brand ?? "",
      model: component?.model ?? "",
      interval_km: component?.interval_km?.toString() ?? "",
      interval_amount: (component?.interval_time?.amount ?? component?.interval_days)?.toString() ?? "",
      interval_unit: component?.interval_time?.unit ?? "day",
      next_due_km: component?.next_due_km?.toString() ?? "",
      next_due_date: component?.next_due_date ?? "",
      specs: component?.specs?.length ? component.specs : [],
    };
  }

  useEffect(() => {
    if (open) {
      setForm(initial());
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, component?.id]);

  const setField = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const setSpec = (i: number, field: keyof SpecProperty, value: string) =>
    setForm((f) => ({ ...f, specs: f.specs.map((s, idx) => (idx === i ? { ...s, [field]: value } : s)) }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setError("Poné un nombre (ej: Bujías).");
    if (!form.section) return setError(`Elegí en qué parte ${ofTheVehicle(vehicleTypeOf(car))} está.`);
    const value = form.interval_amount.trim();
    const amount = Number(value);
    if (value && (!/^\d+$/.test(value) || !Number.isSafeInteger(amount) || amount <= 0)) {
      return setError("Ingresá una cantidad entera mayor que cero para el intervalo de tiempo.");
    }
    const data = {
      name: form.name.trim(),
      section: form.section,
      brand: form.brand.trim() || null,
      model: form.model.trim() || null,
      interval_km: toInt(form.interval_km),
      interval_days: form.interval_unit === "day" ? amount || null : null,
      interval_time: amount && form.interval_unit !== "day" ? { amount, unit: form.interval_unit } : null,
      specs: form.specs
        .map((s) => ({ key: s.key.trim(), value: s.value.trim() }))
        .filter((s) => s.key && s.value),
      // Without history the next change is set by hand (planning).
      ...(!hasHistory
        ? { next_due_km: toInt(form.next_due_km), next_due_date: form.next_due_date || null }
        : {}),
    };
    try {
      if (component?.virtual) {
        await addComponent(
          {
            ...data,
            icon: component.icon,
            catalog_id: component.catalog_id ?? null,
            last_service_date: null,
            last_service_km: null,
            next_due_km: data.next_due_km ?? null,
            next_due_date: data.next_due_date ?? null,
          },
          component.id
        );
        toast.success(`${data.name} actualizado`);
      } else if (component) {
        // Persist the catalog link (and its canonical name) for matched legacy components.
        await updateComponent(component.id, isCatalog ? { ...data, catalog_id: component.catalog_id } : data);
        toast.success(`${data.name} actualizado`);
      } else {
        const id = await addComponent({
          ...data,
          icon: null,
          last_service_date: null,
          last_service_km: null,
          next_due_km: data.next_due_km ?? null,
          next_due_date: data.next_due_date ?? null,
        });
        toast.success(`${data.name} agregado`);
        onCreated?.(id);
      }
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      setError("No se pudo guardar. Intentá de nuevo.");
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="lg:max-w-xl">
          <DrawerHeader className="text-left">
            <DrawerTitle>
              {isCatalog ? component?.name : component ? "Editar componente" : "Nuevo componente"}
            </DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <form id="component-form" onSubmit={handleSubmit} className="space-y-5">
            {!isCatalog && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="cmp-name">Nombre</Label>
                  <Input id="cmp-name" placeholder="ej: Bujías, Filtro de aceite" value={form.name} onChange={setField("name")} />
                </div>
                <div className="grid gap-2">
                  <Label>Parte {ofTheVehicle(vehicleTypeOf(car))}</Label>
                  <SectionPicker vehicleType={vehicleTypeOf(car)} value={form.section} onChange={(section) => setForm((f) => ({ ...f, section }))} />
                </div>
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="cmp-brand">Marca</Label>
                <Input id="cmp-brand" placeholder="ej: NGK" value={form.brand} onChange={setField("brand")} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cmp-model">Modelo</Label>
                <Input id="cmp-model" placeholder="ej: IFR7G-9H" value={form.model} onChange={setField("model")} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Cambiar cada</Label>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <div className="relative">
                  <Input inputMode="numeric" placeholder="10000" value={form.interval_km} onChange={setField("interval_km")} aria-label="Intervalo en km" className="pr-10" />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">km</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-3">
                  <Input
                    inputMode="numeric"
                    value={form.interval_amount}
                    onChange={setField("interval_amount")}
                    aria-label="Cantidad del intervalo de tiempo"
                  />
                  <Select
                    value={form.interval_unit}
                    onValueChange={(unit: ChangeIntervalUnit) => setForm((f) => ({ ...f, interval_unit: unit }))}
                  >
                    <SelectTrigger aria-label="Unidad del intervalo de tiempo">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {intervalUnits.map((unit) => (
                        <SelectItem key={unit} value={unit}>{CHANGE_INTERVAL_LABELS[unit].other}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Lo que ocurra primero. Podés dejar uno vacío.</p>
            </div>
            {!hasHistory && (
              <div className="grid gap-2">
                <Label>Próximo cambio (opcional)</Label>
                <div className="grid grid-cols-2 gap-3">
                  <Input inputMode="numeric" placeholder="km" value={form.next_due_km} onChange={setField("next_due_km")} aria-label="Próximo cambio en km" />
                  <DateInput value={form.next_due_date} onChange={setField("next_due_date")} aria-label="Próximo cambio fecha" />
                </div>
              </div>
            )}
            <div className="grid gap-2">
              <Label>Especificaciones</Label>
              {form.specs.map((spec, i) => (
                <div key={i} className="flex gap-2">
                  <Input placeholder="Campo" value={spec.key} onChange={(e) => setSpec(i, "key", e.target.value)} className="flex-1" />
                  <Input placeholder="Valor" value={spec.value} onChange={(e) => setSpec(i, "value", e.target.value)} className="flex-1" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Quitar"
                    onClick={() => setForm((f) => ({ ...f, specs: f.specs.filter((_, idx) => idx !== i) }))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setForm((f) => ({ ...f, specs: [...f.specs, { key: "", value: "" }] }))}
              >
                <Plus /> Agregar dato (ej: Viscosidad, Medida)
              </Button>
            </div>
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
            </form>
          </DrawerBody>
          <DrawerFooter>
            <DrawerCancel />
            <Button type="submit" form="component-form" size="lg" disabled={isSaving}>
              {isSaving ? "Guardando…" : component ? "Guardar" : "Agregar componente"}
            </Button>
          </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
