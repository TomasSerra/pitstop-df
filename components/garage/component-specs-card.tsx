"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StageCard } from "@/components/garage/stage-card";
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
import { useGarageMutations, type GaragePart } from "@/lib/hooks/use-garage";
import type { Car, SpecProperty } from "@/lib/types";

const SHORT_LENGTH = 12;
const FORM_ID = "component-specs-form";
const EMPTY_SPEC: SpecProperty = { key: "", value: "" };

/** A part's own data (viscosity, size…), shown over the 3D stage while the part is open. */
export function ComponentSpecsCard({ car, component }: { car: Car; component: GaragePart }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <StageCard
        values={component.specs.map((s, i) => ({
          id: `${i}-${s.key}`,
          label: s.key,
          text: s.value,
          short: s.value.length <= SHORT_LENGTH && s.key.length <= SHORT_LENGTH,
        }))}
        addLabel="Agregar datos de la pieza"
        onOpen={() => setOpen(true)}
      />
      <ComponentSpecsDrawer open={open} onOpenChange={setOpen} car={car} component={component} />
    </>
  );
}

/** Shows all the data of a part and turns into its form with "Editar datos"; opens on the form when empty. */
function ComponentSpecsDrawer({
  open,
  onOpenChange,
  car,
  component,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  component: GaragePart;
}) {
  const { savePart, isSaving } = useGarageMutations(car);
  const [editing, setEditing] = useState(false);
  const [specs, setSpecs] = useState<SpecProperty[]>([]);
  const [error, setError] = useState<string | null>(null);

  const edit = () => {
    setSpecs(component.specs.length ? component.specs : [EMPTY_SPEC]);
    setError(null);
    setEditing(true);
  };

  useEffect(() => {
    if (!open) return;
    if (component.specs.length) setEditing(false);
    else edit();
    // Only when it opens: a background refetch must not discard what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const setSpec = (i: number, changes: Partial<SpecProperty>) => {
    setSpecs((list) => list.map((s, idx) => (idx === i ? { ...s, ...changes } : s)));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const filled = specs
      .map((s) => ({ key: s.key.trim(), value: s.value.trim() }))
      .filter((s) => s.key || s.value);
    if (filled.some((s) => !s.key || !s.value)) return setError("Completá el nombre y el valor de cada dato.");
    if (filled.length || component.specs.length) {
      try {
        await savePart(component, { specs: filled });
        toast.success("Datos guardados");
      } catch (err) {
        console.error(err);
        return setError("No se pudo guardar. Intentá de nuevo.");
      }
    }
    onOpenChange(false);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle className="text-xl font-bold">{component.name}</DrawerTitle>
          <DrawerDescription>Datos de la pieza, para tenerlos siempre a mano.</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          {editing ? (
            <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-3">
              {specs.map((spec, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    placeholder="ej: Viscosidad"
                    aria-label={`Nombre del dato ${i + 1}`}
                    value={spec.key}
                    onChange={(e) => setSpec(i, { key: e.target.value })}
                    className="min-w-0 flex-1"
                  />
                  <Input
                    placeholder="ej: 5W-30"
                    aria-label={`Valor del dato ${i + 1}`}
                    value={spec.value}
                    onChange={(e) => setSpec(i, { value: e.target.value })}
                    className="min-w-0 flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Quitar dato ${i + 1}`}
                    onClick={() => {
                      setSpecs((list) => list.filter((_, idx) => idx !== i));
                      setError(null);
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => setSpecs((list) => [...list, EMPTY_SPEC])}>
                <Plus /> Agregar dato
              </Button>
              {error && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {error}
                </p>
              )}
            </form>
          ) : (
            <dl className="tile-3d divide-y divide-border/60 overflow-hidden rounded-[24px]">
              {component.specs.map((s, i) => (
                <div key={i} className="min-h-16 px-5 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">{s.key}</dt>
                  <dd className="mt-0.5 font-semibold break-words">{s.value}</dd>
                </div>
              ))}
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
            <Button key="edit" type="button" size="lg" onClick={edit}>
              <Pencil /> Editar datos
            </Button>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
