"use client";

import { ChevronRight } from "lucide-react";
import type { ComponentWithStatus } from "@/lib/hooks/use-garage";
import { PartIcon, iconKeyForComponent } from "@/lib/part-icons";
import { useVehicleType } from "@/lib/hooks/use-car";
import { sectionConfig } from "@/lib/vehicle-types";
import { formatDuration, formatKm, formatRemaining } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import type { ComponentStatusInfo } from "@/lib/utils/component-status";
import { ProgressBar, StatusDot, formatSince } from "./status";
import { Skeleton } from "@/components/ui/skeleton";

const CARD_LAYOUT = "tile-3d flex w-full items-center gap-3 rounded-[22px] p-3 text-left";

export function ComponentCardSkeleton({ virtual = false, status }: {
  virtual?: boolean;
  status?: ComponentStatusInfo;
}) {
  const next = status && formatRemaining(status.kmRemaining, status.daysRemaining);
  return (
    <div aria-hidden="true" className={cn(CARD_LAYOUT, virtual && "py-2.5")}>
      <Skeleton className={cn("shrink-0", virtual ? "size-10 rounded-[14px]" : "size-14 rounded-[18px]")} />
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex h-6 items-center"><Skeleton className="h-3.5 w-32 max-w-full" /></div>
        <div className="flex h-5 items-center"><Skeleton className="h-3 w-44 max-w-full" /></div>
        {next && (
          <div className="space-y-1 pt-1">
            {status.progress !== null && <Skeleton className="h-1.5 w-full rounded-full" />}
            <div className="flex h-4 items-center"><Skeleton className="h-2.5 w-28 max-w-full" /></div>
          </div>
        )}
      </div>
      <Skeleton className="mx-1.5 h-3 w-2 shrink-0" />
    </div>
  );
}

export function ComponentCard({
  component,
  onClick,
  showSection = false,
}: {
  component: ComponentWithStatus & { virtual?: boolean };
  onClick: () => void;
  showSection?: boolean;
}) {
  const vehicleType = useVehicleType();
  const info = component.statusInfo;
  const suggested = [
    component.interval_km ? formatKm(component.interval_km) : null,
    component.interval_days ? formatDuration(component.interval_days) : null,
  ]
    .filter(Boolean)
    .join(" o ");
  const since = component.virtual
    ? suggested
      ? `Se cambia cada ${suggested}`
      : "Sin registrar"
    : formatSince(info) ?? "Sin registros";
  const next = formatRemaining(info.kmRemaining, info.daysRemaining);
  const model = [component.brand, component.model].filter(Boolean).join(" ");

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        CARD_LAYOUT,
        "group motion-safe:active:scale-[0.98] lg:motion-safe:hover:-translate-y-0.5",
        component.virtual && "py-2.5"
      )}
    >
      <div className={cn("relative shrink-0", component.virtual && "opacity-60 lg:grayscale-[35%]")}>
        <PartIcon
          iconKey={iconKeyForComponent(component, vehicleType)}
          size={component.virtual ? "sm" : "md"}
        />
        {!component.virtual && <StatusDot status={info.status} className="absolute -right-0.5 -top-0.5" />}
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="truncate font-semibold">{component.name}</p>
        <p className="truncate text-sm text-muted-foreground">{since}</p>
        {(model || showSection) && (
          <p className="truncate text-xs font-medium text-primary/80">
            {[showSection && component.section ? sectionConfig(component.section, vehicleType).label : null, model]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {next && (
          <div className="space-y-1 pt-1">
            <ProgressBar info={info} />
            <p className="truncate text-xs text-muted-foreground">Próximo {next}</p>
          </div>
        )}
      </div>
      <ChevronRight className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}
