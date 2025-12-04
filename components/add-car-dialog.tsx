"use client";

import { collection, addDoc, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db, auth } from "@/lib/firebase/config";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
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
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [currentKm, setCurrentKm] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Mutation for adding a new car
  const addCarMutation = useMutation({
    mutationFn: async (carData: {
      name: string;
      brand: string;
      model: string;
      year: number;
      current_km: number;
    }) => {
      const user = auth.currentUser;
      if (!user) throw new Error("No user found");

      // Add car to Firestore subcollection
      const carRef = await addDoc(collection(db, "users", user.uid, "cars"), {
        name: carData.name,
        brand: carData.brand,
        model: carData.model,
        year: carData.year,
        current_km: carData.current_km,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });

      // Set the newly created car as current car
      const userDocRef = doc(db, "users", user.uid);
      await setDoc(userDocRef, {
        current_car_id: carRef.id,
        updated_at: serverTimestamp(),
      }, { merge: true });

      return { id: carRef.id, ...carData };
    },
    onSuccess: () => {
      // Invalidate cars and preferences cache to trigger refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.cars.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.user.preferences('current') });

      // Reset form
      setName("");
      setBrand("");
      setModel("");
      setYear("");
      setCurrentKm("");
      setError(null);

      onSuccess();
    },
    onError: (err) => {
      console.error("[v0] Error adding car:", err);
      setError(err instanceof Error ? err.message : "Error al agregar el auto");
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    addCarMutation.mutate({
      name: name.trim(),
      brand: brand.trim(),
      model: model.trim(),
      year: parseInt(year),
      current_km: parseInt(currentKm),
    });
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
            <Button type="submit" disabled={addCarMutation.isPending}>
              {addCarMutation.isPending ? "Guardando..." : "Agregar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
