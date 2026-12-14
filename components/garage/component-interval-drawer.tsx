"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useGarageMutations, type GaragePart } from "@/lib/hooks/use-garage";
import type { Car, ChangeIntervalUnit } from "@/lib/types";
import { CHANGE_INTERVAL_LABELS } from "@/lib/utils/change-interval";

interface FormState {
  interval_km: string;
  interval_amount: string;
  interval_unit: ChangeIntervalUnit;
  next_due_km: string;
  next_due_date: string;
}

const toInt = (v: string) => {
  const n = parseInt(v.replace(/\D/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const intervalUnits: ChangeIntervalUnit[] = ["day", "week", "month", "year"];

/** How often a part is changed and, while it has no history, when its next change is due. */
export function ComponentIntervalDrawer({
  open,
  onOpenChange,
  car,
  component,
  hasHistory,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  component: GaragePart;
  hasHistory: boolean;
}) {
  const { savePart, isSaving } = useGarageMutations(car);
  const [form, setForm] = useState<FormState>(() => initial());
  const [error, setError] = useState<string | null>(null);

  function initial(): FormState {
    return {
      interval_km: component.interval_km?.toString() ?? "",
      interval_amount: (component.interval_time?.amount ?? component.interval_days)?.toString() ?? "",
      interval_unit: component.interval_time?.unit ?? "day",
      next_due_km: component.next_due_km?.toString() ?? "",
      next_due_date: component.next_due_date ?? "",
    };
  }

  useEffect(() => {
    if (open) {
      setForm(initial());
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, component.id]);

  const setField = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = form.interval_amount.trim();
    const amount = Number(value);
    if (value && (!/^\d+$/.test(value) || !Number.isSafeInteger(amount) || amount <= 0)) {
      return setError("Ingresá una cantidad entera mayor que cero para el intervalo de tiempo.");
    }
    try {
      await savePart(component, {
        interval_km: toInt(form.interval_km),
        interval_days: form.interval_unit === "day" ? amount || null : null,
        interval_time: amount && form.interval_unit !== "day" ? { amount, unit: form.interval_unit } : null,
        // Without history the next change is set by hand (planning).
        ...(!hasHistory
          ? { next_due_km: toInt(form.next_due_km), next_due_date: form.next_due_date || null }
          : {}),
      });
      toast.success("Intervalo actualizado");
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
            <DrawerTitle>Editar intervalo</DrawerTitle>
            <DrawerDescription>{component.name}</DrawerDescription>
          </DrawerHeader>
          <DrawerBody>
            <form id="component-interval-form" onSubmit={handleSubmit} className="space-y-5">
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
            {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
            </form>
          </DrawerBody>
          <DrawerFooter>
            <DrawerCancel />
            <Button type="submit" form="component-interval-form" size="lg" disabled={isSaving}>
              {isSaving ? "Guardando…" : "Guardar"}
            </Button>
          </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
