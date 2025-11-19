"use client";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";

interface AddCarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function AddCarDialog({ open, onOpenChange, onSuccess }: AddCarDialogProps) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [currentKm, setCurrentKm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const supabase = createClient();

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user found");

      const { data: carData, error: carError } = await supabase
        .from("cars")
        .insert({
          user_id: user.id,
          name: name.trim(),
          brand: brand.trim(),
          model: model.trim(),
          year: parseInt(year),
          current_km: parseInt(currentKm),
        })
        .select()
        .single();

      if (carError) throw carError;

      // Set as current car if it's the first one
      const { data: carsCount } = await supabase
        .from("cars")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id);

      if (carsCount && carData) {
        await supabase.from("user_preferences").upsert({
          user_id: user.id,
          current_car_id: carData.id,
          updated_at: new Date().toISOString(),
        });
      }

      // Reset form
      setName("");
      setBrand("");
      setModel("");
      setYear("");
      setCurrentKm("");
      
      onSuccess();
    } catch (err) {
      console.error("[v0] Error adding car:", err);
      setError(err instanceof Error ? err.message : "Error al agregar el auto");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Agregar Auto</DialogTitle>
          <DialogDescription>
            Ingresa los datos de tu auto
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Nombre</Label>
              <Input
                id="name"
                placeholder="Mi auto"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="brand">Marca</Label>
              <Input
                id="brand"
                placeholder="Toyota"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="model">Modelo</Label>
              <Input
                id="model"
                placeholder="Corolla"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="year">Año</Label>
                <Input
                  id="year"
                  type="number"
                  placeholder="2020"
                  required
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="km">Kilometraje</Label>
                <Input
                  id="km"
                  type="number"
                  placeholder="50000"
                  required
                  value={currentKm}
                  onChange={(e) => setCurrentKm(e.target.value)}
                />
              </div>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Guardando..." : "Agregar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
