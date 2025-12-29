"use client";

import { MaintenanceRecord } from "@/lib/types";
import { parseISO } from "date-fns";

interface DateMaintenanceListProps {
  completed: MaintenanceRecord[];
  upcoming: MaintenanceRecord[];
  onSelectMaintenance: (m: MaintenanceRecord) => void;
}

export function DateMaintenanceList({
  completed,
  upcoming,
  onSelectMaintenance,
}: DateMaintenanceListProps) {
  return (
    <div className="space-y-4">
      {completed.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-green-600">
            Completados
          </h3>
          <div className="space-y-2">
            {completed.map((m) => (
              <button
                key={m.id}
                className="w-full rounded-md bg-white/50 p-3 text-left transition-colors hover:bg-accent"
                onClick={() => onSelectMaintenance(m)}
              >
                <p className="font-medium">{m.maintenance_type}</p>
                {m.km_at_service !== null && (
                  <p className="text-sm text-muted-foreground">
                    {m.km_at_service.toLocaleString()} km
                  </p>
                )}
                {m.notes && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {m.notes}
                  </p>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {upcoming.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-blue-600">Próximos</h3>
          <div className="space-y-2">
            {upcoming.map((m) => {
              const isOverdue =
                m.next_service_date &&
                parseISO(m.next_service_date) < new Date();

              return (
                <button
                  key={m.id}
                  className={`w-full rounded-md bg-white/50 p-3 text-left transition-colors hover:bg-accent ${
                    isOverdue
                      ? "border-destructive bg-destructive/5"
                      : "border-white/50"
                  }`}
                  onClick={() => onSelectMaintenance(m)}
                >
                  <p className="font-medium">{m.maintenance_type}</p>
                  {m.next_service_km && (
                    <p className="text-sm text-muted-foreground">
                      {m.next_service_km.toLocaleString()} km
                    </p>
                  )}
                  {isOverdue && (
                    <p className="mt-1 text-sm font-medium text-destructive">
                      Vencido
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
