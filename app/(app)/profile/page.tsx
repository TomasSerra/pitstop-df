"use client";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LogOut, Plus, CarIcon, Edit } from 'lucide-react';
import { useCar } from "@/lib/hooks/use-car";
import { useRouter } from 'next/navigation';
import { useEffect, useState } from "react";
import { AddCarDialog } from "@/components/add-car-dialog";
import { EditCarDialog } from "@/components/edit-car-dialog";
import { Car } from "@/lib/types";

export default function ProfilePage() {
  const router = useRouter();
  const { currentCar, cars, setCurrentCar, refreshCars } = useCar();
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [showAddCar, setShowAddCar] = useState(false);
  const [editingCar, setEditingCar] = useState<Car | null>(null);

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    const supabase = createClient();
    
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      
      if (authUser) {
        setUser({
          name: authUser.user_metadata?.name || "Usuario",
          email: authUser.email || "",
        });
      }
    } catch (error) {
      console.error("[v0] Error loading user:", error);
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    
    try {
      await supabase.auth.signOut();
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
            <p className="font-medium">{user?.name || "Cargando..."}</p>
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

      {editingCar && (
        <EditCarDialog
          open={!!editingCar}
          onOpenChange={(open) => !open && setEditingCar(null)}
          car={editingCar}
          onSuccess={() => {
            refreshCars();
            setEditingCar(null);
          }}
        />
      )}
    </div>
  );
}
