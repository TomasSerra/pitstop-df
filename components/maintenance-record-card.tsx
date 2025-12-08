"use client";

import { Card, CardContent } from "@/components/ui/card";
import { MaintenanceRecord } from "@/lib/types";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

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
      className="cursor-pointer shadow-none border-b border-t-0 border-x-0 -mx-4 rounded-none transition-colors hover:bg-accent/50"
      onClick={onClick}
    >
      <CardContent>
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-medium">{maintenance.maintenance_type}</h3>
            {maintenance.km_at_service !== null && (
              <p className="mt-1 text-sm text-muted-foreground">
                Último: {maintenance.km_at_service.toLocaleString()} km
              </p>
            )}
            {(maintenance.next_service_km || maintenance.next_service_date) && (
              <p className="text-sm text-muted-foreground">
                Próximo:{" "}
                {maintenance.next_service_km
                  ? `${maintenance.next_service_km.toLocaleString()} km`
                  : ""}
                {maintenance.next_service_km &&
                  maintenance.next_service_date &&
                  " "}
                {maintenance.next_service_date && (
                  <>
                    {maintenance.next_service_km ? "(" : ""}
                    {format(
                      parseISO(maintenance.next_service_date),
                      "d MMM yyyy",
                      { locale: es }
                    )}
                    {maintenance.next_service_km ? ")" : ""}
                  </>
                )}
              </p>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {maintenance.interval_km &&
              `Cada ${maintenance.interval_km.toLocaleString()} km`}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
