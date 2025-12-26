"use client";

import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Gauge, Clock } from "lucide-react";
import { UpcomingMaintenance } from "@/lib/types";
import {
  formatRemainingTime,
  formatRemainingKm,
} from "@/lib/utils/date-formatter";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

interface UpcomingMaintenanceCardProps {
  maintenance: UpcomingMaintenance;
  onClick: () => void;
}

export function UpcomingMaintenanceCard({
  maintenance,
  onClick,
}: UpcomingMaintenanceCardProps) {
  const isCriticalOrOverdue =
    maintenance.status === "overdue" || maintenance.status === "critical";

  const timeFormatted = formatRemainingTime(
    maintenance.days_remaining,
    maintenance.next_service_date
  );
  const kmFormatted = formatRemainingKm(maintenance.km_remaining);

  return (
    <Card
      className={`cursor-pointer transition-colors hover:bg-accent/50 active:bg-accent/70 ${
        isCriticalOrOverdue ? "border-destructive" : ""
      }`}
      onClick={onClick}
    >
      <CardContent>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className="font-semibold">{maintenance.maintenance_type}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {maintenance.service_date ? (
                <>
                  Último:{" "}
                  {format(parseISO(maintenance.service_date), "d MMM yyyy", {
                    locale: es,
                  })}{" "}
                  {maintenance.km_at_service &&
                    `a ${maintenance.km_at_service.toLocaleString()} km`}
                </>
              ) : (
                "Sin registro de último servicio"
              )}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-4">
              {maintenance.km_remaining !== null && (
                <div>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Gauge className="h-3 w-3" />
                    Km restantes
                  </p>
                  <p
                    className={`text-lg font-semibold ${
                      isCriticalOrOverdue ? "text-destructive" : ""
                    }`}
                  >
                    {kmFormatted.text}
                  </p>
                  {kmFormatted.subtext && (
                    <p className="text-xs text-muted-foreground">
                      {kmFormatted.subtext}
                    </p>
                  )}
                </div>
              )}
              {maintenance.days_remaining !== null && (
                <div>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    Tiempo restante
                  </p>
                  <p
                    className={`text-lg font-semibold ${
                      isCriticalOrOverdue ? "text-destructive" : ""
                    }`}
                  >
                    {timeFormatted.text}
                  </p>
                  {timeFormatted.subtext && (
                    <p className="text-xs text-muted-foreground">
                      {timeFormatted.subtext}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
          {maintenance.status === "overdue" && (
            <AlertCircle className="h-6 w-6 text-destructive" />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
