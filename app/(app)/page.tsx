"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Plus } from 'lucide-react';
import { useCar } from "@/lib/hooks/use-car";
import { useMaintenanceRecords } from "@/lib/hooks/use-maintenance-records";
import { useState } from "react";
import { MaintenanceRecord } from "@/lib/types";
import { AddMaintenanceDialog } from "@/components/add-maintenance-dialog";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export default function HomePage() {
  const { currentCar } = useCar();
  const {
    records: allMaintenance,
    upcomingMaintenance,
    isLoading,
    refreshRecords,
  } = useMaintenanceRecords(currentCar?.id, currentCar?.current_km);
  const [showAddDialog, setShowAddDialog] = useState(false);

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

  return (
    <div className="p-4">
      <div className="mb-6">
        <h2 className="text-xl font-semibold">Próximos Mantenimientos</h2>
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
              {upcomingMaintenance.map((maintenance) => (
                <Card
                  key={maintenance.id}
                  className={
                    maintenance.status === "overdue"
                      ? "border-destructive"
                      : ""
                  }
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold">
                          {maintenance.maintenance_type}
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Último cambio:{" "}
                          {format(new Date(maintenance.service_date), "d 'de' MMMM, yyyy", { locale: es })}{" "}
                          a {maintenance.km_at_service.toLocaleString()} km
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-4">
                          {maintenance.km_remaining !== null && (
                            <div>
                              <p className="text-xs text-muted-foreground">
                                Km restantes
                              </p>
                              <p
                                className={
                                  maintenance.status === "overdue"
                                    ? "text-lg font-bold text-destructive"
                                    : "text-lg font-semibold"
                                }
                              >
                                {maintenance.km_remaining <= 0 ? "Vencido" : `${maintenance.km_remaining.toLocaleString()} km`}
                              </p>
                            </div>
                          )}
                          {maintenance.days_remaining !== null && (
                            <div>
                              <p className="text-xs text-muted-foreground">
                                Días restantes
                              </p>
                              <p
                                className={
                                  maintenance.status === "overdue"
                                    ? "text-lg font-bold text-destructive"
                                    : "text-lg font-semibold"
                                }
                              >
                                {maintenance.days_remaining < 0 ? "Vencido" : `${maintenance.days_remaining} días`}
                              </p>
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
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">
                  No hay mantenimientos próximos
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Agrega un registro de mantenimiento
                </p>
              </CardContent>
            </Card>
          )}

          <div className="mt-8 border-t border-border pt-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Todo el Mantenimiento</h2>
              <Button
                size="sm"
                onClick={() => setShowAddDialog(true)}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </Button>
            </div>

            {allMaintenance.length > 0 ? (
              <div className="space-y-3">
                {allMaintenance.map((maintenance: MaintenanceRecord) => (
                  <Card key={maintenance.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-medium">
                            {maintenance.maintenance_type}
                          </h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            Último: {maintenance.km_at_service.toLocaleString()} km
                          </p>
                          {maintenance.next_service_km && (
                            <p className="text-sm text-muted-foreground">
                              Próximo: {maintenance.next_service_km.toLocaleString()} km
                              {maintenance.next_service_date && (
                                <> ({format(new Date(maintenance.next_service_date), "d MMM yyyy", { locale: es })})</>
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
        onSuccess={refreshRecords}
      />
    </div>
  );
}
