"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus } from "lucide-react";
import { CopyButton } from "@/components/garage/copy-button";
import { Button } from "@/components/ui/button";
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
import { useCarMutations } from "@/lib/hooks/use-car-mutations";
import type { Car } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  detailOptions,
  detailPlaceholder,
  detailToText,
  formatDetail,
  parseDetail,
  type VehicleDetailDef,
  type VehicleDetailId,
  type VehicleDetails,
} from "@/lib/vehicle-details";
import { vehicleTypeOf } from "@/lib/vehicle-types";

const FORM_ID = "vehicle-details-form";

type Draft = Partial<Record<VehicleDetailId, string>>;

/**
 * Short sheet with a few optional fields of the vehicle (see lib/vehicle-details.ts).
 * It shows them to read and copy, and turns into their form with "Editar". With
 * `startEditing`, or when nothing is loaded yet, it opens on the form.
 */
export function VehicleDetailsDrawer({
  open,
  onOpenChange,
  car,
  fields,
  title,
  description,
  startEditing = false,
  focusField,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  fields: VehicleDetailDef[];
  title: string;
  description?: string;
  startEditing?: boolean;
  /** Field focused when it opens on the form. */
  focusField?: VehicleDetailId;
}) {
  const { updateCar, isSaving } = useCarMutations();
  const [editing, setEditing] = useState(startEditing);
  const [draft, setDraft] = useState<Draft>({});
  const [error, setError] = useState<{ field?: VehicleDetailId; message: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const edit = (field?: VehicleDetailId) => {
    setDraft(Object.fromEntries(fields.map((def) => [def.id, detailToText(def, car)])));
    setError(null);
    setEditing(true);
    // Once the form is rendered. A chip group focuses its first option.
    if (field) {
      requestAnimationFrame(() =>
        formRef.current
          ?.querySelector<HTMLElement>(`[data-field="${field}"] :is(input, button)`)
          ?.focus({ preventScroll: true })
      );
    }
  };

  useEffect(() => {
    if (!open) return;
    const empty = fields.every((def) => !formatDetail(def, car));
    if (startEditing || empty) edit(focusField);
    else setEditing(false);
    // Only when it opens: a background refetch must not discard what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const setField = (id: VehicleDetailId, value: string) => {
    setDraft((d) => ({ ...d, [id]: value }));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    // Only what changed is written, so another open device doesn't lose its edits.
    const updates: Partial<Record<VehicleDetailId, string | number | null>> = {};
    for (const def of fields) {
      try {
        const value = parseDetail(def, draft[def.id] ?? "");
        if (value !== (car[def.id] ?? null)) updates[def.id] = value;
      } catch (err) {
        setError({ field: def.id, message: err instanceof Error ? err.message : "Revisá este campo." });
        formRef.current?.querySelector<HTMLElement>(`[data-field="${def.id}"] input`)?.focus();
        return;
      }
    }
    if (Object.keys(updates).length) {
      try {
        await updateCar({ carId: car.id, updates: updates as Partial<VehicleDetails> });
        toast.success("Datos guardados");
      } catch (err) {
        console.error(err);
        setError({ message: "No se pudo guardar. Intentá de nuevo." });
        return;
      }
    }
    onOpenChange(false);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent {...(description ? {} : { "aria-describedby": undefined })}>
        <DrawerHeader className="text-left">
          <DrawerTitle className="text-xl font-bold">{title}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
        </DrawerHeader>
        <DrawerBody>
          {editing ? (
            <form ref={formRef} id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-5">
              {fields.map((def) => (
                <DetailField
                  key={def.id}
                  def={def}
                  car={car}
                  value={draft[def.id] ?? ""}
                  onChange={(value) => setField(def.id, value)}
                  error={error?.field === def.id ? error.message : null}
                />
              ))}
              {error && !error.field && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {error.message}
                </p>
              )}
            </form>
          ) : (
            <dl className="tile-3d divide-y divide-border/60 overflow-hidden rounded-[24px]">
              {fields.map((def) => {
                const text = formatDetail(def, car);
                return (
                  <div key={def.id} className="flex min-h-16 items-center gap-3 py-2.5 pr-3 pl-5">
                    <div className="min-w-0 flex-1">
                      <dt className="text-xs font-medium text-muted-foreground">{def.label}</dt>
                      <dd
                        className={cn(
                          "mt-0.5 font-semibold break-words",
                          def.kind === "code" && "font-mono tracking-tight break-all",
                          !text && "font-normal text-muted-foreground/70"
                        )}
                      >
                        {text ?? "Sin cargar"}
                      </dd>
                    </div>
                    {text
                      ? def.copyable && <CopyButton value={String(car[def.id])} label={def.label.toLowerCase()} />
                      : (
                        <button
                          type="button"
                          onClick={() => edit(def.id)}
                          aria-label={`Agregar ${def.label.toLowerCase()}`}
                          className="flex size-11 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <Plus aria-hidden="true" className="size-5" />
                        </button>
                      )}
                  </div>
                );
              })}
            </dl>
          )}
        </DrawerBody>
        <DrawerFooter>
          <DrawerCancel>{editing ? "Cancelar" : "Cerrar"}</DrawerCancel>
          {editing ? (
            <Button key="save" type="submit" form={FORM_ID} size="lg" disabled={isSaving}>
              {isSaving ? "Guardando…" : "Guardar"}
            </Button>
          ) : (
            <Button key="edit" type="button" size="lg" onClick={() => edit()}>
              <Pencil /> Editar datos
            </Button>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

function DetailField({
  def,
  car,
  value,
  onChange,
  error,
}: {
  def: VehicleDetailDef;
  car: Car;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
}) {
  const type = vehicleTypeOf(car);
  const id = `detail-${def.id}`;

  if (def.kind === "select") {
    return (
      <div data-field={def.id} role="group" aria-labelledby={`${id}-label`} className="grid gap-2">
        <span id={`${id}-label`} className="text-sm leading-none font-medium">
          {def.label}
        </span>
        <div className="flex flex-wrap gap-2">
          {detailOptions(def, type, car[def.id] as string | null | undefined).map((option) => {
            const selected = value === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                // Tapping the chosen one clears it: every field is optional.
                onClick={() => onChange(selected ? "" : option.id)}
                className={cn(
                  "h-11 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  selected
                    ? "border-primary bg-primary text-white shadow-[0_6px_14px_-6px_rgba(224,22,43,0.6)]"
                    : "border-input bg-white/70 text-foreground hover:bg-white"
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const describedBy = [error && `${id}-error`, def.hint && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <div data-field={def.id} className="grid gap-2">
      <Label htmlFor={id}>{def.label}</Label>
      <div className="relative">
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={detailPlaceholder(def, type)}
          // Not "numeric": the displacement can be typed in liters (1.8).
          inputMode={def.kind === "number" ? "decimal" : undefined}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize={def.kind === "code" ? "characters" : "sentences"}
          spellCheck={false}
          maxLength={def.id === "plate" ? 12 : 60}
          aria-invalid={!!error}
          aria-describedby={describedBy || undefined}
          className={cn(
            def.unit && "pr-12",
            def.kind === "code" && "font-mono uppercase placeholder:normal-case md:text-base"
          )}
        />
        {def.unit && (
          <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-muted-foreground">
            {def.unit}
          </span>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {def.hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {def.hint}
        </p>
      )}
    </div>
  );
}
