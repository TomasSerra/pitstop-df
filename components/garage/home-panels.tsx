"use client";

import Link from "next/link";
import { CalendarDays, ChevronRight, ListChecks, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import type { ComponentWithStatus } from "@/lib/hooks/use-garage";
import { PartIcon } from "@/lib/part-icons";
import type { HomeSectionId } from "@/lib/sections";
import { homeSectionsOf, type VehicleTypeId } from "@/lib/vehicle-types";
import type { UserSettings } from "@/lib/types";
import type { ComponentStatus } from "@/lib/utils/component-status";
import { formatDuration, formatKm } from "@/lib/utils/format";
import { StatusDot } from "./status";
import { cn } from "@/lib/utils";

export interface SectionSummary {
  status: ComponentStatus;
  count: number;
  /** Parts listed in the section (catalog + custom). */
  total: number;
  lastDays: number | null;
  /** Overrides the parts total under the tile (e.g. documents). */
  caption?: string;
}

export function SectionGrid({
  vehicleType,
  summaries,
  active,
  animateEntrance,
  onSelect,
}: {
  vehicleType: VehicleTypeId;
  summaries: Partial<Record<HomeSectionId, SectionSummary>>;
  active: HomeSectionId | null;
  animateEntrance: boolean;
  onSelect: (id: HomeSectionId) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-3">
      {homeSectionsOf(vehicleType).map((s, i) => {
        const sum = summaries[s.id] ?? { status: "unknown", count: 0, total: 0, lastDays: null };
        return (
          <motion.button
            key={s.id}
            type="button"
            onClick={() => onSelect(s.id)}
            data-active={active === s.id}
            initial={animateEntrance ? { opacity: 0, y: 12 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03 }}
            whileHover={{ y: -2 }}
            className="tile-3d relative flex flex-col items-center gap-2 rounded-[22px] px-2 pb-3 pt-4 motion-safe:active:scale-[0.96]"
          >
            {(sum.status === "overdue" || sum.status === "critical") && (
              <StatusDot status={sum.status} className="absolute right-3 top-3" />
            )}
            <PartIcon iconKey={s.icon} size="md" />
            <span className="text-center text-[13px] font-semibold leading-tight">{s.label}</span>
            <span className="-mt-1.5 text-[11px] text-muted-foreground">
              {sum.caption ?? `${sum.total} ${sum.total === 1 ? "pieza" : "piezas"}`}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

export function NextServiceCard({
  component,
  settings,
  title = "Próximo servicio",
  onOpen,
}: {
  component: ComponentWithStatus | null;
  settings: UserSettings;
  title?: string;
  onOpen: () => void;
}) {
  if (!component) return null;
  const { kmRemaining, daysRemaining, status } = component.statusInfo;
  const overdue = status === "overdue";
  const ServiceIcon = overdue || status === "critical" ? TriangleAlert : CalendarDays;

  const kmLabel = kmRemaining === null
    ? null
    : kmRemaining <= 0
      ? `${formatKm(Math.abs(kmRemaining))} de más`
      : `en ${formatKm(kmRemaining)}`;
  const timeLabel = daysRemaining === null
    ? null
    : daysRemaining === 0
      ? "hoy"
      : `${daysRemaining < 0 ? "hace" : "en"} ${formatDuration(daysRemaining)}`;
  const highlightKm = kmRemaining !== null && kmRemaining <= settings.critical_km;
  const highlightTime = daysRemaining !== null && daysRemaining <= settings.critical_days;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass relative overflow-hidden rounded-[26px] p-4"
    >
      <div className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-gradient-to-br from-primary/15 to-transparent" />
      <div className="relative flex items-center gap-3 sm:gap-4">
        <span className="badge-3d flex size-14 shrink-0 items-center justify-center rounded-[18px] text-white">
          <ServiceIcon aria-hidden="true" className="size-7" />
          {status === "critical" && <span className="sr-only">Servicio por vencer</span>}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="truncate font-semibold">{component.name}</p>
          {(overdue || kmLabel || timeLabel) && (
            <p className="text-sm text-muted-foreground">
              {overdue && <span className="font-semibold text-primary">Vencido · </span>}
              {kmLabel && (
                <span className={cn("whitespace-nowrap", highlightKm && "font-semibold text-primary")}>
                  {kmLabel}
                </span>
              )}
              {kmLabel && timeLabel && (overdue ? " · " : " o ")}
              {timeLabel && (
                <span className={cn("whitespace-nowrap", highlightTime && "font-semibold text-primary")}>
                  {timeLabel}
                </span>
              )}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Ver detalle de ${component.name}`}
          className="btn-red flex size-11 shrink-0 items-center justify-center rounded-full"
        >
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>
    </motion.div>
  );
}

export function ReviewMigrationCard({ unassigned }: { unassigned: number }) {
  return (
    <Link
      href="/configuracion/migracion"
      className="glass group flex items-center gap-3 rounded-[22px] p-4 transition active:scale-[0.99]"
    >
      <span className="flex size-11 items-center justify-center rounded-2xl bg-accent text-primary">
        <ListChecks className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Revisá tus datos migrados</p>
        <p className="text-sm text-muted-foreground">
          {unassigned
            ? `${unassigned} ${unassigned === 1 ? "componente necesita" : "componentes necesitan"} una sección`
            : "Confirmá en qué parte del auto quedó cada componente"}
        </p>
      </div>
      <ChevronRight className="size-5 text-primary transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

export function EmptyPanel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("glass rounded-[22px] p-5 text-center text-sm text-muted-foreground", className)}>
      {children}
    </div>
  );
}
