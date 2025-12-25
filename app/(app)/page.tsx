"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useCar } from "@/lib/hooks/use-car";
import { useMaintenanceRecords } from "@/lib/hooks/use-maintenance-records";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { useState, useMemo } from "react";
import { MaintenanceRecord } from "@/lib/types";
import { AddMaintenanceDialog } from "@/components/add-maintenance-dialog";
import { ScheduleMaintenanceDialog } from "@/components/schedule-maintenance-dialog";
import { MaintenanceDetailDialog } from "@/components/maintenance-detail-dialog";
import { FabMenu } from "@/components/fab-menu";
import { EmptyStateCard } from "@/components/empty-state-card";
import { LoadingSkeletonCards } from "@/components/loading-skeleton-cards";
import { UpcomingMaintenanceCard } from "@/components/upcoming-maintenance-card";
import { MaintenanceRecordCard } from "@/components/maintenance-record-card";
import { MaintenanceSortSelect } from "@/components/maintenance-sort-select";
import {
  SortOption,
  SortDirection,
  sortMaintenanceRecords,
} from "@/lib/utils/maintenance-sort";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/firebase/auth-context";

export default function HomePage() {
  const { loading: authLoading } = useAuth();
  const { currentCar, isLoading: isCarLoading } = useCar();
  const { settings } = useUserSettings();
  const { activeRecords, upcomingMaintenance, isLoading } =
    useMaintenanceRecords(currentCar?.id, currentCar?.current_km, settings);

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [selectedMaintenance, setSelectedMaintenance] =
    useState<MaintenanceRecord | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("upcoming");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const router = useRouter();

  // Sort records based on selected sort option and direction
  const sortedRecords = useMemo(() => {
    if (!currentCar) return activeRecords;
    return sortMaintenanceRecords(
      activeRecords,
      sortBy,
      currentCar.current_km,
      sortDirection
    );
  }, [activeRecords, sortBy, sortDirection, currentCar]);

  if (authLoading || isCarLoading || isLoading) {
    return (
      <div className="p-4">
        <LoadingSkeletonCards count={5} height="h-20" />
      </div>
    );
  }

  if (!currentCar && !isCarLoading) {
    return (
      <EmptyStateCard
        title="No tienes autos registrados"
        description="Ve a Perfil para agregar tu primer auto"
        action={{
          label: "Agregar auto",
          onClick: () => router.push("/profile"),
        }}
      />
    );
  }

  return (
    <div className="p-4">
      <div className="mb-6">
        <h2 className="text-xl font-semibold">Próximos Mantenimientos</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Alertas dentro de {settings.critical_km.toLocaleString()} km o{" "}
          {settings.critical_days} días.
          <a
            className="text-sm text-primary"
            onClick={() => router.push("/profile")}
          >
            {" "}
            Cambiar
          </a>
        </p>
      </div>

      {isLoading ? (
        <LoadingSkeletonCards count={3} height="h-20" />
      ) : (
        <>
          {upcomingMaintenance.length > 0 ? (
            <div className="space-y-4">
              {upcomingMaintenance.map((maintenance) => (
                <UpcomingMaintenanceCard
                  key={maintenance.id}
                  maintenance={maintenance}
                  onClick={() => setSelectedMaintenance(maintenance)}
                />
              ))}
            </div>
          ) : (
            <Card>
              <EmptyStateCard
                title="No hay mantenimientos dentro del rango de alerta"
                description="Los mantenimientos aparecerán aquí cuando estén próximos a vencer"
                fullHeight={false}
              />
            </Card>
          )}

          <div className="mt-8 border-t border-border pt-8">
            <div className="mb-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Todo el Mantenimiento</h2>
                <FabMenu
                  onAddService={() => setShowAddDialog(true)}
                  onScheduleMaintenance={() => setShowScheduleDialog(true)}
                />
              </div>
              <div className="mt-2">
                <MaintenanceSortSelect
                  value={sortBy}
                  direction={sortDirection}
                  onChange={setSortBy}
                  onDirectionChange={setSortDirection}
                />
              </div>
            </div>

            {sortedRecords.length > 0 ? (
              <div className="space-y-3">
                {sortedRecords.map((maintenance: MaintenanceRecord) => (
                  <MaintenanceRecordCard
                    key={maintenance.id}
                    maintenance={maintenance}
                    onClick={() => setSelectedMaintenance(maintenance)}
                  />
                ))}
              </div>
            ) : (
              <Card>
                <EmptyStateCard
                  title="No hay registros de mantenimiento"
                  fullHeight={false}
                />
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
          currentKm={currentCar.current_km}
          record={selectedMaintenance}
          onDeleted={() => setSelectedMaintenance(null)}
        />
      )}
    </div>
  );
}
