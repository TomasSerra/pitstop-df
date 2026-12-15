"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { Car, CarComponent, ServiceRecord } from "@/lib/types";
import { useGarageMutations, useGarageSection, type GaragePart } from "@/lib/hooks/use-garage";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { buildSectionParts } from "@/lib/garage-parts";
import { PartIcon, iconKeyForComponent } from "@/lib/part-icons";
import type { SectionId } from "@/lib/sections";
import { ofTheVehicle, sectionsOf, vehicleTypeOf, type VehicleTypeId } from "@/lib/vehicle-types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { computeNextDue, todayISO } from "@/lib/utils/component-status";
import { formatKm } from "@/lib/utils/format";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

interface FormState {
  date: string;
  km: string;
  brand: string;
  model: string;
  cost: string;
  notes: string;
}

function parseIntOrNull(v: string): number | null {
  const n = parseInt(v.replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

/** Pick the part a change was made to. */
function PartSelect({
  parts,
  vehicleType,
  value,
  onChange,
  disabled,
  loading,
}: {
  parts: GaragePart[];
  vehicleType: VehicleTypeId;
  value: string | null;
  onChange: (id: string) => void;
  disabled?: boolean;
  loading: boolean;
}) {
  return (
    <Select value={value ?? ""} onValueChange={onChange} disabled={loading || disabled}>
      <SelectTrigger id="svc-part" aria-label="Pieza" aria-busy={loading} className={loading ? "disabled:opacity-100" : undefined}>
        {loading ? <Skeleton className="h-4 w-36 max-w-full" /> : <SelectValue placeholder="Elegí la pieza" />}
      </SelectTrigger>
      <SelectContent>
        {parts.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            <PartIcon iconKey={iconKeyForComponent(p, vehicleType)} size="sm" className="size-7 shrink-0 rounded-lg [&_svg]:size-3.5" />
            <span className="truncate">{p.name}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Register a new change for a part, or edit/delete an existing one. Without
 * `component` the user picks the part from `parts`; with `pickSection`
 * they pick the section first and its parts load on demand.
 */
export function ServiceFormDrawer({
  open,
  onOpenChange,
  car,
  component: fixedComponent,
  parts = [],
  pickSection = false,
  partsLoading = false,
  partsHistoryLoading = false,
  partsHistoryError = false,
  onRetryPartsHistory,
  service,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car;
  component?: CarComponent | null;
  parts?: GaragePart[];
  pickSection?: boolean;
  partsLoading?: boolean;
  partsHistoryLoading?: boolean;
  partsHistoryError?: boolean;
  onRetryPartsHistory?: () => void;
  service?: ServiceRecord | null;
  onSaved?: (componentId: string, section: SectionId | null) => void;
}) {
  const { addService, updateService, deleteService, isSaving } = useGarageMutations(car);
  const [pickedSection, setPickedSection] = useState<SectionId | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const vehicleType = vehicleTypeOf(car);
  const { settings } = useUserSettings();
  const selectedSection = open && pickSection ? pickedSection : null;
  const { components, isLoading, historyLoading, historyError, retryHistory, error: partsError, legacyLoading, legacyError, retryLegacy } =
    useGarageSection(car, settings, selectedSection, null);
  const awaitingHistory = pickSection ? historyLoading : partsHistoryLoading;
  const failedHistory = pickSection ? !!historyError : partsHistoryError;
  const loadingParts = !fixedComponent && (pickSection ? isLoading || legacyLoading : partsLoading);
  const loadingSelection = loadingParts || (!fixedComponent && awaitingHistory);
  const partSelectionBlocked = loadingSelection || (!fixedComponent && failedHistory);
  const pickable = useMemo(
    () => pickSection
      ? selectedSection ? buildSectionParts(selectedSection, components, vehicleType, settings).filter((part) =>
          !(part.virtual && part.catalog_id === "filtro_habitaculo" && (legacyLoading || legacyError))) : []
      : parts,
    [pickSection, selectedSection, components, vehicleType, settings, parts, legacyLoading, legacyError]
  );
  const component: CarComponent | null =
    fixedComponent ?? pickable.find((p) => p.id === pickedId) ?? null;
  const [form, setForm] = useState<FormState>(() => initial());
  const [error, setError] = useState<string | null>(null);

  function initial(): FormState {
    return service
      ? {
          date: service.date,
          km: service.km?.toString() ?? "",
          brand: service.brand ?? "",
          model: service.model ?? "",
          cost: service.cost?.toString() ?? "",
          notes: service.notes ?? "",
        }
      : {
          date: todayISO(),
          km: car.current_km.toString(),
          brand: component?.brand ?? "",
          model: component?.model ?? "",
          cost: "",
          notes: "",
        };
  }

  useEffect(() => {
    if (open) {
      setForm(initial());
      setError(null);
      if (!fixedComponent) {
        setPickedId(null);
        setPickedSection(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, service?.id]);

  const km = parseIntOrNull(form.km);
  const preview = !service && component
    ? computeNextDue(form.date || null, km, component.interval_km, component.interval_days, component.interval_time)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (partSelectionBlocked) return;
    if (!component)
      return setError(pickSection && !pickedSection ? "Elegí la sección y la pieza." : "Elegí qué pieza cambiaste.");
    if (!form.date) return setError("Elegí la fecha del cambio.");
    if (form.date > todayISO()) return setError("La fecha no puede ser futura.");
    const cost = form.cost.trim() ? Number(form.cost.replace(",", ".")) : null;
    if (cost !== null && (!Number.isFinite(cost) || cost < 0)) return setError("El costo no es válido.");

    const payload = {
      component_id: component.id,
      section: component.section,
      date: form.date,
      km,
      brand: form.brand.trim() || null,
      model: form.model.trim() || null,
      cost,
      notes: form.notes.trim() || null,
    };
    try {
      if (service) {
        const res = await updateService(service.id, payload);
        toast.success("Registro actualizado");
        if (res.bumpedKm) toast(`Actualizamos el kilometraje ${ofTheVehicle(vehicleType)}`);
      } else {
        const res = await addService(payload, component);
        toast.success(`Cambio de ${component.name} registrado`);
        if (res.bumpedKm && km) toast(`Kilometraje ${ofTheVehicle(vehicleType)} actualizado a ${formatKm(km)}`);
      }
      onOpenChange(false);
      onSaved?.(component.id, component.section);
    } catch (err) {
      console.error(err);
      setError("No se pudo guardar. Intentá de nuevo.");
    }
  };

  const handleDelete = async () => {
    if (!service) return;
    if (!window.confirm("¿Eliminar este registro del historial?")) return;
    try {
      await deleteService(service.id);
      toast.success("Registro eliminado");
      onOpenChange(false);
    } catch {
      setError("No se pudo eliminar.");
    }
  };

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{service ? "Editar registro" : "Registrar cambio"}</DrawerTitle>
            <DrawerDescription>
              {component?.name ?? (pickSection ? "Elegí la sección y la pieza que cambiaste" : "Elegí la pieza que cambiaste")}
            </DrawerDescription>
          </DrawerHeader>
          <DrawerBody>
            <form id="service-form" onSubmit={handleSubmit} className="space-y-4">
            {!fixedComponent && pickSection && (
              <div className="grid gap-2">
                <Label htmlFor="svc-section">Sección</Label>
                <Select
                  value={pickedSection ?? ""}
                  onValueChange={(v) => {
                    setPickedSection(v as SectionId);
                    setPickedId(null);
                    setError(null);
                    setForm((f) => ({ ...f, brand: "", model: "" }));
                  }}
                >
                  <SelectTrigger id="svc-section" aria-label="Sección">
                    <SelectValue placeholder="Elegí la sección" />
                  </SelectTrigger>
                  <SelectContent>
                    {sectionsOf(vehicleType).map((sec) => (
                      <SelectItem key={sec.id} value={sec.id}>
                        <PartIcon iconKey={sec.icon} size="sm" className="size-7 shrink-0 rounded-lg [&_svg]:size-3.5" />
                        <span className="truncate">{sec.label}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {!fixedComponent && (
              <div className="grid gap-2">
                <Label htmlFor="svc-part">Pieza</Label>
                <PartSelect
                  parts={pickable}
                  vehicleType={vehicleType}
                  value={pickedId}
                  loading={loadingSelection}
                  disabled={partSelectionBlocked || (pickSection && (!pickedSection || !!partsError))}
                  onChange={(id) => {
                    setPickedId(id);
                    setError(null);
                    const part = pickable.find((p) => p.id === id);
                    setForm((f) => ({ ...f, brand: part?.brand ?? "", model: part?.model ?? "" }));
                  }}
                />
                {loadingSelection && <p role="status" className="sr-only">Cargando piezas…</p>}
                {failedHistory && (
                  <div role="alert" className="text-sm text-destructive">
                    No se pudo cargar el historial de las piezas.
                    <Button type="button" variant="ghost" onClick={pickSection ? () => void retryHistory() : onRetryPartsHistory}>Reintentar</Button>
                  </div>
                )}
                {legacyError && (
                  <div role="alert" className="text-sm text-destructive">
                    No se pudieron cargar las piezas antiguas de esta sección.
                    <Button type="button" variant="ghost" onClick={() => void retryLegacy()}>Reintentar</Button>
                  </div>
                )}
                {partsError && <p className="text-sm text-destructive">No se pudieron cargar las piezas.</p>}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="svc-date">Fecha</Label>
                <DateInput id="svc-date" required max={todayISO()} value={form.date} onChange={set("date")} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="svc-km">Kilometraje</Label>
                <Input id="svc-km" inputMode="numeric" placeholder="ej: 85000" value={form.km} onChange={set("km")} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="svc-brand">Marca</Label>
                <Input id="svc-brand" placeholder="ej: NGK" value={form.brand} onChange={set("brand")} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="svc-model">Modelo</Label>
                <Input id="svc-model" placeholder="ej: IFR7G-9H" value={form.model} onChange={set("model")} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="svc-cost">Costo (opcional)</Label>
              <Input id="svc-cost" inputMode="decimal" placeholder="$" value={form.cost} onChange={set("cost")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="svc-notes">Notas (opcional)</Label>
              <Textarea id="svc-notes" placeholder="Taller, detalles…" value={form.notes} onChange={set("notes")} />
            </div>
            {preview && (preview.next_due_km || preview.next_due_date) && (
              <div className="rounded-2xl bg-accent/70 p-3 text-sm">
                <p className="font-semibold text-accent-foreground">Próximo cambio</p>
                <p className="text-muted-foreground">
                  {[
                    preview.next_due_km ? `a los ${formatKm(preview.next_due_km)}` : null,
                    preview.next_due_date
                      ? `el ${format(parseISO(preview.next_due_date), "d 'de' MMMM yyyy", { locale: es })}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" o ")}
                </p>
              </div>
            )}
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
            </form>
          </DrawerBody>
          <DrawerFooter className="flex-row">
            {service && (
              <Button type="button" variant="outline" size="icon-lg" onClick={handleDelete} aria-label="Eliminar registro" className="lg:mr-auto">
                <Trash2 className="text-primary" />
              </Button>
            )}
            <DrawerCancel />
            <Button type="submit" form="service-form" size="lg" className="flex-1 lg:flex-none" disabled={isSaving || partSelectionBlocked}>
              {isSaving ? "Guardando…" : service ? "Guardar" : "Registrar cambio"}
            </Button>
          </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
