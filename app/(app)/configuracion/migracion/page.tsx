"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { ChevronDown, Loader2, Sparkles } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { SectionPicker } from "@/components/garage/component-form-drawer";
import { Button } from "@/components/ui/button";
import { useCar } from "@/lib/hooks/use-car";
import { useCarMutations } from "@/lib/hooks/use-car-mutations";
import { useGarage, useGarageMutations, type ComponentWithStatus } from "@/lib/hooks/use-garage";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { PartIcon, iconKeyForComponent } from "@/lib/part-icons";
import type { SectionId } from "@/lib/sections";
import { sectionConfig, sectionsOf, vehicleTypeOf } from "@/lib/vehicle-types";
import { cn } from "@/lib/utils";

export default function MigracionPage() {
  const router = useRouter();
  const { currentCar, isLoading: carLoading } = useCar();
  const { settings } = useUserSettings();
  const { components, services, isLoading } = useGarage(currentCar, settings);
  const { updateComponent } = useGarageMutations(currentCar);
  const vehicleType = vehicleTypeOf(currentCar);
  const { updateCar, isSaving } = useCarMutations();
  const [open, setOpen] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const serviceCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of services) map.set(s.component_id, (map.get(s.component_id) ?? 0) + 1);
    return map;
  }, [services]);

  const groups = useMemo(() => {
    const byName = (a: ComponentWithStatus, b: ComponentWithStatus) => a.name.localeCompare(b.name, "es");
    const unassigned = components.filter((c) => !c.section).sort(byName);
    const sections = sectionsOf(vehicleType).map((s) => ({
      id: s.id as SectionId | null,
      label: s.label,
      items: components.filter((c) => c.section === s.id).sort(byName),
    })).filter((g) => g.items.length);
    return [{ id: null, label: "Sin sección", items: unassigned }, ...sections].filter((g) => g.items.length);
  }, [components, vehicleType]);

  const unassignedCount = components.filter((c) => !c.section).length;

  const assign = async (component: ComponentWithStatus, section: SectionId) => {
    if (component.section === section) {
      setOpen(null);
      return;
    }
    setSavingId(component.id);
    try {
      await updateComponent(component.id, { section });
      setOpen(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo mover el componente");
    } finally {
      setSavingId(null);
    }
  };

  const finish = async () => {
    if (!currentCar) return;
    try {
      await updateCar({ carId: currentCar.id, updates: { migration_reviewed: true } });
      toast.success("¡Listo! Tu garage quedó organizado");
      router.push("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar");
    }
  };

  return (
    <div className="pb-[calc(env(safe-area-inset-bottom)+11rem)]">
      <AppHeader
        onBack={() => router.push("/configuracion")}
        title="Organizar componentes"
        subtitle={
          components.length
            ? `${components.length} componentes${unassignedCount ? ` · ${unassignedCount} sin sección` : ""}`
            : undefined
        }
      />

      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 lg:px-8">
        <div className="glass flex gap-3 rounded-[24px] p-4">
          <span className="badge-3d flex size-10 shrink-0 items-center justify-center rounded-[14px] text-white">
            <Sparkles className="size-5" />
          </span>
          <p className="text-sm text-muted-foreground">
            Pasamos tus mantenimientos y colecciones al nuevo formato. Revisá que cada componente esté en la parte
            correcta del auto: tocá uno para cambiar su sección. Tus datos anteriores siguen guardados.
          </p>
        </div>

        {carLoading || isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="glass h-16 animate-pulse rounded-[22px]" />
            ))}
          </div>
        ) : !components.length ? (
          <p className="glass rounded-[24px] p-6 text-center text-muted-foreground">
            No hay componentes para revisar.
          </p>
        ) : (
          groups.map((g) => (
            <section key={g.id ?? "none"} className="space-y-2">
              <h2
                className={cn(
                  "px-1 text-sm font-semibold uppercase tracking-wide",
                  g.id ? "text-muted-foreground" : "text-primary"
                )}
              >
                {g.label} · {g.items.length}
              </h2>
              <div className="space-y-2">
                {g.items.map((c) => {
                  const isOpen = open === c.id;
                  const count = serviceCount.get(c.id) ?? 0;
                  return (
                    <motion.div layout key={c.id} className="tile-3d overflow-hidden rounded-[22px]">
                      <button
                        type="button"
                        onClick={() => setOpen(isOpen ? null : c.id)}
                        className="flex w-full items-center gap-3 p-3 pr-4 text-left transition-colors hover:bg-white/50 active:bg-white/70"
                        aria-expanded={isOpen}
                      >
                        <PartIcon iconKey={iconKeyForComponent(c, vehicleType, "generic")} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{c.name}</p>
                          <p className="truncate text-sm text-muted-foreground">
                            {count ? `${count} ${count === 1 ? "registro" : "registros"}` : "Sin registros"}
                            {c.specs.length ? ` · ${c.specs.length} datos` : ""}
                          </p>
                        </div>
                        {savingId === c.id ? (
                          <Loader2 className="size-4 animate-spin text-primary" />
                        ) : (
                          <span
                            className={cn(
                              "flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                              c.section ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                            )}
                          >
                            {c.section ? sectionConfig(c.section, vehicleType).label : "Elegir"}
                            <ChevronDown className={cn("size-3.5 transition-transform", isOpen && "rotate-180")} />
                          </span>
                        )}
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="border-t border-black/5 p-3">
                              <SectionPicker vehicleType={vehicleType} value={c.section} onChange={(s) => assign(c, s)} />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {currentCar && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-40 px-4">
          <div className="mx-auto max-w-md">
            <Button size="lg" className="w-full shadow-xl" onClick={finish} disabled={isSaving || !!savingId}>
              {isSaving
                ? "Guardando…"
                : unassignedCount
                  ? `Listo · ${unassignedCount} quedan sin sección`
                  : "Listo, quedó bien"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
