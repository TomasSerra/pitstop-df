"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { es } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight, History, List } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { DocumentRow } from "@/components/garage/document-row";
import { StatusPill } from "@/components/garage/status";
import { useAuth } from "@/lib/firebase/auth-context";
import type { DocumentWithStatus } from "@/lib/documents";
import { useCar, useVehicleType } from "@/lib/hooks/use-car";
import { useDocuments } from "@/lib/hooks/use-documents";
import { useGarage, type ComponentWithStatus } from "@/lib/hooks/use-garage";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { PartIcon, iconKeyForComponent } from "@/lib/part-icons";
import type { SectionId } from "@/lib/sections";
import { sectionsOf } from "@/lib/vehicle-types";
import type { ServiceRecord } from "@/lib/types";
import { cn } from "@/lib/utils";
import { todayISO } from "@/lib/utils/component-status";
import { formatKm, formatMoney, formatRemaining } from "@/lib/utils/format";

type View = "timeline" | "calendar";
type Filter = SectionId | "all";

function componentHref(c: { id: string; section: SectionId | null }) {
  return c.section ? `/?s=${c.section}&c=${c.id}` : `/?c=${c.id}`;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function HistorialPage() {
  const { loading: authLoading } = useAuth();
  const { currentCar, isLoading: carLoading } = useCar();
  const vehicleType = useVehicleType();
  const { settings } = useUserSettings();
  const { components, services, isLoading } = useGarage(currentCar, settings);
  const { documents, alerts: documentAlerts } = useDocuments(currentCar, settings);
  const [view, setView] = useState<View>("timeline");
  const [filter, setFilter] = useState<Filter>("all");

  const byId = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);

  const filteredServices = useMemo(
    () =>
      services
        .filter((s) => filter === "all" || (byId.get(s.component_id)?.section ?? s.section) === filter)
        .sort((a, b) => b.date.localeCompare(a.date) || (b.km ?? 0) - (a.km ?? 0)),
    [services, filter, byId]
  );

  const filteredComponents = useMemo(
    () => components.filter((c) => filter === "all" || c.section === filter),
    [components, filter]
  );

  const totalCost = filteredServices.reduce((sum, s) => sum + (s.cost ?? 0), 0);
  const loading = authLoading || carLoading || (!!currentCar && isLoading);

  const usedSections = useMemo(() => {
    const set = new Set(components.map((c) => c.section).filter(Boolean));
    return sectionsOf(vehicleType).filter((s) => set.has(s.id));
  }, [components, vehicleType]);

  return (
    <div className="pb-safe-nav">
      <AppHeader
        leading={
          <span className="badge-3d flex size-11 items-center justify-center rounded-[16px] text-white">
            <History className="size-5" />
          </span>
        }
        title="Historial"
        subtitle={
          currentCar
            ? `${filteredServices.length} ${filteredServices.length === 1 ? "registro" : "registros"}${
                totalCost ? ` · ${formatMoney(totalCost)}` : ""
              }`
            : undefined
        }
      />

      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 lg:px-8">
        {/* View toggle */}
        <div className="glass-strong relative grid grid-cols-2 rounded-full p-1">
          {(
            [
              { id: "timeline", label: "Línea de tiempo", icon: List },
              { id: "calendar", label: "Calendario", icon: CalendarDays },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={cn(
                "relative z-10 flex h-10 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors",
                view === t.id ? "text-white" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {view === t.id && (
                <motion.span
                  layoutId="historial-view"
                  className="btn-red absolute inset-0 -z-10 rounded-full"
                  transition={{ type: "spring", stiffness: 400, damping: 34 }}
                />
              )}
              <t.icon className="size-4" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Section filter */}
        {usedSections.length > 0 && (
          <div className="flow-root">
            <div className="flex gap-2 max-lg:scrollbar-none max-lg:-mx-4 max-lg:-mt-2 max-lg:-mb-5 max-lg:overflow-x-auto max-lg:px-4 max-lg:pt-2 max-lg:pb-5 lg:flex-wrap">
              <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
                Todas
              </FilterChip>
              {usedSections.map((s) => (
                <FilterChip key={s.id} active={filter === s.id} onClick={() => setFilter(s.id)}>
                  {s.label}
                </FilterChip>
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="glass h-20 animate-pulse rounded-[24px]" />
            ))}
          </div>
        ) : !currentCar ? (
          <EmptyState title="Todavía no tenés un vehículo" body="Agregá tu auto o tu moto desde el inicio para empezar tu historial." />
        ) : view === "timeline" ? (
          <Timeline
            services={filteredServices}
            components={filteredComponents}
            byId={byId}
            documents={filter === "all" ? documentAlerts : []}
          />
        ) : (
          <CalendarView
            services={filteredServices}
            components={filteredComponents}
            byId={byId}
            documents={filter === "all" ? documents : []}
          />
        )}
      </div>
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-all active:scale-95",
        active ? "btn-red text-white" : "glass text-foreground/80 hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="glass flex flex-col items-center gap-2 rounded-[28px] px-6 py-12 text-center">
      <span className="badge-3d mb-2 flex size-14 items-center justify-center rounded-[20px] text-white">
        <History className="size-7" />
      </span>
      <p className="text-lg font-bold">{title}</p>
      <p className="max-w-xs text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

function ServiceRow({ service, component }: { service: ServiceRecord; component?: ComponentWithStatus }) {
  const vehicleType = useVehicleType();
  const name = component?.name ?? "Componente eliminado";
  const detail = [service.brand, service.model].filter(Boolean).join(" ");
  const content = (
    <>
      <PartIcon iconKey={component ? iconKeyForComponent(component, vehicleType, "generic") : "generic"} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{name}</p>
        <p className="truncate text-sm text-muted-foreground">
          {format(parseISO(service.date), "d MMM yyyy", { locale: es })}
          {service.km !== null && ` · ${formatKm(service.km)}`}
          {detail && ` · ${detail}`}
        </p>
        {service.notes && <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground/80">{service.notes}</p>}
      </div>
      {service.cost ? <span className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(service.cost)}</span> : null}
      {component && <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
    </>
  );
  const cls = "tile-3d flex items-center gap-3 rounded-[22px] p-3 pr-4";
  return component ? (
    <Link href={componentHref(component)} className={cn(cls, "transition active:scale-[0.98]")}>
      {content}
    </Link>
  ) : (
    <div className={cls}>{content}</div>
  );
}

function UpcomingRow({ component }: { component: ComponentWithStatus }) {
  const vehicleType = useVehicleType();
  const remaining = formatRemaining(component.statusInfo.kmRemaining, component.statusInfo.daysRemaining);
  return (
    <Link
      href={componentHref(component)}
      className="tile-3d flex items-center gap-3 rounded-[22px] p-3 pr-4 transition active:scale-[0.98]"
    >
      <PartIcon iconKey={iconKeyForComponent(component, vehicleType, "generic")} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{component.name}</p>
        <p className="truncate text-sm text-muted-foreground">{remaining ?? "Sin próximo cambio"}</p>
      </div>
      <StatusPill status={component.statusInfo.status} />
    </Link>
  );
}

const DOCUMENTS_HREF = "/?s=documentacion";

function Timeline({
  services,
  components,
  byId,
  documents,
}: {
  services: ServiceRecord[];
  components: ComponentWithStatus[];
  byId: Map<string, ComponentWithStatus>;
  /** Documents expired or about to expire. */
  documents: DocumentWithStatus[];
}) {
  const vehicleType = useVehicleType();
  const upcoming = components
    .filter((c) => c.statusInfo.status === "overdue" || c.statusInfo.status === "critical")
    .slice(0, 4);

  const groups = useMemo(() => {
    const map = new Map<string, ServiceRecord[]>();
    for (const s of services) {
      const key = s.date.slice(0, 7);
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
  }, [services]);

  if (!services.length && !upcoming.length && !documents.length) {
    return (
      <EmptyState
        title="Sin registros todavía"
        body="Cuando registres un cambio desde la ficha de un componente, va a aparecer acá."
      />
    );
  }

  return (
    <div className="space-y-6">
      {documents.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold uppercase tracking-wide text-primary">Documentación por vencer</h2>
          {documents.map((d) => (
            <DocumentRow key={d.id} document={d} vehicleType={vehicleType} href={DOCUMENTS_HREF} />
          ))}
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold uppercase tracking-wide text-primary">Próximos cambios</h2>
          {upcoming.map((c) => (
            <UpcomingRow key={c.id} component={c} />
          ))}
        </section>
      )}

      {groups.map(([month, list]) => {
        const cost = list.reduce((sum, s) => sum + (s.cost ?? 0), 0);
        return (
          <section key={month} className="space-y-2">
            <div className="flex items-baseline justify-between px-1">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {capitalize(format(parseISO(`${month}-01`), "MMMM yyyy", { locale: es }))}
              </h2>
              {cost > 0 && <span className="text-xs font-semibold text-muted-foreground">{formatMoney(cost)}</span>}
            </div>
            <div className="relative space-y-2 border-l-2 border-primary/15 pl-3">
              {list.map((s) => (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="relative"
                >
                  <span className="absolute -left-[19px] top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-primary ring-4 ring-background" />
                  <ServiceRow service={s} component={byId.get(s.component_id)} />
                </motion.div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];

function CalendarView({
  services,
  components,
  byId,
  documents,
}: {
  services: ServiceRecord[];
  components: ComponentWithStatus[];
  byId: Map<string, ComponentWithStatus>;
  documents: DocumentWithStatus[];
}) {
  const vehicleType = useVehicleType();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState<string | null>(todayISO());
  const today = todayISO();

  const doneByDay = useMemo(() => {
    const map = new Map<string, ServiceRecord[]>();
    for (const s of services) map.set(s.date, [...(map.get(s.date) ?? []), s]);
    return map;
  }, [services]);

  const dueByDay = useMemo(() => {
    const map = new Map<string, ComponentWithStatus[]>();
    for (const c of components) {
      if (!c.next_due_date) continue;
      map.set(c.next_due_date, [...(map.get(c.next_due_date) ?? []), c]);
    }
    return map;
  }, [components]);

  const docsByDay = useMemo(() => {
    const map = new Map<string, DocumentWithStatus[]>();
    for (const d of documents) {
      if (!d.expiry_date) continue;
      map.set(d.expiry_date, [...(map.get(d.expiry_date) ?? []), d]);
    }
    return map;
  }, [documents]);

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });

  const selectedDone = selected ? doneByDay.get(selected) ?? [] : [];
  const selectedDue = selected ? dueByDay.get(selected) ?? [] : [];
  const selectedDocs = selected ? docsByDay.get(selected) ?? [] : [];

  return (
    <div className="space-y-4">
      <div className="glass rounded-[28px] p-4">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="Mes anterior"
            onClick={() => setMonth((m) => subMonths(m, 1))}
            className="glass-strong flex size-10 items-center justify-center rounded-full text-primary transition active:scale-95"
          >
            <ChevronLeft className="size-5" />
          </button>
          <p className="text-lg font-bold">{capitalize(format(month, "MMMM yyyy", { locale: es }))}</p>
          <button
            type="button"
            aria-label="Mes siguiente"
            onClick={() => setMonth((m) => addMonths(m, 1))}
            className="glass-strong flex size-10 items-center justify-center rounded-full text-primary transition active:scale-95"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((d, i) => (
            <span key={i} className="pb-1 text-xs font-semibold text-muted-foreground">
              {d}
            </span>
          ))}
          {days.map((day) => {
            const iso = format(day, "yyyy-MM-dd");
            const done = doneByDay.has(iso);
            const due = dueByDay.get(iso) ?? docsByDay.get(iso);
            const overdue = !!due && iso < today;
            const isSelected = selected === iso;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelected(iso)}
                className={cn(
                  "relative flex aspect-square flex-col items-center justify-center rounded-2xl text-sm transition-all active:scale-95",
                  !isSameMonth(day, month) && "text-muted-foreground/40",
                  iso === today && !isSelected && "ring-2 ring-primary/50",
                  isSelected ? "btn-red font-bold text-white" : "hover:bg-white/60"
                )}
              >
                {format(day, "d")}
                {(done || due) && (
                  <span className="absolute bottom-1.5 flex gap-0.5">
                    {done && <span className={cn("size-1.5 rounded-full", isSelected ? "bg-white" : "bg-status-ok")} />}
                    {due && (
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          isSelected ? "bg-white" : overdue ? "bg-status-overdue" : "bg-status-critical"
                        )}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex justify-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-status-ok" /> Realizado
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-status-critical" /> Próximo
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-status-overdue" /> Vencido
          </span>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {selected && (
          <motion.section
            key={selected}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-2"
          >
            <h2 className="px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {capitalize(format(parseISO(selected), "EEEE d 'de' MMMM", { locale: es }))}
            </h2>
            {selectedDocs.map((d) => (
              <DocumentRow key={`doc-${d.id}`} document={d} vehicleType={vehicleType} href={DOCUMENTS_HREF} />
            ))}
            {selectedDue.map((c) => (
              <UpcomingRow key={`due-${c.id}`} component={c} />
            ))}
            {selectedDone.map((s) => (
              <ServiceRow key={s.id} service={s} component={byId.get(s.component_id)} />
            ))}
            {!selectedDue.length && !selectedDone.length && !selectedDocs.length && (
              <p className="glass rounded-[22px] px-4 py-5 text-center text-sm text-muted-foreground">
                Nada registrado este día.
              </p>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
