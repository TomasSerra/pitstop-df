"use client";

import Link from "next/link";
import { CalendarDays, ChevronRight, ListChecks } from "lucide-react";
import { motion } from "motion/react";
import type { ComponentWithStatus } from "@/lib/hooks/use-garage";
import { PartIcon } from "@/lib/part-icons";
import { HOME_SECTION_LIST, type HomeSectionId } from "@/lib/sections";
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
  /** Overrides the "x de y" line under the tile (e.g. documents). */
  caption?: string;
}

export function SectionGrid({
  summaries,
  active,
  animateEntrance,
  onSelect,
}: {
  summaries: Record<HomeSectionId, SectionSummary>;
  active: HomeSectionId | null;
  animateEntrance: boolean;
  onSelect: (id: HomeSectionId) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-3">
      {HOME_SECTION_LIST.map((s, i) => {
        const sum = summaries[s.id];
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
              {sum.caption ?? (sum.count ? `${sum.count} de ${sum.total}` : `${sum.total} piezas`)}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

export function NextServiceCard({
  component,
  title = "Próximo servicio",
  onOpen,
}: {
  component: ComponentWithStatus | null;
  title?: string;
  onOpen: () => void;
}) {
  if (!component) return null;
  const { kmRemaining, daysRemaining, status } = component.statusInfo;
  const overdue = status === "overdue";

  let main: string;
  let sub: string | null = null;
  if (overdue) {
    main = "Vencido";
    sub =
      kmRemaining !== null && kmRemaining <= 0
        ? `${formatKm(Math.abs(kmRemaining))} de más`
        : daysRemaining !== null
          ? `hace ${formatDuration(daysRemaining)}`
          : null;
  } else if (kmRemaining !== null) {
    main = formatKm(kmRemaining);
    sub = daysRemaining !== null ? `o en ${formatDuration(daysRemaining)}` : null;
  } else {
    main = daysRemaining === 0 ? "hoy" : formatDuration(daysRemaining ?? 0);
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass relative overflow-hidden rounded-[26px] p-4"
    >
      <div className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-gradient-to-br from-primary/15 to-transparent" />
      <div className="relative flex items-center gap-4">
        <span className="badge-3d flex size-14 shrink-0 items-center justify-center rounded-[18px] text-white">
          <CalendarDays className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-muted-foreground">
            {title} · <span className="font-medium text-foreground">{component.name}</span>
          </p>
          <p className="text-2xl font-bold leading-tight">
            {!overdue && <span className="text-lg font-semibold">en </span>}
            <span className="text-primary">{main}</span>
          </p>
          {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="btn-red flex h-11 shrink-0 items-center gap-1 rounded-full pl-4 pr-3 text-sm font-semibold"
        >
          Ver <ChevronRight className="size-4" />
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
