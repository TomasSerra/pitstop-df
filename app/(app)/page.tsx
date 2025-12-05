"use client";

import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from 'lucide-react';
import { useCar } from "@/lib/hooks/use-car";
import { useMaintenanceRecords } from "@/lib/hooks/use-maintenance-records";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { useState } from "react";
import { MaintenanceRecord, UpcomingMaintenance } from "@/lib/types";
import { AddMaintenanceDialog } from "@/components/add-maintenance-dialog";
import { ScheduleMaintenanceDialog } from "@/components/schedule-maintenance-dialog";
import { MaintenanceDetailDialog } from "@/components/maintenance-detail-dialog";
import { FabMenu } from "@/components/fab-menu";
import { formatRemainingTime, formatRemainingKm } from "@/lib/utils/date-formatter";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

export default function HomePage() {
  const { currentCar } = useCar();
  const { settings } = useUserSettings();
  const {
    records: allMaintenance,
    upcomingMaintenance,
    isLoading,
  } = useMaintenanceRecords(currentCar?.id, currentCar?.current_km, settings);

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [selectedMaintenance, setSelectedMaintenance] = useState<MaintenanceRecord | null>(null);

  if (!currentCar) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-4">
        <div className="text-center">
          <p className="text-muted-foreground">
            No tienes autos registrados
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Ve a Perfil para agregar tu primer auto
          </p>
        </div>
      </div>
    );
  }

  // Helper to determine if maintenance should show red styling
  const isCriticalOrOverdue = (m: UpcomingMaintenance) =>
    m.status === "overdue" || m.status === "critical";

  return (
    <div className="p-4">
      <div className="mb-6">
        <h2 className="text-xl font-semibold">Próximos Mantenimientos</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Alertas dentro de {settings.critical_km.toLocaleString()} km o {settings.critical_days} días
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="h-20 animate-pulse rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <>
          {upcomingMaintenance.length > 0 ? (
            <div className="space-y-4">
              {upcomingMaintenance.map((maintenance) => {
                const timeFormatted = formatRemainingTime(
                  maintenance.days_remaining,
                  maintenance.next_service_date
                );
                const kmFormatted = formatRemainingKm(maintenance.km_remaining);

                return (
                  <Card
                    key={maintenance.id}
                    className={`cursor-pointer transition-colors hover:bg-accent/50 ${
                      isCriticalOrOverdue(maintenance)
                        ? "border-destructive"
                        : ""
                    }`}
                    onClick={() => setSelectedMaintenance(maintenance)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-semibold">
                            {maintenance.maintenance_type}
                          </h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {maintenance.service_date ? (
                              <>
                                Último:{" "}
                                {format(parseISO(maintenance.service_date), "d MMM yyyy", { locale: es })}{" "}
                                {maintenance.km_at_service && `a ${maintenance.km_at_service.toLocaleString()} km`}
                              </>
                            ) : (
                              "Sin registro de último servicio"
                            )}
                          </p>
                          <div className="mt-3 grid grid-cols-2 gap-4">
                            {maintenance.km_remaining !== null && (
                              <div>
                                <p className="text-xs text-muted-foreground">
                                  Km restantes
                                </p>
                                <p
                                  className={`text-lg font-semibold ${
                                    isCriticalOrOverdue(maintenance)
                                      ? "text-destructive"
                                      : ""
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
                                <p className="text-xs text-muted-foreground">
                                  Tiempo restante
                                </p>
                                <p
                                  className={`text-lg font-semibold ${
                                    isCriticalOrOverdue(maintenance)
                                      ? "text-destructive"
                                      : ""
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
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">
                  No hay mantenimientos dentro del rango de alerta
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Los mantenimientos aparecerán aquí cuando estén próximos a vencer
                </p>
              </CardContent>
            </Card>
          )}

          <div className="mt-8 border-t border-border pt-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Todo el Mantenimiento</h2>
              <FabMenu
                onAddService={() => setShowAddDialog(true)}
                onScheduleMaintenance={() => setShowScheduleDialog(true)}
              />
            </div>

            {allMaintenance.length > 0 ? (
              <div className="space-y-3">
                {allMaintenance.map((maintenance: MaintenanceRecord) => (
                  <Card
                    key={maintenance.id}
                    className="cursor-pointer transition-colors hover:bg-accent/50"
                    onClick={() => setSelectedMaintenance(maintenance)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-medium">
                            {maintenance.maintenance_type}
                          </h3>
                          {maintenance.km_at_service !== null && (
                            <p className="mt-1 text-sm text-muted-foreground">
                              Último: {maintenance.km_at_service.toLocaleString()} km
                            </p>
                          )}
                          {(maintenance.next_service_km || maintenance.next_service_date) && (
                            <p className="text-sm text-muted-foreground">
                              Próximo: {maintenance.next_service_km ? `${maintenance.next_service_km.toLocaleString()} km` : ""}
                              {maintenance.next_service_km && maintenance.next_service_date && " "}
                              {maintenance.next_service_date && (
                                <>{maintenance.next_service_km ? "(" : ""}{format(parseISO(maintenance.next_service_date), "d MMM yyyy", { locale: es })}{maintenance.next_service_km ? ")" : ""}</>
                              )}
                            </p>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {maintenance.interval_km && `Cada ${maintenance.interval_km.toLocaleString()} km`}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-8 text-center">
                  <p className="text-muted-foreground">
                    No hay registros de mantenimiento
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </>
      )}

      <AddMaintenanceDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        carId={currentCar.id}
        currentKm={currentCar.current_km}
      />

      <ScheduleMaintenanceDialog
        open={showScheduleDialog}
        onOpenChange={setShowScheduleDialog}
        carId={currentCar.id}
      />

      {selectedMaintenance && (
        <MaintenanceDetailDialog
          open={!!selectedMaintenance}
          onOpenChange={(open) => !open && setSelectedMaintenance(null)}
          carId={currentCar.id}
          record={selectedMaintenance}
          onDeleted={() => setSelectedMaintenance(null)}
        />
      )}
    </div>
  );
}
