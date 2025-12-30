"use client";

import { Card, CardContent } from "@/components/ui/card";
import { MaintenanceRecord } from "@/lib/types";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Gauge, Calendar, Repeat } from "lucide-react";

interface MaintenanceRecordCardProps {
  maintenance: MaintenanceRecord;
  onClick: () => void;
}

export function MaintenanceRecordCard({
  maintenance,
  onClick,
}: MaintenanceRecordCardProps) {
  return (
    <Card
      className="cursor-pointer shadow-none border-b border-t-0 border-x-0 -mx-4 rounded-none transition-colors hover:bg-accent/50 active:bg-accent/70"
      onClick={onClick}
    >
      <CardContent>
        <div className="flex items-start justify-between">
          <h3 className="font-medium">{maintenance.maintenance_type}</h3>
          {(maintenance.interval_km || maintenance.interval_days) && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Repeat className="h-3 w-3" />
              <div className="flex flex-col items-end">
                {maintenance.interval_km && (
                  <span>{maintenance.interval_km.toLocaleString()} km</span>
                )}
                {maintenance.interval_days && (
                  <span>{maintenance.interval_days} días</span>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-4">
          {(maintenance.km_at_service !== null || maintenance.service_date) && (
            <div>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Gauge className="h-3 w-3" />
                Último
              </p>
              {maintenance.km_at_service !== null && (
                <p className="text-sm font-medium">
                  {maintenance.km_at_service.toLocaleString()} km
                </p>
              )}
              {maintenance.service_date && (
                <p className="text-xs text-muted-foreground">
                  {format(parseISO(maintenance.service_date), "d MMM yyyy", {
                    locale: es,
                  })}
                </p>
              )}
            </div>
          )}
          {(maintenance.next_service_km || maintenance.next_service_date) && (
            <div>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" />
                Próximo
              </p>
              {maintenance.next_service_km && (
                <p className="text-sm font-medium">
                  {maintenance.next_service_km.toLocaleString()} km
                </p>
              )}
              {maintenance.next_service_date && (
                <p className="text-xs text-muted-foreground">
                  {format(parseISO(maintenance.next_service_date), "d MMM yyyy", {
                    locale: es,
                  })}
                </p>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
