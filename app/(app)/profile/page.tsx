"use client";

import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase/config";
import { useAuth } from "@/lib/firebase/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LogOut, Plus } from "lucide-react";
import { useCar } from "@/lib/hooks/use-car";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { AddCarDialog } from "@/components/add-car-dialog";
import { EditCarDialog } from "@/components/edit-car-dialog";
import { CarListItem } from "@/components/car-list-item";
import { AlertSettingsCard } from "@/components/alert-settings-card";
import { EmptyStateCard } from "@/components/empty-state-card";
import { LoadingSkeletonCards } from "@/components/loading-skeleton-cards";
import { Car } from "@/lib/types";

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const {
    currentCar,
    cars,
    setCurrentCar,
    refreshCars,
    isLoading: isCarLoading,
  } = useCar();
  const { settings, updateSettings, isUpdating } = useUserSettings();
  const [showAddCar, setShowAddCar] = useState(false);
  const [editingCar, setEditingCar] = useState<Car | null>(null);

  // Settings form state
  const [criticalKm, setCriticalKm] = useState(settings.critical_km.toString());
  const [criticalDays, setCriticalDays] = useState(
    settings.critical_days.toString()
  );
  const [settingsChanged, setSettingsChanged] = useState(false);

  // Sync form with settings when loaded
  useEffect(() => {
    setCriticalKm(settings.critical_km.toString());
    setCriticalDays(settings.critical_days.toString());
    setSettingsChanged(false);
  }, [settings]);

  // Track if settings have changed
  useEffect(() => {
    const kmChanged = criticalKm !== settings.critical_km.toString();
    const daysChanged = criticalDays !== settings.critical_days.toString();
    setSettingsChanged(kmChanged || daysChanged);
  }, [criticalKm, criticalDays, settings]);

  const handleSaveSettings = () => {
    const km = parseInt(criticalKm) || settings.critical_km;
    const days = parseInt(criticalDays) || settings.critical_days;
    updateSettings({ critical_km: km, critical_days: days });
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push("/login");
    } catch (error) {
      console.error("[v0] Error logging out:", error);
    }
  };

  if (authLoading || isCarLoading) {
    return (
      <div className="p-4">
        <LoadingSkeletonCards count={5} height="h-20" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <h2 className="mb-6 text-xl font-semibold">Perfil</h2>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Información Personal</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <p className="text-sm text-muted-foreground">Nombre</p>
            <p className="font-medium">{user?.displayName || "Usuario"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Email</p>
            <p className="font-medium">{user?.email || "Cargando..."}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Mis Autos</CardTitle>
            <Button
              size="sm"
              onClick={() => setShowAddCar(true)}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              Agregar Auto
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {cars.length > 0 ? (
            <div className="space-y-3">
              {cars.map((car: Car) => (
                <CarListItem
                  key={car.id}
                  car={car}
                  isSelected={currentCar?.id === car.id}
                  onEdit={() => setEditingCar(car)}
                  onSelect={() => setCurrentCar(car.id)}
                />
              ))}
            </div>
          ) : (
            <EmptyStateCard
              title="No tienes autos registrados"
              description="Agrega tu primer auto para comenzar"
              fullHeight={false}
            />
          )}
        </CardContent>
      </Card>

      <AlertSettingsCard
        criticalKm={criticalKm}
        criticalDays={criticalDays}
        onKmChange={setCriticalKm}
        onDaysChange={setCriticalDays}
        onSave={handleSaveSettings}
        isSaving={isUpdating}
        hasChanges={settingsChanged}
      />

      <Button
        variant="outline"
        className="mt-6 w-full gap-2 text-destructive"
        onClick={handleLogout}
      >
        <LogOut className="h-4 w-4" />
        Cerrar Sesión
      </Button>

      <AddCarDialog
        open={showAddCar}
        onOpenChange={setShowAddCar}
        onSuccess={() => {
          refreshCars();
          setShowAddCar(false);
        }}
      />

      {editingCar && user && (
        <EditCarDialog
          open={!!editingCar}
          onOpenChange={(open) => !open && setEditingCar(null)}
          car={editingCar}
          userId={user.uid}
          onSuccess={() => {
            refreshCars();
            setEditingCar(null);
          }}
        />
      )}
    </div>
  );
}
