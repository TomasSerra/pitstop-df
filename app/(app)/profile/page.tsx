"use client";

import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase/config";
import { useAuth } from "@/lib/firebase/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogOut, Plus, CarIcon, Edit, Settings } from 'lucide-react';
import { useCar } from "@/lib/hooks/use-car";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { useRouter } from 'next/navigation';
import { useState, useEffect } from "react";
import { AddCarDialog } from "@/components/add-car-dialog";
import { EditCarDialog } from "@/components/edit-car-dialog";
import { Car } from "@/lib/types";

export default function ProfilePage() {
  const router = useRouter();
  const { user } = useAuth();
  const { currentCar, cars, setCurrentCar, refreshCars } = useCar();
  const { settings, updateSettings, isUpdating } = useUserSettings();
  const [showAddCar, setShowAddCar] = useState(false);
  const [editingCar, setEditingCar] = useState<Car | null>(null);

  // Settings form state
  const [criticalKm, setCriticalKm] = useState(settings.critical_km.toString());
  const [criticalDays, setCriticalDays] = useState(settings.critical_days.toString());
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

  return (
    <div className="p-4 pb-24">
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
                <div
                  key={car.id}
                  className={`rounded-lg border p-4 transition-colors ${
                    currentCar?.id === car.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-accent"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <CarIcon className="h-5 w-5 text-muted-foreground" />
                        <h3 className="font-semibold">{car.name}</h3>
                        {currentCar?.id === car.id && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                            Actual
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {car.brand} {car.model} - {car.year}
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        {car.current_km.toLocaleString()} km
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingCar(car)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      {currentCar?.id !== car.id && (
                        <Button
                          size="sm"
                          onClick={() => setCurrentCar(car.id)}
                        >
                          Seleccionar
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <p className="text-muted-foreground">
                No tienes autos registrados
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Agrega tu primer auto para comenzar
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Configuración</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Define los umbrales para alertas de mantenimiento. Los mantenimientos
            dentro de estos valores se mostrarán como próximos.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="critical-km">Kms críticos</Label>
              <Input
                id="critical-km"
                type="number"
                placeholder="5000"
                value={criticalKm}
                onChange={(e) => setCriticalKm(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Alertar cuando falten estos km
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="critical-days">Días críticos</Label>
              <Input
                id="critical-days"
                type="number"
                placeholder="60"
                value={criticalDays}
                onChange={(e) => setCriticalDays(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Alertar cuando falten estos días
              </p>
            </div>
          </div>
          <Button
            onClick={handleSaveSettings}
            disabled={!settingsChanged || isUpdating}
            className="w-full"
          >
            {isUpdating ? "Guardando..." : "Guardar Configuración"}
          </Button>
        </CardContent>
      </Card>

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
